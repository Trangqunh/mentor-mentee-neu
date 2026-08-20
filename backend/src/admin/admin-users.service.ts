import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuthService } from '../auth/auth.service';
import { TokenService } from '../auth/token.service';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { formatVnDateTime } from '../sessions/session-rules';
import {
  ADMIN_PAGE_SIZE,
  type AdminUserDto,
  type AdminUserListDto,
  type AdminReasonDto,
  type ListUsersQueryDto,
  type LockUserResultDto,
} from './dto/admin.dto';

/** Trạng thái buổi hẹn còn đang chiếm giờ — bị hủy khi khóa tài khoản (BR-70) */
const ACTIVE_SESSION_STATUSES = ['PENDING', 'CONFIRMED'] as const;

const USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  avatarUrl: true,
  status: true,
  emailVerifiedAt: true,
  createdAt: true,
  lockedAt: true,
  lockedReason: true,
  lockedBy: { select: { fullName: true } },
  roles: { select: { role: true } },
  mentorProfile: { select: { status: true } },
  _count: { select: { menteeSessions: true, mentorSessions: true } },
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

/**
 * A-02 · Quản lý người dùng (M-15).
 *
 * Theo QĐ-12 và BR-73, Admin có quyền trên TRẠNG THÁI chứ không trên NỘI DUNG:
 * khóa và mở khóa tài khoản thì được, sửa hồ sơ hay xem mật khẩu thì không. Vì
 * vậy service này không có một hàm nào ghi vào nội dung hồ sơ người dùng.
 *
 * Hành động nặng nhất ở đây là khóa tài khoản. BR-70 buộc nó kéo theo bốn hệ quả
 * cùng lúc, và cả bốn phải nằm trong một giao dịch — xem {@link lock}.
 */
@Injectable()
export class AdminUsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokenService,
    private readonly auth: AuthService,
  ) {}

  async list(
    adminId: string,
    query: ListUsersQueryDto,
  ): Promise<AdminUserListDto> {
    const page = query.page ?? 1;
    const where: Prisma.UserWhereInput = {};

    if (query.q) {
      where.OR = [
        { fullName: { contains: query.q, mode: 'insensitive' } },
        { email: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    if (query.status) where.status = query.status;
    if (query.role) where.roles = { some: { role: query.role } };

    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * ADMIN_PAGE_SIZE,
        take: ADMIN_PAGE_SIZE,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: rows.map((row) => this.toDto(row, adminId)),
      total,
      page,
      pageSize: ADMIN_PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    };
  }

  /**
   * BR-70 · Khóa tài khoản, kèm bốn hệ quả trong cùng một giao dịch.
   *
   * 1. Đổi trạng thái sang LOCKED, ghi người khóa, thời điểm và lý do (BR-74).
   * 2. Thu hồi toàn bộ refresh token — nếu không thì người bị khóa vẫn gia hạn
   *    được phiên và dùng tiếp cho tới khi token cũ hết hạn.
   * 3. Hủy mọi buổi hẹn PENDING và CONFIRMED trong tương lai, kể cả buổi họ đang
   *    làm Mentor lẫn buổi họ làm Mentee, và thông báo cho bên còn lại. Bỏ bước
   *    này thì bên kia cứ chờ tới giờ hẹn rồi không thấy ai.
   * 4. Hồ sơ Mentor biến khỏi tìm kiếm — chỗ này KHÔNG cần làm gì thêm: mọi truy
   *    vấn công khai của module Mentor đều lọc kèm `user.status = ACTIVE`, nên
   *    khóa tài khoản là hồ sơ tự ẩn. Ghi rõ ra đây để người đọc không tưởng là
   *    thiếu bước.
   */
  async lock(
    adminId: string,
    userId: string,
    dto: AdminReasonDto,
  ): Promise<LockUserResultDto> {
    // BR-10 · Admin không tự khóa chính mình. Kiểm tra trước mọi truy vấn để
    // không có đường nào tự khóa mình rồi mất quyền vào lại.
    if (adminId === userId) {
      throw new ForbiddenException(
        'Bạn không thể tự khóa tài khoản của chính mình.',
      );
    }

    const target = await this.requireUser(userId);

    if (target.roles.some((r) => r.role === 'ADMIN')) {
      throw new ForbiddenException(
        'Không khóa được tài khoản Quản trị viên khác.',
      );
    }
    if (target.status === 'LOCKED') {
      throw new ConflictException('Tài khoản này đã bị khóa trước đó.');
    }

    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          status: 'LOCKED',
          lockedAt: now,
          lockedById: adminId,
          lockedReason: dto.reason,
        },
      });

      // Buổi hẹn trong tương lai của người này, ở cả hai vai
      const upcoming = await tx.mentoringSession.findMany({
        where: {
          status: { in: [...ACTIVE_SESSION_STATUSES] },
          startAt: { gt: now },
          OR: [{ mentorId: userId }, { menteeId: userId }],
        },
        select: {
          id: true,
          mentorId: true,
          menteeId: true,
          startAt: true,
        },
      });

      if (upcoming.length > 0) {
        await tx.mentoringSession.updateMany({
          where: { id: { in: upcoming.map((s) => s.id) } },
          data: {
            status: 'CANCELLED',
            cancelledAt: now,
            cancelledByUserId: adminId,
            // Ghi ADMIN vì đây là hệ quả của thao tác quản trị, không phải hai
            // bên tự hủy — nhờ vậy đọc lại vết hủy là biết ngay vì sao
            cancelledByRole: 'ADMIN',
            cancelReason: `Tài khoản của ${target.fullName} đã bị khóa. Lý do: ${dto.reason}`,
          },
        });

        // N-05 · Thông báo cho BÊN CÒN LẠI của từng buổi
        await tx.notification.createMany({
          data: upcoming.map((session) => {
            const otherUserId =
              session.mentorId === userId ? session.menteeId : session.mentorId;
            return {
              userId: otherUserId,
              type: 'SESSION_CANCELLED' as const,
              title: 'Buổi mentoring đã bị hủy',
              body:
                `Buổi lúc ${formatVnDateTime(session.startAt)} đã bị hủy vì tài ` +
                `khoản của ${target.fullName} bị khóa. Bạn có thể đặt lịch với ` +
                `Mentor khác.`,
              linkUrl: `/me/sessions/${session.id}`,
              payload: { sessionId: session.id },
            };
          }),
        });
      }

      const updated = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: USER_SELECT,
      });

      return { updated, cancelledSessions: upcoming.length };
    });

    // Thu hồi phiên đăng nhập. Để ngoài giao dịch có chủ đích: nếu bước này lỗi
    // thì tài khoản vẫn đã bị khóa, mà JwtStrategy kiểm trạng thái tài khoản ở
    // mỗi lượt gọi nên người bị khóa cũng không dùng được gì.
    await this.tokens.revokeAllRefreshTokens(userId);

    return {
      user: this.toDto(result.updated, adminId),
      cancelledSessions: result.cancelledSessions,
    };
  }

  /**
   * Mở khóa tài khoản.
   *
   * Các buổi hẹn đã bị hủy lúc khóa KHÔNG được phục hồi: khung giờ có thể đã có
   * người khác đặt, và bên còn lại đã nhận thông báo hủy rồi. Người dùng đặt lại
   * là cách duy nhất đúng.
   */
  async unlock(adminId: string, userId: string): Promise<AdminUserDto> {
    const target = await this.requireUser(userId);

    if (target.status !== 'LOCKED') {
      throw new ConflictException('Tài khoản này đang hoạt động bình thường.');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        status: 'ACTIVE',
        lockedAt: null,
        lockedById: null,
        lockedReason: null,
      },
      select: USER_SELECT,
    });

    return this.toDto(updated, adminId);
  }

  /**
   * Gửi link đặt lại mật khẩu cho người dùng.
   *
   * Admin KHÔNG xem và KHÔNG đổi mật khẩu của ai (BR-73). Việc duy nhất làm được
   * là kích hoạt đúng luồng quên mật khẩu mà người dùng tự bấm — link đi vào email
   * của họ, Admin không thấy nội dung link.
   */
  async sendPasswordReset(userId: string): Promise<{ message: string }> {
    const target = await this.requireUser(userId);

    if (target.status === 'LOCKED') {
      throw new BadRequestException(
        'Tài khoản đang bị khóa. Hãy mở khóa trước khi gửi link đặt lại mật khẩu.',
      );
    }

    await this.auth.forgotPassword(target.email);

    return {
      message: `Đã gửi link đặt lại mật khẩu tới ${target.email}. Link hiệu lực 1 giờ.`,
    };
  }

  private async requireUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        roles: { select: { role: true } },
      },
    });

    if (!user) throw new NotFoundException('Không tìm thấy người dùng này.');
    return user;
  }

  private toDto(row: UserRow, adminId: string): AdminUserDto {
    return {
      id: row.id,
      email: row.email,
      fullName: row.fullName,
      avatarUrl: row.avatarUrl,
      status: row.status,
      roles: row.roles.map((r) => r.role),
      emailVerified: row.emailVerifiedAt !== null,
      joinedAt: row.createdAt.toISOString(),
      lockedAt: row.lockedAt?.toISOString() ?? null,
      lockedReason: row.lockedReason,
      lockedByName: row.lockedBy?.fullName ?? null,
      menteeSessionCount: row._count.menteeSessions,
      mentorSessionCount: row._count.mentorSessions,
      mentorStatus: row.mentorProfile?.status ?? null,
      isSelf: row.id === adminId,
    };
  }
}
