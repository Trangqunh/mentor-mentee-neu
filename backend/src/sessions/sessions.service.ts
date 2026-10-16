import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import type { SessionStatus } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import {
  REASON_MIN,
  SESSIONS_PAGE_SIZE,
  SessionTab,
  SessionViewRole,
  type CancelSessionDto,
  type CompleteSessionDto,
  type ConfirmSessionDto,
  type NoShowSessionDto,
  type RejectSessionDto,
  type SessionItemDto,
  type SessionListDto,
  type SessionListQueryDto,
  type SessionTabCountsDto,
} from './dto/session.dto';
import { canEditReview } from '../reviews/review-rules';
import { MY_REVIEW_SELECT } from '../reviews/reviews.service';
import {
  RESPOND_CUTOFF_HOURS,
  RESPOND_WITHIN_HOURS,
  REVIEW_WINDOW_DAYS,
  SETTLE_WINDOW_HOURS,
  autoCompleteAt,
  canCancel,
  canComplete,
  canMarkNoShow,
  cancelKind,
  formatVnDateTime,
  reasonMinFor,
  respondDeadline,
} from './session-rules';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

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
 * Lưu ý về `mentorPrivateNote` (BR-63): `include` lấy toàn bộ cột vô hướng nên
 * ghi chú riêng CÓ nằm trong dữ liệu đọc lên. Việc chặn nằm ở {@link toDto} —
 * chỉ gán vào kết quả khi người xem chính là mentor của buổi đó. Mentee luôn
 * nhận `null`.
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
  review: { select: MY_REVIEW_SELECT },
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
  private readonly logger = new Logger(SessionsService.name);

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
  // UC-22 · Hủy buổi hẹn (bên nào cũng được)
  // =========================================================================

  /**
   * BR-48, BR-48b, BR-49, BR-50 · Hủy buổi hẹn.
   *
   * Có HAI loại hủy, phân biệt bằng {@link cancelKind}:
   *
   *   - Hủy sớm (còn ≥ 24 giờ): chuyện bình thường của việc sắp xếp lịch. Lý do
   *     tối thiểu 10 ký tự, không ghi nhận gì thêm.
   *   - Hủy muộn (còn dưới 24 giờ): vẫn cho hủy, nhưng lý do tối thiểu 30 ký
   *     tự, thông báo gửi bên kia nói rõ là hủy sát giờ, và cờ `isLateCancel`
   *     được bật để màn hình quản trị A-02 đếm theo BR-51.
   *
   * Lý do cho hủy muộn tồn tại nằm ở {@link cancelKind}. Tóm lại: chặn hủy
   * không giữ được buổi hẹn, chỉ giữ lại sự im lặng.
   *
   * Về BR-50 "khung giờ được trả về trống ngay": không phải làm gì thêm. Thuật
   * toán chia slot chỉ coi buổi ở trạng thái PENDING hoặc CONFIRMED là đã chiếm
   * giờ, nên đổi trạng thái sang CANCELLED là khung giờ tự trống. Ràng buộc
   * EXCLUDE trong database cũng có cùng điều kiện nên người khác đặt được ngay.
   *
   * Lưu ý với hủy muộn: BR-28 chặn đặt mới dưới 12 giờ, nên khung giờ vừa trả
   * về trống trên thực tế thường không ai đặt kịp. Đó là lý do hủy muộn đáng bị
   * ghi nhận — nó làm mất hẳn một buổi của bên còn lại.
   *
   * Về BR-51 "đếm số lần hủy muộn trong 30 ngày, đạt 3 lần thì cảnh báo":
   * `cancelled_by_user_id`, `cancelled_at` và `is_late_cancel` đã lưu đủ để đếm
   * bất cứ lúc nào, nên cảnh báo là một câu truy vấn ở màn hình quản trị A-02
   * (M-15), không phải một bộ đếm phải duy trì song song. Bộ đếm riêng chỉ thêm
   * chỗ để sai lệch.
   */
  async cancel(
    userId: string,
    id: string,
    dto: CancelSessionDto,
  ): Promise<SessionItemDto> {
    await this.expireOverdue();

    const session = await this.requireParticipant(userId, id);
    const isMentor = session.mentorId === userId;
    const now = new Date();

    const kind = cancelKind(session.status, session.startAt, isMentor, now);
    if (kind === null) {
      throw this.explainCannotCancel(session.status, isMentor);
    }

    // BR-48b · Ngưỡng độ dài lý do phụ thuộc thời điểm hủy, nên không kiểm được
    // bằng decorator ở DTO — DTO không biết giờ hẹn là lúc nào
    const reasonMin = reasonMinFor(kind, REASON_MIN);
    if (dto.reason.length < reasonMin) {
      throw new BadRequestException(
        `Hủy sát giờ cần lý do ít nhất ${reasonMin} ký tự. ` +
          `Bên còn lại đã dành thời gian cho buổi này và gần như không còn cơ ` +
          `hội sắp xếp việc khác, nên họ xứng đáng biết rõ chuyện gì đã xảy ra.`,
      );
    }

    const isLate = kind === 'LATE';

    const updated = await this.prisma.$transaction(async (tx) => {
      // Điều kiện trạng thái nằm trong câu ghi: hai bên cùng bấm hủy gần như
      // đồng thời thì chỉ một lượt khớp, lượt sau nhận 409 (ngoại lệ E3 của
      // UC-22) thay vì ghi đè lên vết hủy của người kia
      const { count } = await tx.mentoringSession.updateMany({
        where: { id, status: { in: ['PENDING', 'CONFIRMED'] } },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
          cancelledByUserId: userId,
          cancelledByRole: isMentor ? 'MENTOR' : 'MENTEE',
          cancelReason: dto.reason,
          isLateCancel: isLate,
        },
      });

      if (count === 0) {
        throw new ConflictException(
          'Buổi hẹn này vừa được hủy hoặc vừa đổi trạng thái. Bạn tải lại giúp mình nhé.',
        );
      }

      // N-05 · Bên còn lại được biết ai hủy và vì sao
      const actorName = isMentor
        ? session.mentor.fullName
        : session.mentee.fullName;

      // Hủy sát giờ thì tiêu đề nói thẳng ra. Người nhận cần nhận ra ngay mức
      // độ gấp từ danh sách thông báo, không phải mở ra đọc mới biết là buổi
      // tối nay vừa bị bỏ.
      await tx.notification.create({
        data: {
          userId: isMentor ? session.menteeId : session.mentorId,
          type: 'SESSION_CANCELLED',
          title: isLate
            ? 'Buổi mentoring đã bị hủy sát giờ'
            : 'Buổi mentoring đã bị hủy',
          body:
            `${actorName} đã hủy buổi lúc ${formatVnDateTime(session.startAt)}` +
            (isLate ? ', khi còn dưới 24 giờ trước giờ hẹn' : '') +
            `. Lý do: ${dto.reason}`,
          linkUrl: `/me/sessions/${id}`,
          payload: { sessionId: id, isLateCancel: isLate },
        },
      });

      return tx.mentoringSession.findUniqueOrThrow({
        where: { id },
        include: SESSION_INCLUDE,
      });
    });

    return this.toDto(
      updated,
      isMentor ? SessionViewRole.MENTOR : SessionViewRole.MENTEE,
      now,
    );
  }

  // =========================================================================
  // UC-23 · Mentor chốt kết quả buổi hẹn
  // =========================================================================

  /** BR-52, BR-55 · Mentor đánh dấu buổi đã hoàn thành */
  async complete(
    userId: string,
    id: string,
    dto: CompleteSessionDto,
  ): Promise<SessionItemDto> {
    const session = await this.requireParticipant(userId, id);
    const now = new Date();

    if (session.mentorId !== userId) {
      throw new ForbiddenException(
        'Chỉ Mentor của buổi hẹn được đánh dấu buổi đã hoàn thành.',
      );
    }
    if (!canComplete(session.status, session.endAt, true, now)) {
      throw this.explainCannotSettle(session.status, session.endAt, now);
    }

    const updated = await this.prisma.$transaction(async (tx) =>
      this.settleAsCompleted(tx, {
        id,
        mentorId: session.mentorId,
        menteeId: session.menteeId,
        startAt: session.startAt,
        mentorName: session.mentor.fullName,
        privateNote: dto.privateNote ?? null,
        now,
      }),
    );

    return this.toDto(updated, SessionViewRole.MENTOR, now);
  }

  /** BR-54 · Mentor đánh dấu vắng mặt, trong 48 giờ sau giờ kết thúc */
  async markNoShow(
    userId: string,
    id: string,
    dto: NoShowSessionDto,
  ): Promise<SessionItemDto> {
    const session = await this.requireParticipant(userId, id);
    const now = new Date();

    if (session.mentorId !== userId) {
      throw new ForbiddenException(
        'Chỉ Mentor của buổi hẹn được đánh dấu vắng mặt.',
      );
    }
    if (!canMarkNoShow(session.status, session.endAt, true, now)) {
      throw this.explainCannotSettle(session.status, session.endAt, now);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.mentoringSession.updateMany({
        where: { id, mentorId: userId, status: 'CONFIRMED' },
        data: {
          status: 'NO_SHOW',
          noShowReason: dto.reason,
          completedAt: now,
        },
      });

      if (count === 0) {
        throw new ConflictException(
          'Buổi hẹn này vừa đổi trạng thái. Bạn tải lại giúp mình nhé.',
        );
      }

      // BR-54 · KHÔNG tăng số buổi hoàn thành, và buổi này không được đánh giá.
      // Cũng không sinh thông báo: ma trận ở mục 8 của tài liệu nghiệp vụ không
      // có mốc nào cho việc này. Mentee vẫn thấy trạng thái và lý do ở tab Đã qua.
      return tx.mentoringSession.findUniqueOrThrow({
        where: { id },
        include: SESSION_INCLUDE,
      });
    });

    return this.toDto(updated, SessionViewRole.MENTOR, now);
  }

  /**
   * BR-53 · Buổi CONFIRMED quá 48 giờ kể từ giờ kết thúc thì tự thành COMPLETED.
   *
   * Dùng cho công việc định kỳ J-04. Xử lý từng buổi trong giao dịch riêng để
   * một buổi lỗi không làm hỏng cả lượt chạy, và an toàn khi chạy lại vì câu ghi
   * có kèm điều kiện `status = CONFIRMED`.
   */
  async autoCompleteOverdue(): Promise<number> {
    const now = new Date();
    const cutoff = new Date(now.getTime() - SETTLE_WINDOW_HOURS * HOUR);

    const overdue = await this.prisma.mentoringSession.findMany({
      where: { status: 'CONFIRMED', endAt: { lte: cutoff } },
      select: {
        id: true,
        mentorId: true,
        menteeId: true,
        startAt: true,
        mentor: { select: { fullName: true } },
      },
      take: 200,
    });

    let done = 0;

    for (const session of overdue) {
      try {
        await this.prisma.$transaction((tx) =>
          this.settleAsCompleted(tx, {
            id: session.id,
            mentorId: session.mentorId,
            menteeId: session.menteeId,
            startAt: session.startAt,
            mentorName: session.mentor.fullName,
            privateNote: null,
            now,
          }),
        );
        done += 1;
      } catch (error) {
        this.logger.warn(
          `Không tự hoàn thành được buổi ${session.id}: ${String(error)}`,
        );
      }
    }

    return done;
  }

  /**
   * Phần dùng chung của việc chuyển buổi sang COMPLETED, cho cả trường hợp
   * mentor tự bấm (BR-52) và hệ thống tự chuyển (BR-53).
   */
  private async settleAsCompleted(
    tx: Prisma.TransactionClient,
    input: {
      id: string;
      mentorId: string;
      menteeId: string;
      startAt: Date;
      mentorName: string;
      privateNote: string | null;
      now: Date;
    },
  ): Promise<SessionRow> {
    const { count } = await tx.mentoringSession.updateMany({
      where: { id: input.id, status: 'CONFIRMED' },
      data: {
        status: 'COMPLETED',
        completedAt: input.now,
        ...(input.privateNote !== null
          ? { mentorPrivateNote: input.privateNote }
          : {}),
      },
    });

    if (count === 0) {
      throw new ConflictException(
        'Buổi hẹn này vừa đổi trạng thái. Bạn tải lại giúp mình nhé.',
      );
    }

    // BR-55 · Tăng số buổi hoàn thành của cả hai bên. Dùng updateMany vì hồ sơ
    // Mentee không bắt buộc tồn tại — updateMany không báo lỗi khi không có dòng
    // nào khớp, còn update thì ném ngoại lệ.
    await tx.menteeProfile.updateMany({
      where: { userId: input.menteeId },
      data: { completedSessionCount: { increment: 1 } },
    });
    await tx.mentorProfile.updateMany({
      where: { userId: input.mentorId },
      data: { completedSessionCount: { increment: 1 } },
    });

    // N-06 · Cả hai bên được thông báo; riêng Mentee kèm lời nhắc đánh giá
    const when = formatVnDateTime(input.startAt);
    await tx.notification.createMany({
      data: [
        {
          userId: input.menteeId,
          type: 'SESSION_COMPLETED',
          title: 'Buổi mentoring đã hoàn thành',
          body:
            `Buổi với ${input.mentorName} lúc ${when} đã xong. ` +
            `Bạn đánh giá giúp Mentor một chút nhé, chỉ mất một phút.`,
          linkUrl: `/me/sessions/${input.id}`,
          payload: { sessionId: input.id },
        },
        {
          userId: input.mentorId,
          type: 'SESSION_COMPLETED',
          title: 'Buổi mentoring đã hoàn thành',
          body: `Buổi lúc ${when} đã được ghi nhận là hoàn thành.`,
          linkUrl: `/me/sessions/${input.id}`,
          payload: { sessionId: input.id },
        },
      ],
    });

    return tx.mentoringSession.findUniqueOrThrow({
      where: { id: input.id },
      include: SESSION_INCLUDE,
    });
  }

  // =========================================================================
  // Hỗ trợ
  // =========================================================================

  /** Hai bên tham gia buổi hẹn đều gọi được; người ngoài thì không thấy gì */
  private async requireParticipant(userId: string, id: string) {
    const session = await this.prisma.mentoringSession.findUnique({
      where: { id },
      select: {
        id: true,
        mentorId: true,
        menteeId: true,
        status: true,
        startAt: true,
        endAt: true,
        mentor: { select: { fullName: true } },
        mentee: { select: { fullName: true } },
      },
    });

    if (
      !session ||
      (session.mentorId !== userId && session.menteeId !== userId)
    ) {
      throw new NotFoundException('Không tìm thấy buổi hẹn này.');
    }

    return session;
  }

  /**
   * Câu trả lời cho các ngoại lệ E1, E2 của UC-22.
   *
   * Từ bản 1.11 chỉ còn HAI lý do không hủy được, và không lý do nào liên quan
   * tới mốc 24 giờ nữa: hoặc buổi đã chốt xong, hoặc giờ hẹn đã trôi qua. Hủy
   * trong vòng 24 giờ giờ đây là hủy muộn, vẫn đi qua được — xem {@link cancel}.
   */
  private explainCannotCancel(
    status: SessionStatus,
    isMentor: boolean,
  ): BadRequestException | ConflictException {
    if (status !== 'PENDING' && status !== 'CONFIRMED') {
      return new ConflictException(
        'Buổi hẹn này đã kết thúc hoặc đã bị hủy nên không hủy được nữa.',
      );
    }

    // BR-44 · Mentor từ chối yêu cầu chưa xác nhận bằng "Không nhận", không
    // phải bằng "Hủy". Chỉ đường sang đúng hành động thay vì báo suông.
    if (status === 'PENDING' && isMentor) {
      return new BadRequestException(
        'Yêu cầu này bạn chưa xác nhận nên không có gì để hủy. Dùng "Không ' +
          'nhận" kèm lý do để Mentee biết và đi tìm Mentor khác.',
      );
    }

    // Giờ hẹn đã bắt đầu. Chỉ đường sang việc đúng cần làm thay vì báo suông:
    // từ lúc này việc còn lại là chốt kết quả buổi, không phải hủy nó.
    return new BadRequestException(
      'Giờ hẹn đã trôi qua nên không hủy được nữa. Nếu buổi không diễn ra, ' +
        'Mentor đánh dấu vắng mặt trong 48 giờ sau giờ kết thúc (BR-54).',
    );
  }

  /** Câu trả lời khi không chốt được kết quả buổi (BR-52, BR-54) */
  private explainCannotSettle(
    status: SessionStatus,
    endAt: Date,
    now: Date,
  ): BadRequestException | ConflictException {
    if (status === 'COMPLETED') {
      return new ConflictException('Buổi hẹn này đã được ghi nhận hoàn thành.');
    }
    if (status === 'NO_SHOW') {
      return new ConflictException('Buổi hẹn này đã được đánh dấu vắng mặt.');
    }
    if (status !== 'CONFIRMED') {
      return new ConflictException(
        'Chỉ buổi hẹn đã xác nhận mới chốt được kết quả.',
      );
    }
    if (endAt.getTime() > now.getTime()) {
      return new BadRequestException(
        'Buổi hẹn chưa kết thúc. Bạn chốt kết quả sau khi buổi diễn ra nhé.',
      );
    }

    // BR-54 · Quá 48 giờ: J-04 đã tự chuyển sang COMPLETED
    return new ConflictException(
      `Đã quá ${SETTLE_WINDOW_HOURS} giờ kể từ giờ kết thúc nên hệ thống đã tự ` +
        `ghi nhận buổi này là hoàn thành.`,
    );
  }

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

      case SessionTab.TO_REVIEW: {
        // Mentor: buổi đã qua giờ mà chưa chốt kết quả (BR-52, BR-54)
        // Mentee: buổi đã hoàn thành, chưa đánh giá, còn trong 14 ngày (mục 5.2)
        const reviewFrom = new Date(now.getTime() - REVIEW_WINDOW_DAYS * DAY);
        return asMentor
          ? { ...mine, status: 'CONFIRMED', endAt: { lte: now } }
          : {
              ...mine,
              status: 'COMPLETED',
              review: { is: null },
              completedAt: { gte: reviewFrom },
            };
      }

      case SessionTab.PAST: {
        // Với mentee, buổi CONFIRMED đã qua giờ cũng vào đây: mentee không có
        // việc gì để làm với nó nên đừng bắt họ nhìn ở tab "cần xử lý"
        const reviewFrom = new Date(now.getTime() - REVIEW_WINDOW_DAYS * DAY);
        return asMentor
          ? { ...mine, status: { in: [...TERMINAL, 'COMPLETED'] } }
          : {
              ...mine,
              OR: [
                { status: { in: TERMINAL } },
                { status: 'CONFIRMED', endAt: { lte: now } },
                // Đã đánh giá, hoặc đã quá cửa sổ 14 ngày nên không đánh giá nữa
                { status: 'COMPLETED', review: { isNot: null } },
                {
                  status: 'COMPLETED',
                  review: { is: null },
                  completedAt: { lt: reviewFrom },
                },
              ],
            };
      }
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
      isLateCancel: row.isLateCancel,
      autoConfirmed: row.autoConfirmed,

      respondBy:
        row.status === 'PENDING'
          ? respondDeadline(row.createdAt, row.startAt).toISOString()
          : null,

      hasReview: row.review !== null,

      // Đánh giá kèm luôn trong buổi hẹn để giao diện hiện và sửa được ngay,
      // không phải gọi thêm một lượt API. Cả hai bên đều xem được nội dung —
      // đánh giá là thông tin công khai, khác ghi chú riêng của Mentor (BR-63).
      review: row.review
        ? {
            id: row.review.id,
            rating: row.review.rating,
            comment: row.review.comment,
            editableUntil: row.review.editableUntil.toISOString(),
            // Chỉ chủ đánh giá mới sửa được, và chỉ trong 24 giờ (BR-60)
            canEdit: !asMentor && canEditReview(row.review.editableUntil, now),
            isHidden: row.review.isHidden,
            createdAt: row.review.createdAt.toISOString(),
            updatedAt: row.review.updatedAt.toISOString(),
          }
        : null,

      // BR-57 · Mentee đánh giá được buổi đã hoàn thành mà chưa có đánh giá
      canReview: !asMentor && row.status === 'COMPLETED' && row.review === null,

      // Hai trường này luôn khớp nhau vì `canCancel` suy ra từ `cancelKind`.
      // Giao diện dùng `cancelKind` khi cần biết hủy bây giờ nặng hay nhẹ.
      //
      // Truyền `asMentor` vì quyền hủy phụ thuộc vai: Mentor không hủy được
      // yêu cầu còn PENDING, họ dùng "Không nhận" (BR-44). Nhờ tính ở đây mà
      // giao diện tự ẩn nút Hủy, không cần biết quy tắc.
      canCancel: canCancel(row.status, row.startAt, asMentor, now),
      cancelKind: cancelKind(row.status, row.startAt, asMentor, now),
      canRespond: asMentor && row.status === 'PENDING',
      canComplete: canComplete(row.status, row.endAt, asMentor, now),
      canMarkNoShow: canMarkNoShow(row.status, row.endAt, asMentor, now),

      autoCompleteAt:
        row.status === 'CONFIRMED' && row.endAt.getTime() <= now.getTime()
          ? autoCompleteAt(row.endAt).toISOString()
          : null,

      noShowReason: row.noShowReason,

      // BR-63 · Ghi chú riêng chỉ mentor của buổi đó xem được
      mentorPrivateNote: asMentor ? row.mentorPrivateNote : null,

      completedAt: row.completedAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
