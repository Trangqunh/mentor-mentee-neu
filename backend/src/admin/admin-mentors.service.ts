import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { MentorStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import { MIN_REVIEWS_TO_PUBLISH_RATING } from '../reviews/review-rules';
import {
  ADMIN_PAGE_SIZE,
  type AdminMentorDto,
  type AdminMentorListDto,
  type AdminReasonDto,
  type ListMentorsQueryDto,
} from './dto/admin.dto';

const MENTOR_SELECT = {
  userId: true,
  status: true,
  mentorType: true,
  headline: true,
  ratingAvg: true,
  ratingCount: true,
  completedSessionCount: true,
  approvedAt: true,
  statusChangedAt: true,
  statusReason: true,
  statusChangedBy: { select: { fullName: true } },
  user: {
    select: {
      fullName: true,
      email: true,
      avatarUrl: true,
      status: true,
    },
  },
} satisfies Prisma.MentorProfileSelect;

type MentorRow = Prisma.MentorProfileGetPayload<{
  select: typeof MENTOR_SELECT;
}>;

/**
 * A-03 · Quản lý Mentor (M-15).
 *
 * Ba hành động đổi trạng thái, theo máy trạng thái ở mục 5.3 của tài liệu:
 *
 *   ACTIVE    → SUSPENDED  tạm ngưng (BR-71), có thể kích hoạt lại
 *   SUSPENDED → ACTIVE     kích hoạt lại
 *   ACTIVE    → REVOKED    thu hồi vai trò Mentor, KHÔNG quay lại được
 *
 * Khác biệt quan trọng giữa tạm ngưng và thu hồi, theo bảng ở mục 5.3: tạm ngưng
 * thì các buổi đã CONFIRMED **vẫn giữ nguyên** (BR-71) — mentor đang bị xem xét
 * nhưng những cam kết đã có với mentee vẫn phải được tôn trọng. Còn thu hồi thì
 * các buổi trong tương lai bị hủy.
 *
 * Theo BR-73, Admin không sửa được nội dung hồ sơ hay lịch rảnh của mentor, nên
 * service này chỉ có các hàm đổi trạng thái.
 */
@Injectable()
export class AdminMentorsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: ListMentorsQueryDto): Promise<AdminMentorListDto> {
    const page = query.page ?? 1;
    const where: Prisma.MentorProfileWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.mentorType) where.mentorType = query.mentorType;

    if (query.minRating !== undefined) {
      // Cùng cách làm như tìm kiếm công khai: mentor chưa đủ đánh giá thì chưa có
      // điểm công bố nên không thể so sánh (BR-23)
      where.ratingAvg = { gte: query.minRating };
      where.ratingCount = { gte: MIN_REVIEWS_TO_PUBLISH_RATING };
    }

    if (query.q) {
      where.OR = [
        { user: { fullName: { contains: query.q, mode: 'insensitive' } } },
        { user: { email: { contains: query.q, mode: 'insensitive' } } },
        { headline: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.mentorProfile.findMany({
        where,
        select: MENTOR_SELECT,
        orderBy: this.orderBy(query.sort),
        skip: (page - 1) * ADMIN_PAGE_SIZE,
        take: ADMIN_PAGE_SIZE,
      }),
      this.prisma.mentorProfile.count({ where }),
    ]);

    // Số buổi đang hoạt động của từng mentor, dùng để cảnh báo trước khi thu hồi
    const activeCounts = await this.prisma.mentoringSession.groupBy({
      by: ['mentorId'],
      where: {
        mentorId: { in: rows.map((r) => r.userId) },
        status: { in: ['PENDING', 'CONFIRMED'] },
      },
      _count: true,
    });
    const activeByMentor = new Map(
      activeCounts.map((c) => [c.mentorId, c._count]),
    );

    return {
      items: rows.map((row) =>
        this.toDto(row, activeByMentor.get(row.userId) ?? 0),
      ),
      total,
      page,
      pageSize: ADMIN_PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)),
    };
  }

  /** BR-71 · Tạm ngưng: biến khỏi tìm kiếm, nhưng buổi đã xác nhận vẫn giữ nguyên */
  async suspend(
    adminId: string,
    userId: string,
    dto: AdminReasonDto,
  ): Promise<AdminMentorDto> {
    const profile = await this.requireProfile(userId);

    if (profile.status !== 'ACTIVE') {
      throw new ConflictException(
        profile.status === 'SUSPENDED'
          ? 'Mentor này đã bị tạm ngưng trước đó.'
          : 'Chỉ tạm ngưng được Mentor đang hoạt động.',
      );
    }

    // BR-71 · Cố ý KHÔNG đụng tới các buổi hẹn. Mentor biến khỏi tìm kiếm và
    // không nhận yêu cầu mới vì mọi truy vấn công khai đều lọc `status = ACTIVE`,
    // nhưng những buổi đã hẹn với mentee vẫn diễn ra như cam kết.
    return this.changeStatus(adminId, userId, 'SUSPENDED', dto.reason);
  }

  /** Kích hoạt lại Mentor đã bị tạm ngưng */
  async activate(adminId: string, userId: string): Promise<AdminMentorDto> {
    const profile = await this.requireProfile(userId);

    if (profile.status !== 'SUSPENDED') {
      throw new ConflictException(
        profile.status === 'ACTIVE'
          ? 'Mentor này đang hoạt động bình thường.'
          : 'Chỉ kích hoạt lại được Mentor đang bị tạm ngưng.',
      );
    }

    return this.changeStatus(
      adminId,
      userId,
      'ACTIVE',
      'Được Quản trị viên kích hoạt lại.',
    );
  }

  /**
   * Thu hồi vai trò Mentor. Đây là trạng thái CUỐI, không quay lại được.
   *
   * Khác tạm ngưng: các buổi trong tương lai bị hủy theo bảng ở mục 5.3, vì
   * người này không còn là Mentor nên không thể tiếp tục các buổi đã hẹn.
   */
  async revoke(
    adminId: string,
    userId: string,
    dto: AdminReasonDto,
  ): Promise<AdminMentorDto> {
    const profile = await this.requireProfile(userId);

    if (profile.status === 'REVOKED') {
      throw new ConflictException(
        'Vai trò Mentor của người này đã bị thu hồi.',
      );
    }
    if (profile.status !== 'ACTIVE' && profile.status !== 'SUSPENDED') {
      throw new ConflictException(
        'Chỉ thu hồi được vai trò của Mentor đang hoạt động hoặc đang bị tạm ngưng.',
      );
    }

    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.mentorProfile.update({
        where: { userId },
        data: {
          status: 'REVOKED',
          statusChangedAt: now,
          statusChangedById: adminId,
          statusReason: dto.reason,
        },
      });

      // Bỏ vai trò MENTOR khỏi tài khoản. Vai trò MENTEE giữ nguyên — người này
      // vẫn là người dùng bình thường và vẫn đặt lịch với Mentor khác được.
      await tx.userRole.deleteMany({ where: { userId, role: 'MENTOR' } });

      const upcoming = await tx.mentoringSession.findMany({
        where: {
          mentorId: userId,
          status: { in: ['PENDING', 'CONFIRMED'] },
          startAt: { gt: now },
        },
        select: { id: true, menteeId: true },
      });

      if (upcoming.length > 0) {
        await tx.mentoringSession.updateMany({
          where: { id: { in: upcoming.map((s) => s.id) } },
          data: {
            status: 'CANCELLED',
            cancelledAt: now,
            cancelledByUserId: adminId,
            cancelledByRole: 'ADMIN',
            cancelReason: `Vai trò Mentor đã bị thu hồi. Lý do: ${dto.reason}`,
          },
        });

        await tx.notification.createMany({
          data: upcoming.map((session) => ({
            userId: session.menteeId,
            type: 'SESSION_CANCELLED' as const,
            title: 'Buổi mentoring đã bị hủy',
            body:
              'Buổi hẹn của bạn đã bị hủy vì Mentor không còn hoạt động trên hệ ' +
              'thống. Bạn có thể tìm Mentor khác cùng lĩnh vực.',
            linkUrl: `/me/sessions/${session.id}`,
            payload: { sessionId: session.id },
          })),
        });
      }
    });

    return this.get(userId);
  }

  async get(userId: string): Promise<AdminMentorDto> {
    const row = await this.prisma.mentorProfile.findUnique({
      where: { userId },
      select: MENTOR_SELECT,
    });
    if (!row) throw new NotFoundException('Không tìm thấy hồ sơ Mentor này.');

    const active = await this.prisma.mentoringSession.count({
      where: { mentorId: userId, status: { in: ['PENDING', 'CONFIRMED'] } },
    });

    return this.toDto(row, active);
  }

  private async changeStatus(
    adminId: string,
    userId: string,
    status: MentorStatus,
    reason: string,
  ): Promise<AdminMentorDto> {
    // BR-74 · Luôn lưu người thực hiện, thời điểm và lý do
    await this.prisma.mentorProfile.update({
      where: { userId },
      data: {
        status,
        statusChangedAt: new Date(),
        statusChangedById: adminId,
        statusReason: reason,
      },
    });

    return this.get(userId);
  }

  private async requireProfile(userId: string) {
    const profile = await this.prisma.mentorProfile.findUnique({
      where: { userId },
      select: { userId: true, status: true },
    });
    if (!profile)
      throw new NotFoundException('Không tìm thấy hồ sơ Mentor này.');
    return profile;
  }

  private orderBy(
    sort: ListMentorsQueryDto['sort'],
  ): Prisma.MentorProfileOrderByWithRelationInput[] {
    switch (sort) {
      case 'rating':
        return [
          { ratingAvg: { sort: 'desc', nulls: 'last' } },
          { ratingCount: 'desc' },
        ];
      case 'newest':
        return [{ approvedAt: { sort: 'desc', nulls: 'last' } }];
      case 'sessions':
      default:
        return [{ completedSessionCount: 'desc' }, { ratingCount: 'desc' }];
    }
  }

  private toDto(row: MentorRow, activeSessionCount: number): AdminMentorDto {
    return {
      userId: row.userId,
      fullName: row.user.fullName,
      email: row.user.email,
      avatarUrl: row.user.avatarUrl,
      status: row.status,
      mentorType: row.mentorType,
      headline: row.headline,
      // BR-23 · Cột này đã chỉ mang điểm đã công bố
      ratingAvg: row.ratingAvg === null ? null : Number(row.ratingAvg),
      ratingCount: row.ratingCount,
      completedSessionCount: row.completedSessionCount,
      activeSessionCount,
      approvedAt: row.approvedAt?.toISOString() ?? null,
      statusChangedAt: row.statusChangedAt?.toISOString() ?? null,
      statusReason: row.statusReason,
      statusChangedByName: row.statusChangedBy?.fullName ?? null,
      accountLocked: row.user.status !== 'ACTIVE',
    };
  }
}
