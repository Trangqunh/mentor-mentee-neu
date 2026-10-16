import { Injectable, NotFoundException } from '@nestjs/common';
import {
  addDays,
  MAX_HORIZON_DAYS,
  SlotService,
  todayInVietnam,
  type SlotDay,
} from '../availability/slot.service';
import { PrismaService } from '../prisma/prisma.service';
import { MIN_REVIEWS_TO_PUBLISH_RATING } from '../reviews/review-rules';
import type { Prisma } from '../generated/prisma/client';
import type {
  MentorDetailDto,
  PublicReviewDto,
  ReviewListDto,
} from './dto/mentor-detail.dto';
import {
  PAGE_SIZE,
  type MentorSearchResultDto,
  type SearchMentorsDto,
} from './dto/search-mentors.dto';

/**
 * BR-23 · Dưới 3 đánh giá thì không công bố điểm trung bình.
 *
 * Lấy từ module đánh giá — nơi ghi giá trị vào cột `rating_avg` — để hai bên
 * không bao giờ dùng hai ngưỡng khác nhau. Khai lại ở đây thì sửa một chỗ mà
 * quên chỗ kia là điểm hiện ra sai.
 */
const MIN_REVIEWS_TO_SHOW_RATING = MIN_REVIEWS_TO_PUBLISH_RATING;

/** BR-80 · Mọi danh sách trong hệ thống phân trang 20 bản ghi mỗi trang */
const REVIEWS_PAGE_SIZE = 20;

const formatDate = (d: Date): string => d.toISOString().slice(0, 10);

/** Số ngày lịch trống trả về khi client không nói rõ khoảng cần xem */
const DEFAULT_SLOT_DAYS = 14;

@Injectable()
export class MentorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly slotService: SlotService,
  ) {}

  // =========================================================================
  // M-06 · Tìm kiếm và lọc Mentor
  // =========================================================================

  async search(dto: SearchMentorsDto): Promise<MentorSearchResultDto> {
    const page = dto.page ?? 1;
    const where = this.buildWhere(dto);

    const [total, rows] = await Promise.all([
      this.prisma.mentorProfile.count({ where }),
      this.prisma.mentorProfile.findMany({
        where,
        orderBy: this.buildOrderBy(dto.sort),
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        select: {
          userId: true,
          mentorType: true,
          headline: true,
          company: true,
          yearsExperience: true,
          ratingAvg: true,
          ratingCount: true,
          completedSessionCount: true,
          sessionDurationMinutes: true,
          acceptedMode: true,
          user: { select: { fullName: true, avatarUrl: true } },
          major: { select: { id: true, name: true } },
          // Thẻ mentor chỉ hiện tối đa 3 lĩnh vực (M-06 bước 5) nên chỉ lấy 3.
          // Cần orderBy để 3 lĩnh vực này ổn định giữa các lần gọi, nếu không
          // Postgres trả về thứ tự tùy ý và thẻ sẽ "nhảy" nội dung.
          fields: {
            select: { field: { select: { id: true, name: true } } },
            orderBy: [
              { field: { sortOrder: 'asc' } },
              { field: { name: 'asc' } },
            ],
            take: 3,
          },
          // fields ở đây là tổng số lĩnh vực thật, dùng để tính nhãn "+N".
          // Không suy ra từ mảng fields phía trên vì mảng đó đã bị cắt còn 3.
          _count: {
            select: { topics: { where: { isActive: true } }, fields: true },
          },
        },
      }),
    ]);

    return {
      items: rows.map((r) => ({
        id: r.userId,
        fullName: r.user.fullName,
        avatarUrl: r.user.avatarUrl,
        mentorType: r.mentorType,
        headline: r.headline,
        company: r.company,
        major: r.major,
        yearsExperience: r.yearsExperience,
        fields: r.fields.map((f) => f.field),
        fieldCount: r._count.fields,
        ratingAvg: this.publicRating(r.ratingAvg, r.ratingCount),
        ratingCount: r.ratingCount,
        completedSessionCount: r.completedSessionCount,
        sessionDurationMinutes: r.sessionDurationMinutes,
        acceptedMode: r.acceptedMode,
        topicCount: r._count.topics,
      })),
      total,
      page,
      pageSize: PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    };
  }

  /**
   * Dựng điều kiện lọc.
   *
   * BR-20 · Chỉ hiện mentor thỏa đồng thời: hồ sơ ACTIVE, tài khoản ACTIVE,
   * email đã xác thực. Ba điều kiện này luôn có, không phụ thuộc bộ lọc.
   */
  private buildWhere(dto: SearchMentorsDto): Prisma.MentorProfileWhereInput {
    const where: Prisma.MentorProfileWhereInput = {
      status: 'ACTIVE',
      user: { status: 'ACTIVE', emailVerifiedAt: { not: null } },
    };

    if (dto.q) {
      // Tìm không phân biệt chữ hoa thường trong 3 chỗ Mentee hay tìm nhất
      where.OR = [
        { user: { fullName: { contains: dto.q, mode: 'insensitive' } } },
        { headline: { contains: dto.q, mode: 'insensitive' } },
        { company: { contains: dto.q, mode: 'insensitive' } },
      ];
    }

    // Nhiều lĩnh vực nghĩa là "có ít nhất một trong số này", không phải "có tất cả"
    if (dto.fieldIds?.length) {
      where.fields = { some: { fieldId: { in: dto.fieldIds } } };
    }

    if (dto.skillIds?.length) {
      where.skills = { some: { skillId: { in: dto.skillIds } } };
    }

    if (dto.majorId) where.majorId = dto.majorId;

    if (dto.mentorTypes?.length) {
      where.mentorType = { in: dto.mentorTypes };
    }

    if (dto.minYears !== undefined) {
      where.yearsExperience = { gte: dto.minYears };
    }

    // BR-23 · Lọc theo điểm chỉ áp cho mentor đã đủ 3 đánh giá, vì mentor chưa
    // đủ thì chưa có điểm công bố để so sánh
    if (dto.minRating !== undefined) {
      where.ratingAvg = { gte: dto.minRating };
      where.ratingCount = { gte: MIN_REVIEWS_TO_SHOW_RATING };
    }

    if (dto.mode) {
      where.acceptedMode = { in: [dto.mode, 'BOTH'] };
    }

    return where;
  }

  /**
   * BR-21 · Sắp xếp mặc định: điểm giảm dần, rồi số buổi giảm dần, rồi mới nhất.
   *
   * `nulls: 'last'` để mentor chưa có điểm không chiếm đầu danh sách — đây cũng
   * là yêu cầu ở BR-23.
   */
  private buildOrderBy(
    sort?: string,
  ): Prisma.MentorProfileOrderByWithRelationInput[] {
    switch (sort) {
      case 'sessions':
        return [
          { completedSessionCount: 'desc' },
          { ratingAvg: { sort: 'desc', nulls: 'last' } },
        ];
      case 'newest':
        return [{ approvedAt: { sort: 'desc', nulls: 'last' } }];
      default:
        return [
          { ratingAvg: { sort: 'desc', nulls: 'last' } },
          { completedSessionCount: 'desc' },
          { approvedAt: { sort: 'desc', nulls: 'last' } },
        ];
    }
  }

  // =========================================================================
  // M-07 · Chi tiết Mentor
  // =========================================================================

  async findOne(mentorId: string): Promise<MentorDetailDto> {
    const p = await this.prisma.mentorProfile.findFirst({
      where: {
        userId: mentorId,
        status: 'ACTIVE',
        user: { status: 'ACTIVE', emailVerifiedAt: { not: null } },
      },
      select: {
        userId: true,
        mentorType: true,
        headline: true,
        bio: true,
        yearsExperience: true,
        currentPosition: true,
        company: true,
        cohortYear: true,
        ratingAvg: true,
        ratingCount: true,
        completedSessionCount: true,
        sessionDurationMinutes: true,
        acceptedMode: true,
        defaultLocation: true,
        autoConfirm: true,
        approvedAt: true,
        user: { select: { fullName: true, avatarUrl: true, createdAt: true } },
        major: { select: { id: true, name: true } },
        fields: { select: { field: { select: { id: true, name: true } } } },
        skills: { select: { skill: { select: { id: true, name: true } } } },
        experiences: {
          orderBy: [{ startDate: 'desc' }],
          select: {
            type: true,
            organization: true,
            title: true,
            startDate: true,
            endDate: true,
            description: true,
          },
        },
        topics: {
          where: { isActive: true },
          orderBy: [{ sortOrder: 'asc' }],
          select: {
            id: true,
            title: true,
            description: true,
            field: { select: { id: true, name: true } },
          },
        },
        _count: { select: { availability: true } },
      },
    });

    if (!p) {
      // Không phân biệt "không tồn tại" và "chưa được duyệt / đã bị tạm ngưng",
      // để không tiết lộ sự tồn tại của hồ sơ chưa công khai
      throw new NotFoundException('Không tìm thấy Mentor này');
    }

    const [breakdown, recentReviews] = await Promise.all([
      this.ratingBreakdown(mentorId),
      this.reviews(mentorId, 1, 5),
    ]);

    return {
      id: p.userId,
      fullName: p.user.fullName,
      avatarUrl: p.user.avatarUrl,
      mentorType: p.mentorType,
      headline: p.headline,
      bio: p.bio,
      yearsExperience: p.yearsExperience,
      currentPosition: p.currentPosition,
      company: p.company,
      major: p.major,
      cohortYear: p.cohortYear,
      fields: p.fields.map((f) => f.field),
      skills: p.skills.map((s) => s.skill),
      experiences: p.experiences.map((e) => ({
        type: e.type,
        organization: e.organization,
        title: e.title,
        startDate: formatDate(e.startDate),
        endDate: e.endDate ? formatDate(e.endDate) : null,
        description: e.description,
      })),
      topics: p.topics,
      ratingAvg: this.publicRating(p.ratingAvg, p.ratingCount),
      ratingCount: p.ratingCount,
      completedSessionCount: p.completedSessionCount,
      ratingBreakdown: breakdown,
      sessionDurationMinutes: p.sessionDurationMinutes,
      acceptedMode: p.acceptedMode,
      defaultLocation: p.defaultLocation,
      autoConfirm: p.autoConfirm,
      hasAvailability: p._count.availability > 0,
      joinedAt: (p.approvedAt ?? p.user.createdAt).toISOString(),
      recentReviews: recentReviews.items,
    };
  }

  // =========================================================================
  // Lịch trống công khai — phục vụ khung đặt lịch ở trang chi tiết
  // =========================================================================

  /**
   * @param viewerId Người đang xem, nếu đã đăng nhập. Dùng để không gạch mờ
   *   slot mà chính người này đang giữ chỗ (BR-36c).
   */
  async slots(
    mentorId: string,
    from?: string,
    to?: string,
    viewerId?: string,
  ): Promise<SlotDay[]> {
    // Cùng điều kiện công khai như findOne: mentor chưa duyệt hoặc đang bị tạm
    // ngưng thì coi như không tồn tại (BR-20)
    const visible = await this.prisma.mentorProfile.findFirst({
      where: {
        userId: mentorId,
        status: 'ACTIVE',
        user: { status: 'ACTIVE', emailVerifiedAt: { not: null } },
      },
      select: { userId: true },
    });
    if (!visible) {
      throw new NotFoundException('Không tìm thấy Mentor này');
    }

    const today = todayInVietnam();
    const start = from && from > today ? from : today;
    const end = to ?? addDays(start, DEFAULT_SLOT_DAYS - 1);

    // Chặn khoảng quá rộng ngay tại đây; SlotService vẫn cắt lần nữa theo BR-29
    const hardLimit = addDays(today, MAX_HORIZON_DAYS);

    return this.slotService.getSlots(
      mentorId,
      start,
      end > hardLimit ? hardLimit : end,
      viewerId,
    );
  }

  // =========================================================================
  // Đánh giá công khai
  // =========================================================================

  async reviews(
    mentorId: string,
    page = 1,
    pageSize = REVIEWS_PAGE_SIZE,
  ): Promise<ReviewListDto> {
    // BR-61 · Đánh giá bị ẩn không hiện công khai
    const where = { mentorId, isHidden: false } as const;

    const [total, rows] = await Promise.all([
      this.prisma.review.count({ where }),
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          mentee: { select: { fullName: true, avatarUrl: true } },
          session: { select: { topicText: true } },
        },
      }),
    ]);

    const items: PublicReviewDto[] = rows.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt.toISOString(),
      menteeName: r.mentee.fullName,
      menteeAvatarUrl: r.mentee.avatarUrl,
      topicText: r.session.topicText,
    }));

    return {
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  /** Số đánh giá theo từng mức sao, để vẽ phân bố trên trang chi tiết */
  private async ratingBreakdown(mentorId: string) {
    const rows = await this.prisma.review.groupBy({
      by: ['rating'],
      where: { mentorId, isHidden: false },
      _count: true,
    });

    const get = (star: number) =>
      rows.find((r) => r.rating === star)?._count ?? 0;

    return {
      star5: get(5),
      star4: get(4),
      star3: get(3),
      star2: get(2),
      star1: get(1),
    };
  }

  /**
   * BR-23 · Cột `ratingAvg` đã chỉ mang điểm đã công bố, chưa đủ 3 đánh giá thì
   * bản thân nó là NULL. Hàm này chỉ đổi kiểu Decimal sang number, và giữ lại
   * phép kiểm tra số đánh giá như một lớp bảo vệ nếu dữ liệu cũ chưa chuẩn.
   */
  private publicRating(
    avg: Prisma.Decimal | null,
    count: number,
  ): number | null {
    if (!avg || count < MIN_REVIEWS_TO_SHOW_RATING) return null;
    return Number(avg);
  }
}
