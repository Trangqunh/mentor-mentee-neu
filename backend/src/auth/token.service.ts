import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { AUTH_RULES } from '../config/env.validation';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthTokenType, Role } from '../generated/prisma/enums';

export interface AccessTokenPayload {
  /** id người dùng */
  sub: string;
  email: string;
  roles: Role[];
}

/**
 * Sinh và kiểm tra mọi loại token của hệ thống.
 *
 * NGUYÊN TẮC: database chỉ lưu BẢN BĂM của token, không lưu token gốc. Nếu
 * database bị lộ thì kẻ tấn công vẫn không mạo danh được ai (BR-03, BR-04, BR-08).
 */
@Injectable()
export class TokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  // --- Access token (BR-08) ------------------------------------------------

  async signAccessToken(payload: AccessTokenPayload): Promise<string> {
    return this.jwt.signAsync(payload, {
      secret: this.config.get<string>('JWT_ACCESS_SECRET'),
      // Truyền số giây thay vì chuỗi "15m" để khớp kiểu của thư viện jsonwebtoken
      expiresIn: this.durationToSeconds(
        this.config.get<string>('JWT_ACCESS_TTL') ?? '15m',
      ),
    });
  }

  // --- Refresh token (BR-08) ----------------------------------------------

  /**
   * Sinh refresh token mới và lưu bản băm. Trả về token gốc để đặt vào cookie.
   */
  async issueRefreshToken(userId: string, userAgent?: string): Promise<string> {
    const raw = this.randomToken();
    const expiresAt = this.addDuration(
      this.config.get<string>('JWT_REFRESH_TTL') ?? '7d',
    );

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hash(raw),
        expiresAt,
        userAgent: userAgent?.slice(0, 255),
      },
    });

    return raw;
  }

  /**
   * Kiểm tra refresh token còn hiệu lực, rồi thu hồi nó và phát token mới —
   * đây là cơ chế quay vòng (rotation) ở BR-08. Nếu một token đã dùng bị dùng
   * lại thì lần sau sẽ không hợp lệ nữa.
   */
  async rotateRefreshToken(
    raw: string,
    userAgent?: string,
  ): Promise<{ userId: string; refreshToken: string } | null> {
    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.hash(raw) },
    });

    if (!existing || existing.revokedAt || existing.expiresAt <= new Date()) {
      return null;
    }

    const next = this.randomToken();
    const expiresAt = this.addDuration(
      this.config.get<string>('JWT_REFRESH_TTL') ?? '7d',
    );

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      }),
      this.prisma.refreshToken.create({
        data: {
          userId: existing.userId,
          tokenHash: this.hash(next),
          expiresAt,
          userAgent: userAgent?.slice(0, 255),
        },
      }),
    ]);

    return { userId: existing.userId, refreshToken: next };
  }

  async revokeRefreshToken(raw: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: this.hash(raw), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Thu hồi toàn bộ phiên của một người dùng — dùng khi đổi mật khẩu hoặc bị khóa (BR-70) */
  async revokeAllRefreshTokens(userId: string): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  // --- Token dùng một lần trong email (BR-03, BR-04) -----------------------

  async issueAuthToken(
    userId: string,
    type: AuthTokenType,
    ttlHours: number,
  ): Promise<string> {
    const raw = this.randomToken();

    await this.prisma.authToken.create({
      data: {
        userId,
        type,
        tokenHash: this.hash(raw),
        expiresAt: new Date(Date.now() + ttlHours * 3600_000),
      },
    });

    return raw;
  }

  /**
   * Dùng token một lần: kiểm tra hợp lệ rồi đánh dấu đã dùng ngay trong một
   * lệnh cập nhật có điều kiện, nên hai yêu cầu đồng thời chỉ một cái thành công.
   */
  async consumeAuthToken(
    raw: string,
    type: AuthTokenType,
  ): Promise<{ userId: string } | null> {
    const token = await this.prisma.authToken.findUnique({
      where: { tokenHash: this.hash(raw) },
    });

    if (
      !token ||
      token.type !== type ||
      token.usedAt !== null ||
      token.expiresAt <= new Date()
    ) {
      return null;
    }

    const claimed = await this.prisma.authToken.updateMany({
      where: { id: token.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    return claimed.count === 1 ? { userId: token.userId } : null;
  }

  /** Bỏ hiệu lực các token cùng loại chưa dùng — gọi trước khi phát token mới */
  async invalidatePendingTokens(
    userId: string,
    type: AuthTokenType,
  ): Promise<void> {
    await this.prisma.authToken.updateMany({
      where: { userId, type, usedAt: null },
      data: { usedAt: new Date() },
    });
  }

  /** BR-03 · Đếm số lần đã gửi token trong cửa sổ thời gian, để chống gửi lại liên tục */
  async countRecentTokens(
    userId: string,
    type: AuthTokenType,
    windowMinutes: number = AUTH_RULES.RESEND_WINDOW_MINUTES,
  ): Promise<number> {
    return this.prisma.authToken.count({
      where: {
        userId,
        type,
        createdAt: { gte: new Date(Date.now() - windowMinutes * 60_000) },
      },
    });
  }

  // --- Tiện ích -----------------------------------------------------------

  private randomToken(): string {
    return randomBytes(48).toString('base64url');
  }

  private hash(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  /** Đổi chuỗi kiểu "7d", "15m", "24h" thành số mili giây */
  private durationToMs(duration: string): number {
    const match = /^(\d+)\s*([smhd])$/.exec(duration.trim());
    if (!match) {
      throw new Error(`Không đọc được khoảng thời gian: "${duration}"`);
    }
    const unitMs = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[
      match[2] as 's' | 'm' | 'h' | 'd'
    ];
    return Number(match[1]) * unitMs;
  }

  private durationToSeconds(duration: string): number {
    return Math.floor(this.durationToMs(duration) / 1000);
  }

  /** Mốc thời gian trong tương lai, cách hiện tại một khoảng cho trước */
  private addDuration(duration: string): Date {
    return new Date(Date.now() + this.durationToMs(duration));
  }
}
