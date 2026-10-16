import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ApplicationStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import {
  APPLICATIONS_PAGE_SIZE,
  type ApplicationDto,
  type ApplicationForReviewDto,
  type ApplicationListDto,
  type ListApplicationsQueryDto,
  type MyApplicationStateDto,
  type RejectApplicationDto,
  type SubmitApplicationDto,
} from './dto/application.dto';
import {
  REAPPLY_AFTER_HOURS,
  checkEligibility,
  missingRequirements,
  reapplyAt,
  type MentorEligibility,
} from './application-rules';

/**
 * Chuyển đối tượng thành chuỗi với khóa được sắp thứ tự, đệ quy.
 *
 * Cần đến nó vì kiểu `jsonb` của PostgreSQL KHÔNG giữ thứ tự khóa — nó tự chuẩn
 * hóa lại khi lưu. Đem `JSON.stringify` so sánh trực tiếp thì bản chụp đọc từ
 * database luôn khác bản vừa dựng trong bộ nhớ, dù nội dung y hệt, khiến cờ "hồ
 * sơ đã đổi sau khi gửi đơn" lúc nào cũng bật.
 */
function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);

  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }

  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`);

  return `{${entries.join(',')}}`;
}

/**
 * Mốc thời gian kèm giờ, dạng "17:30 ngày 17/10/2026".
 *
 * Mốc được nộp lại phải hiện cả GIỜ, không chỉ ngày. Từ bản 1.17 quy định là 24
 * giờ chứ không phải 7 ngày, nên nếu chỉ hiện ngày thì người bị từ chối lúc
 * 20:00 sẽ đọc thành "nộp lại từ ngày mai" rồi thử lúc 8 giờ sáng và bị chặn mà
 * không hiểu vì sao. Ở mức 7 ngày thì sai số một ngày không ai để ý; ở mức 24
 * giờ thì nó thành đúng một nửa quy định.
 */
const formatVnDateTime = (at: Date): string => {
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(at);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('hour')}:${get('minute')} ngày ${get('day')}/${get('month')}/${get('year')}`;
};

/**
 * Đăng ký làm Mentor và Admin duyệt (M-14, UC-26 + UC-27).
 *
 * Đây là nghiệp vụ đặc trưng của đề tài: một người dùng bình thường chuyển thành
 * Mentor. Ba điểm thiết kế đáng chú ý:
 *
 * 1. **Bản chụp hồ sơ (BR-66).** Đơn lưu lại toàn bộ hồ sơ dạng JSON tại thời
 *    điểm gửi. Admin xét dựa trên bản chụp, không phải hồ sơ hiện tại. Nếu xét
 *    theo hồ sơ hiện tại thì người dùng có thể gửi đơn với hồ sơ đầy đủ rồi xóa
 *    hết nội dung, mà Admin vẫn duyệt vì không biết.
 *
 * 2. **Trạng thái hồ sơ tách khỏi kết quả xét đơn** (mục 5.3 của tài liệu).
 *    Admin từ chối thì hồ sơ quay về DRAFT, không có trạng thái REJECTED cho hồ
 *    sơ. Kết quả xét nằm ở bảng `mentor_applications`. Nhờ vậy người dùng bổ sung
 *    hồ sơ rồi nộp lại mà không cần thao tác đặc biệt nào.
 *
 * 3. **Checklist BR-14 dùng chung** với trang hồ sơ. Giao diện mở nút Gửi đơn dựa
 *    trên cùng hàm mà server dùng để chặn, nên không có cảnh nút bấm được mà
 *    server từ chối.
 */
@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  // =========================================================================
  // UC-26 · Người dùng gửi đơn
  // =========================================================================

  /** Trạng thái đăng ký của chính người dùng: checklist, đơn gần nhất, gửi được chưa */
  async myState(userId: string): Promise<MyApplicationStateDto> {
    const [user, latest] = await Promise.all([
      this.loadProfileForEligibility(userId),
      this.prisma.mentorApplication.findFirst({
        where: { userId },
        orderBy: { submittedAt: 'desc' },
        include: { reviewedBy: { select: { fullName: true } } },
      }),
    ]);

    const eligibility = checkEligibility(user.eligibilityInput);
    const isMentor = user.roles.includes('MENTOR');
    const blocked = this.explainCannotApply({
      isMentor,
      emailVerified: user.emailVerifiedAt !== null,
      eligibility,
      latest,
      now: new Date(),
    });

    return {
      isMentor,
      eligibility,
      canApply: blocked === null,
      blockedReason: blocked?.message ?? null,
      latest: latest ? this.toDto(latest) : null,
    };
  }

  /** BR-64, BR-65, BR-66, BR-69 · Gửi đơn */
  async submit(
    userId: string,
    dto: SubmitApplicationDto,
  ): Promise<ApplicationDto> {
    const user = await this.loadProfileForEligibility(userId);
    const latest = await this.prisma.mentorApplication.findFirst({
      where: { userId },
      orderBy: { submittedAt: 'desc' },
    });

    const eligibility = checkEligibility(user.eligibilityInput);
    const blocked = this.explainCannotApply({
      isMentor: user.roles.includes('MENTOR'),
      emailVerified: user.emailVerifiedAt !== null,
      eligibility,
      latest,
      now: new Date(),
    });

    if (blocked) {
      // Phân biệt theo LOẠI trở ngại, không đoán theo trạng thái đơn: hồ sơ
      // thiếu là lỗi dữ liệu vào nên 400, còn đang có đơn chờ hoặc chưa hết hạn
      // nộp lại là xung đột trạng thái nên 409 — hai bên gọi xử lý khác nhau.
      throw blocked.kind === 'invalid'
        ? new BadRequestException(blocked.message)
        : new ConflictException(blocked.message);
    }

    const created = await this.prisma.mentorApplication.create({
      data: {
        userId,
        motivation: dto.motivation,
        // BR-66 · Bản chụp hồ sơ tại thời điểm gửi
        profileSnapshot: user.snapshot,
      },
      include: { reviewedBy: { select: { fullName: true } } },
    });

    // UC-26 bước 5 có nói "sinh thông báo cho Admin", nhưng ma trận thông báo ở
    // mục 8 không có mốc nào cho việc đó và `NotificationType` cũng không có giá
    // trị tương ứng. Thay vào đó số đơn đang chờ được trả về ở danh sách quản trị
    // để hiện ngay trên menu. Xem nhật ký thay đổi bản 1.9.

    return this.toDto(created);
  }

  // =========================================================================
  // UC-27 · Admin xét đơn
  // =========================================================================

  async list(query: ListApplicationsQueryDto): Promise<ApplicationListDto> {
    const status: ApplicationStatus = query.status ?? 'PENDING';
    const page = query.page ?? 1;
    const where = { status };

    const [rows, total, pendingCount] = await Promise.all([
      this.prisma.mentorApplication.findMany({
        where,
        orderBy: { submittedAt: status === 'PENDING' ? 'asc' : 'desc' },
        skip: (page - 1) * APPLICATIONS_PAGE_SIZE,
        take: APPLICATIONS_PAGE_SIZE,
        include: {
          reviewedBy: { select: { fullName: true } },
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              avatarUrl: true,
              createdAt: true,
              _count: { select: { menteeSessions: true } },
            },
          },
        },
      }),
      this.prisma.mentorApplication.count({ where }),
      this.prisma.mentorApplication.count({ where: { status: 'PENDING' } }),
    ]);

    // Đơn chờ lâu nhất lên trước: người nộp sớm không nên phải chờ lâu hơn
    const items = await Promise.all(rows.map((row) => this.toReviewDto(row)));

    return {
      items,
      total,
      page,
      pageSize: APPLICATIONS_PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / APPLICATIONS_PAGE_SIZE)),
      pendingCount,
    };
  }

  /**
   * BR-68 · Duyệt đơn: cấp vai trò MENTOR và đưa hồ sơ sang ACTIVE.
   *
   * Cả ba việc — đổi trạng thái đơn, cấp vai trò, đổi trạng thái hồ sơ — nằm
   * trong một giao dịch. Thiếu một bước là hệ thống rơi vào trạng thái vô nghĩa:
   * đơn đã duyệt mà người dùng không có vai trò Mentor, hoặc có vai trò mà hồ sơ
   * chưa công khai.
   */
  async approve(adminId: string, id: string): Promise<ApplicationDto> {
    const application = await this.requirePending(id);
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.mentorApplication.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedAt: now, reviewedById: adminId },
      });
      if (count === 0) {
        throw new ConflictException('Đơn này vừa được người khác xét.');
      }

      await tx.userRole.upsert({
        where: { userId_role: { userId: application.userId, role: 'MENTOR' } },
        create: { userId: application.userId, role: 'MENTOR' },
        update: {},
      });

      // Hồ sơ chắc chắn đã tồn tại: BR-14 buộc khai xong hồ sơ mới gửi được đơn
      await tx.mentorProfile.update({
        where: { userId: application.userId },
        data: {
          status: 'ACTIVE',
          approvedAt: now,
          statusChangedAt: now,
          statusChangedById: adminId,
        },
      });

      // N-07 · Kèm hướng dẫn bước tiếp theo, vì hồ sơ được duyệt mà chưa khai
      // lịch rảnh thì vẫn không ai đặt được (BR-20)
      await tx.notification.create({
        data: {
          userId: application.userId,
          type: 'APPLICATION_REVIEWED',
          title: 'Đơn đăng ký làm Mentor đã được duyệt',
          body:
            'Chúc mừng bạn đã trở thành Mentor. Bước tiếp theo là khai lịch nhận ' +
            'hẹn để Mentee đặt lịch được với bạn.',
          linkUrl: '/mentor/availability',
          payload: { applicationId: id },
        },
      });

      return tx.mentorApplication.findUniqueOrThrow({
        where: { id },
        include: { reviewedBy: { select: { fullName: true } } },
      });
    });

    return this.toDto(updated);
  }

  /** BR-67 · Từ chối kèm lý do, và mốc được nộp lại sau 24 giờ */
  async reject(
    adminId: string,
    id: string,
    dto: RejectApplicationDto,
  ): Promise<ApplicationDto> {
    const application = await this.requirePending(id);
    const now = new Date();
    const reapply = reapplyAt(now);

    const updated = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.mentorApplication.updateMany({
        where: { id, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          reviewedAt: now,
          reviewedById: adminId,
          rejectReason: dto.reason,
          canReapplyAt: reapply,
        },
      });
      if (count === 0) {
        throw new ConflictException('Đơn này vừa được người khác xét.');
      }

      // Hồ sơ quay về DRAFT, không có trạng thái REJECTED cho hồ sơ (mục 5.3).
      // Nhờ vậy người dùng bổ sung rồi nộp lại mà không cần thao tác gì đặc biệt.
      await tx.mentorProfile.updateMany({
        where: { userId: application.userId, status: 'PENDING' },
        data: {
          status: 'DRAFT',
          statusChangedAt: now,
          statusChangedById: adminId,
        },
      });

      await tx.notification.create({
        data: {
          userId: application.userId,
          type: 'APPLICATION_REVIEWED',
          title: 'Đơn đăng ký làm Mentor chưa được duyệt',
          body:
            `Lý do: ${dto.reason} Bạn bổ sung hồ sơ theo đúng góp ý rồi nộp ` +
            `lại sau ${formatVnDateTime(reapply)} nhé.`,
          linkUrl: '/become-mentor',
          payload: { applicationId: id },
        },
      });

      return tx.mentorApplication.findUniqueOrThrow({
        where: { id },
        include: { reviewedBy: { select: { fullName: true } } },
      });
    });

    return this.toDto(updated);
  }

  // =========================================================================
  // Hỗ trợ
  // =========================================================================

  private async requirePending(id: string) {
    const application = await this.prisma.mentorApplication.findUnique({
      where: { id },
      select: { id: true, userId: true, status: true },
    });

    if (!application) throw new NotFoundException('Không tìm thấy đơn này.');

    if (application.status !== 'PENDING') {
      throw new ConflictException(
        application.status === 'APPROVED'
          ? 'Đơn này đã được duyệt trước đó.'
          : 'Đơn này đã bị từ chối trước đó.',
      );
    }

    return application;
  }

  /**
   * Vì sao chưa gửi được đơn. Trả về null nghĩa là gửi được.
   *
   * Thứ tự kiểm tra theo mức độ khó xử lý: điều không thể đổi trước, điều người
   * dùng tự làm được sau. Nói "bạn đã là Mentor" thì không cần nhắc thiếu kỹ năng.
   */
  private explainCannotApply(input: {
    isMentor: boolean;
    emailVerified: boolean;
    eligibility: MentorEligibility;
    latest: { status: ApplicationStatus; canReapplyAt: Date | null } | null;
    now: Date;
  }): { message: string; kind: 'conflict' | 'invalid' } | null {
    // BR-69 · Đã là Mentor thì không gửi đơn nữa
    if (input.isMentor) {
      return {
        kind: 'conflict',
        message: 'Bạn đã là Mentor nên không cần gửi đơn nữa.',
      };
    }

    // BR-03 · Phải xác thực email trước khi gửi đơn. Guard đã chặn ở endpoint
    // gửi đơn, câu này để endpoint xem trạng thái nói rõ cần làm gì.
    if (!input.emailVerified) {
      return {
        kind: 'invalid',
        message: 'Bạn cần xác thực email trước khi gửi đơn làm Mentor.',
      };
    }

    // BR-64 · Tối đa một đơn đang chờ
    if (input.latest?.status === 'PENDING') {
      return {
        kind: 'conflict',
        message:
          'Bạn đang có một đơn chờ Quản trị viên xét. Hãy đợi kết quả nhé.',
      };
    }

    // BR-67 · Bị từ chối thì chờ REAPPLY_AFTER_HOURS giờ
    if (
      input.latest?.status === 'REJECTED' &&
      input.latest.canReapplyAt &&
      input.latest.canReapplyAt > input.now
    ) {
      return {
        kind: 'conflict',
        message:
          `Đơn trước của bạn chưa được duyệt. Theo quy định, bạn được nộp lại ` +
          `sau ${formatVnDateTime(input.latest.canReapplyAt)} — tức ` +
          `${REAPPLY_AFTER_HOURS} giờ sau lần xét trước.`,
      };
    }

    // BR-65 · Hồ sơ phải thỏa toàn bộ BR-14
    if (!input.eligibility.isComplete) {
      const missing = missingRequirements(input.eligibility);
      return {
        kind: 'invalid',
        message: `Hồ sơ Mentor của bạn còn thiếu: ${missing.join(', ')}.`,
      };
    }

    return null;
  }

  /**
   * Đọc hồ sơ để xét BR-14, đồng thời dựng luôn bản chụp cho BR-66.
   *
   * Một lượt truy vấn cho cả hai việc: dữ liệu cần để xét điều kiện đúng bằng dữ
   * liệu cần lưu vào bản chụp.
   */
  private async loadProfileForEligibility(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        fullName: true,
        email: true,
        avatarUrl: true,
        emailVerifiedAt: true,
        createdAt: true,
        roles: { select: { role: true } },
        mentorProfile: {
          select: {
            status: true,
            mentorType: true,
            headline: true,
            bio: true,
            yearsExperience: true,
            currentPosition: true,
            company: true,
            cohortYear: true,
            major: { select: { name: true } },
            fields: { select: { field: { select: { name: true } } } },
            skills: { select: { skill: { select: { name: true } } } },
            experiences: {
              orderBy: { startDate: 'desc' },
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
              select: { title: true, description: true },
            },
          },
        },
      },
    });

    const p = user.mentorProfile;

    return {
      roles: user.roles.map((r) => r.role),
      emailVerifiedAt: user.emailVerifiedAt,

      eligibilityInput: {
        mentorType: p?.mentorType,
        headline: p?.headline,
        bio: p?.bio,
        experienceCount: p?.experiences.length ?? 0,
        fieldCount: p?.fields.length ?? 0,
        skillCount: p?.skills.length ?? 0,
        activeTopicCount: p?.topics.length ?? 0,
      },

      // BR-66 · Bản chụp. Lưu TÊN của lĩnh vực, kỹ năng, chuyên ngành chứ không
      // lưu mã: Admin đọc bản chụp nhiều tháng sau vẫn hiểu, kể cả khi danh mục
      // đã bị đổi tên hoặc xóa.
      snapshot: {
        capturedAt: new Date().toISOString(),
        fullName: user.fullName,
        email: user.email,
        mentorType: p?.mentorType ?? null,
        headline: p?.headline ?? null,
        bio: p?.bio ?? null,
        yearsExperience: p?.yearsExperience ?? 0,
        currentPosition: p?.currentPosition ?? null,
        company: p?.company ?? null,
        cohortYear: p?.cohortYear ?? null,
        major: p?.major?.name ?? null,
        fields: (p?.fields ?? []).map((f) => f.field.name),
        skills: (p?.skills ?? []).map((s) => s.skill.name),
        experiences: (p?.experiences ?? []).map((e) => ({
          type: e.type,
          organization: e.organization,
          title: e.title,
          startDate: e.startDate.toISOString().slice(0, 10),
          endDate: e.endDate ? e.endDate.toISOString().slice(0, 10) : null,
          description: e.description,
        })),
        topics: (p?.topics ?? []).map((t) => ({
          title: t.title,
          description: t.description,
        })),
      },
    };
  }

  private toDto(row: {
    id: string;
    status: ApplicationStatus;
    motivation: string;
    submittedAt: Date;
    reviewedAt: Date | null;
    rejectReason: string | null;
    canReapplyAt: Date | null;
    reviewedBy?: { fullName: string } | null;
  }): ApplicationDto {
    return {
      id: row.id,
      status: row.status,
      motivation: row.motivation,
      submittedAt: row.submittedAt.toISOString(),
      reviewedAt: row.reviewedAt?.toISOString() ?? null,
      reviewedByName: row.reviewedBy?.fullName ?? null,
      rejectReason: row.rejectReason,
      canReapplyAt: row.canReapplyAt?.toISOString() ?? null,
    };
  }

  /** Đơn kèm bản chụp và thông tin tài khoản, dành cho Admin xét */
  private async toReviewDto(row: {
    id: string;
    status: ApplicationStatus;
    motivation: string;
    submittedAt: Date;
    reviewedAt: Date | null;
    rejectReason: string | null;
    canReapplyAt: Date | null;
    profileSnapshot: unknown;
    reviewedBy: { fullName: string } | null;
    user: {
      id: string;
      fullName: string;
      email: string;
      avatarUrl: string | null;
      createdAt: Date;
      _count: { menteeSessions: number };
    };
  }): Promise<ApplicationForReviewDto> {
    // Ngoại lệ E5 của UC-26 · Hồ sơ đã đổi sau khi gửi đơn thì Admin cần biết,
    // nhưng vẫn xét theo bản chụp (BR-66)
    const current = await this.loadProfileForEligibility(row.user.id);
    const snapshot = row.profileSnapshot as Record<string, unknown> | null;

    const comparable = (value: Record<string, unknown> | null) => {
      if (!value) return '';
      // Bỏ mốc thời gian chụp ra khỏi phép so sánh, nó luôn khác nhau
      const rest = { ...value };
      delete rest.capturedAt;
      return stableStringify(rest);
    };

    return {
      ...this.toDto(row),
      userId: row.user.id,
      fullName: row.user.fullName,
      email: row.user.email,
      avatarUrl: row.user.avatarUrl,
      joinedAt: row.user.createdAt.toISOString(),
      menteeSessionCount: row.user._count.menteeSessions,
      profileSnapshot: snapshot,
      profileChangedSinceSubmit:
        comparable(snapshot) !== comparable(current.snapshot),
    };
  }
}
