import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { SessionStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import {
  SESSIONS_PAGE_SIZE,
  SessionTab,
  SessionViewRole,
  type ConfirmSessionDto,
  type RejectSessionDto,
  type SessionItemDto,
  type SessionListDto,
  type SessionListQueryDto,
  type SessionTabCountsDto,
} from './dto/session.dto';
import {
  RESPOND_CUTOFF_HOURS,
  RESPOND_WITHIN_HOURS,
  canCancel,
  formatVnDateTime,
  respondDeadline,
} from './session-rules';

const HOUR = 3_600_000;

/** Trạng thái kết thúc, không chuyển tiếp được nữa */
const TERMINAL: SessionStatus[] = [
  'REJECTED',
  'EXPIRED',
  'CANCELLED',
  'NO_SHOW',
];

/**
 * Dữ liệu cần lấy kèm cho mỗi buổi hẹn. Khai một lần rồi dùng lại ở cả danh
 * sách và chi tiết, để hai chỗ không bao giờ trả về hình dạng khác nhau.
 *
 * Cố ý KHÔNG lấy `mentorPrivateNote`: đó là ghi chú riêng của mentor, mentee
 * không được thấy (BR-63). Không select thì không có đường nào lọt ra ngoài.
 */
const SESSION_INCLUDE = {
  mentor: {
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      mentorProfile: { select: { headline: true } },
    },
  },
  mentee: {
    select: {
      id: true,
      fullName: true,
      avatarUrl: true,
      menteeProfile: {
        select: { cohortYear: true, major: { select: { name: true } } },
      },
    },
  },
  review: { select: { id: true } },
} satisfies Prisma.MentoringSessionInclude;

type SessionRow = Prisma.MentoringSessionGetPayload<{
  include: typeof SESSION_INCLUDE;
}>;

/**
 * Lịch hẹn của tôi (M-11) và Mentor phản hồi yêu cầu (M-10, UC-17, UC-18).
 *
 * CÁCH XỬ LÝ VIỆC HẾT HẠN (BR-45): mọi lượt đọc và mọi hành động đều gọi
 * {@link expireOverdue} trước. Nghĩa là hệ thống đúng ngay cả khi chưa có công
 * việc định kỳ J-02, và không bao giờ có chuyện mentor nhìn thấy một yêu cầu
 * đã quá hạn mà vẫn bấm xác nhận được.
 *
 * Công việc định kỳ J-02 ở M-12 sẽ gọi đúng hàm này theo lịch. Lúc đó nó chỉ
 * thêm tính kịp thời — để yêu cầu chuyển sang hết hạn mà không cần ai mở trang —
 * chứ không phải thêm tính đúng đắn. Đặt tính đúng đắn vào một cron là mạo hiểm:
 * cron chết một buổi là dữ liệu sai một buổi.
 */
@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * BR-45 · Cho các yêu cầu quá hạn chuyển sang EXPIRED.
   *
   * Không sinh thông báo, đúng theo ghi chú ở mục 8 của tài liệu nghiệp vụ:
   * yêu cầu tự hết hạn chỉ hiện trong danh sách, để mentor không cảm thấy bị
   * nhắc nhở vì một việc mình đã bỏ qua.
   */
  async expireOverdue(): Promise<number> {
    const now = new Date();

    const { count } = await this.prisma.mentoringSession.updateMany({
      where: {
        status: 'PENDING',
        OR: [
          {
            createdAt: {
              lte: new Date(now.getTime() - RESPOND_WITHIN_HOURS * HOUR),
            },
          },
          {
            startAt: {
              lte: new Date(now.getTime() + RESPOND_CUTOFF_HOURS * HOUR),
            },
          },
        ],
      },
      data: { status: 'EXPIRED', expiredAt: now },
    });

    return count;
  }

  // =========================================================================
  // Đọc
  // =========================================================================

  async list(
    userId: string,
    query: SessionListQueryDto,
  ): Promise<SessionListDto> {
    await this.expireOverdue();

    const now = new Date();
    const page = query.page ?? 1;
    const where = this.whereForTab(userId, query.role, query.tab, now);

    const [rows, total, counts] = await Promise.all([
      this.prisma.mentoringSession.findMany({
        where,
        include: SESSION_INCLUDE,
        orderBy: this.orderForTab(query.tab),
        skip: (page - 1) * SESSIONS_PAGE_SIZE,
        take: SESSIONS_PAGE_SIZE,
      }),
      this.prisma.mentoringSession.count({ where }),
      this.countTabs(userId, query.role, now),
    ]);

    return {
      items: rows.map((row) => this.toDto(row, query.role, now)),
      total,
      page,
      pageSize: SESSIONS_PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / SESSIONS_PAGE_SIZE)),
      counts,
    };
  }

  /** Chi tiết một buổi hẹn. Chỉ hai bên tham gia xem được */
  async detail(userId: string, id: string): Promise<SessionItemDto> {
    await this.expireOverdue();

    const row = await this.prisma.mentoringSession.findUnique({
      where: { id },
      include: SESSION_INCLUDE,
    });

    // Không phân biệt "không tồn tại" với "không phải của bạn", để người ngoài
    // không dò được mã buổi hẹn nào đang tồn tại
    if (!row || (row.mentorId !== userId && row.menteeId !== userId)) {
      throw new NotFoundException('Không tìm thấy buổi hẹn này.');
    }

    const role =
      row.mentorId === userId ? SessionViewRole.MENTOR : SessionViewRole.MENTEE;

    return this.toDto(row, role, new Date());
  }

  // =========================================================================
  // UC-17 · Mentor xác nhận
  // =========================================================================

  async confirm(
    userId: string,
    id: string,
    dto: ConfirmSessionDto,
  ): Promise<SessionItemDto> {
    await this.expireOverdue();

    const session = await this.requireRespondable(userId, id);

    // BR-47 · Buổi Online phải có link họp, buổi Offline phải có địa điểm.
    // Bỏ trống thì lấy giá trị mặc định trong hồ sơ Mentor — mentor đã khai một
    // lần ở M-08 thì không phải nhập lại mỗi lần xác nhận.
    const profile = await this.prisma.mentorProfile.findUnique({
      where: { userId },
      select: { defaultMeetingUrl: true, defaultLocation: true },
    });

    const isOnline = session.mode === 'ONLINE';
    const meetingUrl = isOnline
      ? (dto.meetingUrl ?? profile?.defaultMeetingUrl ?? null)
      : null;
    const location = isOnline
      ? null
      : (dto.location ?? profile?.defaultLocation ?? null);

    if (isOnline && !meetingUrl) {
      throw new BadRequestException(
        'Buổi trực tuyến cần có link họp để Mentee biết vào đâu (BR-47).',
      );
    }
    if (!isOnline && !location) {
      throw new BadRequestException(
        'Buổi gặp trực tiếp cần có địa điểm cụ thể để Mentee biết đến đâu (BR-47).',
      );
    }
    if (isOnline && meetingUrl && !/^https?:\/\//i.test(meetingUrl)) {
      throw new BadRequestException(
        'Link họp phải là một địa chỉ web, bắt đầu bằng http:// hoặc https://',
      );
    }

    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      // Ghi có điều kiện `status: 'PENDING'`: nếu giữa lúc kiểm tra và lúc ghi
      // mà mentee vừa hủy, hoặc J-02 vừa cho hết hạn, thì không bản ghi nào
      // khớp và ta báo lỗi thay vì ghi đè lên trạng thái mới hơn
      const { count } = await tx.mentoringSession.updateMany({
        where: { id, mentorId: userId, status: 'PENDING' },
        data: {
          status: 'CONFIRMED',
          confirmedAt: now,
          meetingUrl,
          location,
          mentorNote: dto.mentorNote ?? null,
        },
      });

      if (count === 0) {
        throw new ConflictException(
          'Yêu cầu này vừa thay đổi trạng thái. Bạn tải lại danh sách giúp mình nhé.',
        );
      }

      // N-02 · Mentee được thông báo là buổi đã chốt
      await tx.notification.create({
        data: {
          userId: session.menteeId,
          type: 'REQUEST_CONFIRMED',
          title: 'Buổi mentoring đã được xác nhận',
          body:
            `${session.mentor.fullName} đã xác nhận buổi lúc ` +
            `${formatVnDateTime(session.startAt)}.` +
            (dto.mentorNote ? ` Ghi chú: ${dto.mentorNote}` : ''),
          linkUrl: `/me/sessions/${id}`,
          payload: { sessionId: id },
        },
      });

      return tx.mentoringSession.findUniqueOrThrow({
        where: { id },
        include: SESSION_INCLUDE,
      });
    });

    return this.toDto(updated, SessionViewRole.MENTOR, now);
  }

  // =========================================================================
  // UC-18 · Mentor từ chối
  // =========================================================================

  async reject(
    userId: string,
    id: string,
    dto: RejectSessionDto,
  ): Promise<SessionItemDto> {
    await this.expireOverdue();

    const session = await this.requireRespondable(userId, id);
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.mentoringSession.updateMany({
        where: { id, mentorId: userId, status: 'PENDING' },
        data: {
          status: 'REJECTED',
          rejectedAt: now,
          rejectReason: dto.reason,
        },
      });

      if (count === 0) {
        throw new ConflictException(
          'Yêu cầu này vừa thay đổi trạng thái. Bạn tải lại danh sách giúp mình nhé.',
        );
      }

      // N-03 · Mentee được biết lý do, và được dẫn về trang tìm Mentor khác.
      // Kèm lý do vào thông báo là có chủ đích: bị từ chối mà không biết vì sao
      // là trải nghiệm tệ nhất của cả luồng này.
      await tx.notification.create({
        data: {
          userId: session.menteeId,
          type: 'REQUEST_REJECTED',
          title: 'Yêu cầu mentoring chưa được nhận',
          body:
            `${session.mentor.fullName} chưa thể nhận buổi lúc ` +
            `${formatVnDateTime(session.startAt)}. Lý do: ${dto.reason}`,
          linkUrl: '/mentors',
          payload: { sessionId: id },
        },
      });

      return tx.mentoringSession.findUniqueOrThrow({
        where: { id },
        include: SESSION_INCLUDE,
      });
    });

    // Khung giờ tự trở lại trống vì thuật toán chia slot chỉ coi buổi ở trạng
    // thái đang giữ giờ là đã đặt — không phải xóa hay cập nhật gì thêm
    return this.toDto(updated, SessionViewRole.MENTOR, now);
  }

  // =========================================================================
  // Hỗ trợ
  // =========================================================================

  /** BR-43 · Chỉ mentor của buổi đó, và chỉ khi buổi đang PENDING */
  private async requireRespondable(userId: string, id: string) {
    const session = await this.prisma.mentoringSession.findUnique({
      where: { id },
      select: {
        id: true,
        mentorId: true,
        menteeId: true,
        status: true,
        mode: true,
        startAt: true,
        mentor: { select: { fullName: true, status: true } },
      },
    });

    if (!session) throw new NotFoundException('Không tìm thấy buổi hẹn này.');

    if (session.mentorId !== userId) {
      throw new ForbiddenException(
        'Chỉ Mentor của buổi hẹn này được xác nhận hoặc từ chối.',
      );
    }

    // Ngoại lệ E5 của UC-17 · Mentor bị Admin tạm ngưng thì không phản hồi được.
    // Các yêu cầu PENDING vẫn nằm đó cho đến khi tự hết hạn.
    if (session.mentor.status !== 'ACTIVE') {
      throw new ForbiddenException(
        'Tài khoản của bạn đang bị tạm ngưng nên chưa phản hồi được yêu cầu.',
      );
    }

    if (session.status !== 'PENDING') {
      throw new ConflictException(this.explainNotPending(session.status));
    }

    return session;
  }

  /** Câu trả lời cho các ngoại lệ E1, E2, E3 của UC-17 */
  private explainNotPending(status: SessionStatus): string {
    switch (status) {
      case 'EXPIRED':
        return 'Yêu cầu đã hết hạn nên không phản hồi được nữa.';
      case 'CANCELLED':
        return 'Mentee đã hủy yêu cầu này.';
      case 'CONFIRMED':
        return 'Buổi hẹn này đã được xác nhận trước đó.';
      case 'REJECTED':
        return 'Bạn đã từ chối yêu cầu này trước đó.';
      default:
        return 'Yêu cầu này không còn ở trạng thái chờ xác nhận.';
    }
  }

  private whereForTab(
    userId: string,
    role: SessionViewRole,
    tab: SessionTab,
    now: Date,
  ): Prisma.MentoringSessionWhereInput {
    const mine =
      role === SessionViewRole.MENTOR
        ? { mentorId: userId }
        : { menteeId: userId };
    const asMentor = role === SessionViewRole.MENTOR;

    switch (tab) {
      case SessionTab.PENDING:
        return { ...mine, status: 'PENDING' };

      case SessionTab.UPCOMING:
        return { ...mine, status: 'CONFIRMED', endAt: { gt: now } };

      case SessionTab.TO_REVIEW:
        // Mentor: buổi đã qua giờ mà chưa chốt kết quả (việc của M-12)
        // Mentee: buổi đã hoàn thành mà chưa viết đánh giá (việc của M-13)
        return asMentor
          ? { ...mine, status: 'CONFIRMED', endAt: { lte: now } }
          : { ...mine, status: 'COMPLETED', review: { is: null } };

      case SessionTab.PAST:
        // Với mentee, buổi CONFIRMED đã qua giờ cũng vào đây: mentee không có
        // việc gì để làm với nó nên đừng bắt họ nhìn ở tab "cần xử lý"
        return asMentor
          ? { ...mine, status: { in: [...TERMINAL, 'COMPLETED'] } }
          : {
              ...mine,
              OR: [
                { status: { in: TERMINAL } },
                { status: 'COMPLETED', review: { isNot: null } },
                { status: 'CONFIRMED', endAt: { lte: now } },
              ],
            };
    }
  }

  private orderForTab(
    tab: SessionTab,
  ): Prisma.MentoringSessionOrderByWithRelationInput {
    // Việc cần làm thì xếp gần nhất lên trước, chuyện đã qua thì mới nhất lên trước
    switch (tab) {
      case SessionTab.PENDING:
      case SessionTab.UPCOMING:
        return { startAt: 'asc' };
      default:
        return { startAt: 'desc' };
    }
  }

  private async countTabs(
    userId: string,
    role: SessionViewRole,
    now: Date,
  ): Promise<SessionTabCountsDto> {
    const count = (tab: SessionTab) =>
      this.prisma.mentoringSession.count({
        where: this.whereForTab(userId, role, tab, now),
      });

    const [pending, upcoming, toReview, past] = await Promise.all([
      count(SessionTab.PENDING),
      count(SessionTab.UPCOMING),
      count(SessionTab.TO_REVIEW),
      count(SessionTab.PAST),
    ]);

    return { pending, upcoming, toReview, past };
  }

  private toDto(
    row: SessionRow,
    role: SessionViewRole,
    now: Date,
  ): SessionItemDto {
    const asMentor = role === SessionViewRole.MENTOR;

    // Bên còn lại: mentee xem thì thấy mentor, mentor xem thì thấy mentee
    const party = asMentor
      ? {
          id: row.mentee.id,
          fullName: row.mentee.fullName,
          avatarUrl: row.mentee.avatarUrl,
          headline: null,
          cohortYear: row.mentee.menteeProfile?.cohortYear ?? null,
          majorName: row.mentee.menteeProfile?.major?.name ?? null,
        }
      : {
          id: row.mentor.id,
          fullName: row.mentor.fullName,
          avatarUrl: row.mentor.avatarUrl,
          headline: row.mentor.mentorProfile?.headline ?? null,
          cohortYear: null,
          majorName: null,
        };

    return {
      id: row.id,
      status: row.status,
      viewerRole: role,
      party,

      topicText: row.topicText,
      goal: row.goal,
      supportContent: row.supportContent,
      menteeMessage: row.menteeMessage,

      startAt: row.startAt.toISOString(),
      endAt: row.endAt.toISOString(),
      durationMinutes: row.durationMinutes,
      mode: row.mode,

      meetingUrl: row.meetingUrl,
      location: row.location,
      mentorNote: row.mentorNote,
      rejectReason: row.rejectReason,
      cancelReason: row.cancelReason,
      cancelledByRole: row.cancelledByRole,
      autoConfirmed: row.autoConfirmed,

      respondBy:
        row.status === 'PENDING'
          ? respondDeadline(row.createdAt, row.startAt).toISOString()
          : null,

      hasReview: row.review !== null,
      canCancel: canCancel(row.status, row.startAt, now),
      canRespond: asMentor && row.status === 'PENDING',

      createdAt: row.createdAt.toISOString(),
    };
  }
}
