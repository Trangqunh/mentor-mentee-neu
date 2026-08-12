import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { hash, verify } from '@node-rs/argon2';
import { AUTH_RULES } from '../config/env.validation';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { TokenService } from './token.service';
import type {
  ChangePasswordDto,
  LoginDto,
  RegisterDto,
  UserSummaryDto,
} from './dto/auth.dto';

/** Thông báo chung, dùng cho cả email sai và mật khẩu sai (ngoại lệ E1 của UC-01) */
const INVALID_CREDENTIALS = 'Email hoặc mật khẩu không đúng';

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: UserSummaryDto;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly mail: MailService,
  ) {}

  // =========================================================================
  // UC-01 · Đăng ký tài khoản
  // =========================================================================

  async register(dto: RegisterDto, userAgent?: string): Promise<AuthTokens> {
    // BR-01 · email đã được chuẩn hóa về chữ thường ở tầng DTO
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });

    if (existing) {
      // E1 · Không tiết lộ email đã tồn tại, tránh bị dò danh sách tài khoản
      throw new BadRequestException(INVALID_CREDENTIALS);
    }

    // BR-02 · Băm bằng Argon2id
    const passwordHash = await hash(dto.password);

    // BR-06 · Tài khoản mới mặc định có vai trò MENTEE, kèm hồ sơ Mentee rỗng
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        fullName: dto.fullName,
        roles: { create: { role: 'MENTEE' } },
        menteeProfile: { create: {} },
      },
      select: this.userSelect,
    });

    await this.sendVerificationEmail(user.id, user.email, user.fullName);
    this.logger.log(`Tài khoản mới: ${user.email}`);

    return this.buildTokens(user, userAgent);
  }

  // =========================================================================
  // UC-02 · Xác thực email
  // =========================================================================

  async verifyEmail(rawToken: string): Promise<{ message: string }> {
    const claimed = await this.tokens.consumeAuthToken(
      rawToken,
      'EMAIL_VERIFICATION',
    );

    if (!claimed) {
      // E5 · Token sai, đã dùng, hoặc hết hạn
      throw new BadRequestException(
        'Liên kết xác thực không hợp lệ hoặc đã hết hạn. Hãy yêu cầu gửi lại.',
      );
    }

    const user = await this.prisma.user.findUnique({
      where: { id: claimed.userId },
      select: { emailVerifiedAt: true },
    });

    if (user?.emailVerifiedAt) {
      return { message: 'Email của bạn đã được xác thực trước đó.' };
    }

    await this.prisma.user.update({
      where: { id: claimed.userId },
      data: { emailVerifiedAt: new Date() },
    });

    return { message: 'Xác thực email thành công.' };
  }

  async resendVerification(email: string): Promise<{ message: string }> {
    // Luôn trả cùng một thông báo, dù email có tồn tại hay không
    const neutral = {
      message:
        'Nếu email tồn tại và chưa được xác thực, chúng tôi đã gửi lại liên kết xác thực.',
    };

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, fullName: true, emailVerifiedAt: true },
    });

    if (!user || user.emailVerifiedAt) return neutral;

    // E4 · Chống gửi lại liên tục
    const recent = await this.tokens.countRecentTokens(
      user.id,
      'EMAIL_VERIFICATION',
    );
    if (recent >= AUTH_RULES.MAX_RESEND_PER_WINDOW) {
      throw new BadRequestException(
        `Bạn đã yêu cầu gửi lại quá ${AUTH_RULES.MAX_RESEND_PER_WINDOW} lần. ` +
          `Vui lòng chờ ${AUTH_RULES.RESEND_WINDOW_MINUTES} phút rồi thử lại.`,
      );
    }

    await this.sendVerificationEmail(user.id, user.email, user.fullName);
    return neutral;
  }

  // =========================================================================
  // UC-03 · Đăng nhập
  // =========================================================================

  async login(dto: LoginDto, userAgent?: string): Promise<AuthTokens> {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: {
        ...this.userSelect,
        passwordHash: true,
        status: true,
        failedLoginCount: true,
        loginLockedUntil: true,
        lockedReason: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    // BR-07 · Tài khoản bị Admin khóa
    if (user.status === 'LOCKED') {
      throw new ForbiddenException(
        user.lockedReason
          ? `Tài khoản đã bị khóa. Lý do: ${user.lockedReason}`
          : 'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.',
      );
    }

    // BR-05 · Đang trong thời gian bị chặn tạm vì sai mật khẩu nhiều lần
    if (user.loginLockedUntil && user.loginLockedUntil > new Date()) {
      const remaining = Math.ceil(
        (user.loginLockedUntil.getTime() - Date.now()) / 60_000,
      );
      throw new ForbiddenException(
        `Bạn đã nhập sai mật khẩu quá nhiều lần. Vui lòng thử lại sau ${remaining} phút.`,
      );
    }

    const matched = await verify(user.passwordHash, dto.password);

    if (!matched) {
      const justLocked = await this.recordFailedLogin(
        user.id,
        user.failedLoginCount,
      );

      // Nếu chính lần sai này làm tài khoản bị chặn thì nói rõ luôn, thay vì để
      // người dùng thử lần nữa mới biết. Rõ ràng hơn và bớt một lượt gọi vô ích.
      if (justLocked) {
        throw new ForbiddenException(
          `Bạn đã nhập sai mật khẩu ${AUTH_RULES.MAX_FAILED_LOGINS} lần. ` +
            `Vui lòng thử lại sau ${AUTH_RULES.LOGIN_LOCK_MINUTES} phút.`,
        );
      }

      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    // Đăng nhập đúng thì xóa bộ đếm sai
    if (user.failedLoginCount > 0 || user.loginLockedUntil) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 0, loginLockedUntil: null },
      });
    }

    return this.buildTokens(user, userAgent);
  }

  /**
   * BR-05 · Đếm số lần sai, đủ ngưỡng thì chặn tạm.
   * Trả về true nếu chính lần này làm tài khoản bị chặn.
   */
  private async recordFailedLogin(
    userId: string,
    currentCount: number,
  ): Promise<boolean> {
    const next = currentCount + 1;
    const reachedLimit = next >= AUTH_RULES.MAX_FAILED_LOGINS;

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        // Đặt lại bộ đếm khi đã chặn, để sau khi hết hạn chặn thì đếm lại từ đầu
        failedLoginCount: reachedLimit ? 0 : next,
        loginLockedUntil: reachedLimit
          ? new Date(Date.now() + AUTH_RULES.LOGIN_LOCK_MINUTES * 60_000)
          : null,
      },
    });

    return reachedLimit;
  }

  // =========================================================================
  // UC-03 · Làm mới phiên và đăng xuất
  // =========================================================================

  async refresh(
    rawRefreshToken: string,
    userAgent?: string,
  ): Promise<AuthTokens> {
    const rotated = await this.tokens.rotateRefreshToken(
      rawRefreshToken,
      userAgent,
    );

    if (!rotated) {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: rotated.userId },
      select: { ...this.userSelect, status: true },
    });

    if (!user || user.status === 'LOCKED') {
      await this.tokens.revokeAllRefreshTokens(rotated.userId);
      throw new UnauthorizedException('Tài khoản không còn hoạt động');
    }

    return {
      accessToken: await this.tokens.signAccessToken({
        sub: user.id,
        email: user.email,
        roles: user.roles.map((r) => r.role),
      }),
      refreshToken: rotated.refreshToken,
      user: this.toSummary(user),
    };
  }

  async logout(rawRefreshToken?: string): Promise<{ message: string }> {
    if (rawRefreshToken) {
      await this.tokens.revokeRefreshToken(rawRefreshToken);
    }
    return { message: 'Đã đăng xuất.' };
  }

  // =========================================================================
  // UC-04 · Quên mật khẩu và đặt lại
  // =========================================================================

  async forgotPassword(email: string): Promise<{ message: string }> {
    // Luôn trả cùng thông báo, không tiết lộ email có tồn tại hay không
    const neutral = {
      message:
        'Nếu email tồn tại trong hệ thống, chúng tôi đã gửi liên kết đặt lại mật khẩu.',
    };

    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true, email: true, fullName: true, status: true },
    });

    if (!user || user.status === 'LOCKED') return neutral;

    const recent = await this.tokens.countRecentTokens(
      user.id,
      'PASSWORD_RESET',
    );
    if (recent >= AUTH_RULES.MAX_RESEND_PER_WINDOW) return neutral;

    // Chỉ một liên kết đặt lại có hiệu lực tại một thời điểm
    await this.tokens.invalidatePendingTokens(user.id, 'PASSWORD_RESET');

    const token = await this.tokens.issueAuthToken(
      user.id,
      'PASSWORD_RESET',
      AUTH_RULES.PASSWORD_RESET_TTL_HOURS,
    );
    await this.mail.sendPasswordReset(user.email, user.fullName, token);

    return neutral;
  }

  async resetPassword(
    rawToken: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const claimed = await this.tokens.consumeAuthToken(
      rawToken,
      'PASSWORD_RESET',
    );

    if (!claimed) {
      throw new BadRequestException(
        'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.',
      );
    }

    const passwordHash = await hash(newPassword);

    await this.prisma.user.update({
      where: { id: claimed.userId },
      data: { passwordHash, failedLoginCount: 0, loginLockedUntil: null },
    });

    // BR-04 · Đặt lại mật khẩu thì thu hồi mọi phiên đang mở
    await this.tokens.revokeAllRefreshTokens(claimed.userId);

    return {
      message: 'Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.',
    };
  }

  // =========================================================================
  // UC-05 · Đổi mật khẩu khi đang đăng nhập
  // =========================================================================

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { passwordHash: true },
    });

    const matched = await verify(user.passwordHash, dto.currentPassword);
    if (!matched) {
      throw new BadRequestException('Mật khẩu hiện tại không đúng');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('Mật khẩu mới phải khác mật khẩu hiện tại');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await hash(dto.newPassword) },
    });

    await this.tokens.revokeAllRefreshTokens(userId);

    return {
      message:
        'Đổi mật khẩu thành công. Các phiên đăng nhập khác đã bị đăng xuất.',
    };
  }

  // =========================================================================
  // Dùng chung
  // =========================================================================

  private readonly userSelect = {
    id: true,
    email: true,
    fullName: true,
    avatarUrl: true,
    emailVerifiedAt: true,
    roles: { select: { role: true } },
  } as const;

  private async sendVerificationEmail(
    userId: string,
    email: string,
    fullName: string,
  ): Promise<void> {
    await this.tokens.invalidatePendingTokens(userId, 'EMAIL_VERIFICATION');
    const token = await this.tokens.issueAuthToken(
      userId,
      'EMAIL_VERIFICATION',
      AUTH_RULES.EMAIL_VERIFICATION_TTL_HOURS,
    );
    await this.mail.sendEmailVerification(email, fullName, token);
  }

  private async buildTokens(
    user: {
      id: string;
      email: string;
      fullName: string;
      avatarUrl: string | null;
      emailVerifiedAt: Date | null;
      roles: { role: 'MENTEE' | 'MENTOR' | 'ADMIN' }[];
    },
    userAgent?: string,
  ): Promise<AuthTokens> {
    const roles = user.roles.map((r) => r.role);
    return {
      accessToken: await this.tokens.signAccessToken({
        sub: user.id,
        email: user.email,
        roles,
      }),
      refreshToken: await this.tokens.issueRefreshToken(user.id, userAgent),
      user: this.toSummary(user),
    };
  }

  private toSummary(user: {
    id: string;
    email: string;
    fullName: string;
    avatarUrl: string | null;
    emailVerifiedAt: Date | null;
    roles: { role: 'MENTEE' | 'MENTOR' | 'ADMIN' }[];
  }): UserSummaryDto {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      roles: user.roles.map((r) => r.role),
      emailVerified: user.emailVerifiedAt !== null,
    };
  }
}
