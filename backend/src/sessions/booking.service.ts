import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  addDays,
  MAX_HORIZON_DAYS,
  MIN_NOTICE_HOURS,
  SlotService,
  todayInVietnam,
} from '../availability/slot.service';
import type { Prisma } from '../generated/prisma/client';
import { SessionMode } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import {
  DEFAULT_CALENDAR_DAYS,
  HOLD_MINUTES,
  MAX_PENDING_PER_MENTEE,
  TOPIC_TEXT_MAX,
  type BookedSessionDto,
  type BookingCalendarDto,
  type BookingCalendarQueryDto,
  type CreateBookingDto,
  type CreateSlotHoldDto,
  type SlotHoldDto,
} from './dto/booking.dto';

/** BR-45 · Yêu cầu tự hết hạn sau 72 giờ kể từ lúc gửi */
const RESPOND_WITHIN_HOURS = 72;

/** BR-45 · … hoặc khi còn 2 giờ trước giờ hẹn, điều nào đến trước */
const RESPOND_CUTOFF_HOURS = 2;

/** "2026-08-18T12:00:00Z" → "19:00 thứ ba, 18/08/2026" theo giờ Việt Nam */
function formatVnDateTime(at: Date): string {
  const parts = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(at);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('hour')}:${get('minute')} ${get('weekday')}, ${get(
    'day',
  )}/${get('month')}/${get('year')}`;
}

/**
 * Đặt lịch mentoring (M-09, UC-16) — use case trọng tâm của đề tài.
 *
 * Luồng gồm hai lượt gọi tách nhau, đúng theo wizard 3 bước:
 *
 *   1. Mentee chọn giờ và bấm Tiếp tục  →  {@link createHold}
 *      Slot được giữ riêng 10 phút để mentee yên tâm viết mục tiêu (BR-36).
 *   2. Mentee bấm Gửi yêu cầu           →  {@link create}
 *      Buổi hẹn được ghi vào database, lượt giữ chỗ được tiêu thụ.
 *
 * HAI LỚP BẢO VỆ KHÁC NHAU, KHÔNG THAY THẾ NHAU (BR-36d):
 *
 *   - Giữ chỗ bảo vệ TRẢI NGHIỆM. Mentee dành hai phút viết mục tiêu mà mất chỗ
 *     thì rất khó chịu. Nhưng bản thân nó không bảo đảm tính đúng đắn, vì vẫn có
 *     khe hở ở đúng thời điểm lượt giữ chỗ hết hạn.
 *   - Ràng buộc EXCLUDE của PostgreSQL bảo đảm TÍNH ĐÚNG ĐẮN. Kể cả khi mọi
 *     kiểm tra phía trên thất bại, database vẫn từ chối bản ghi thứ hai với mã
 *     lỗi 23P01. Đây là lớp cuối, không thể bỏ (BR-37).
 *
 * Vì vậy các phép kiểm tra trong service này chỉ nhằm trả về thông báo dễ hiểu,
 * không phải để giữ dữ liệu đúng. Việc giữ dữ liệu đúng do database làm.
 */
@Injectable()
export class BookingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly slots: SlotService,
  ) {}

  // =========================================================================
  // Bước 2 · Lịch trống kèm lượt giữ chỗ của chính mentee
  // =========================================================================

  /**
   * Khác endpoint lịch trống công khai ở một điểm quan trọng: ở đây biết người
   * xem là ai, nên lượt giữ chỗ của chính người đó không làm slot bị gạch mờ
   * (BR-36c). Thiếu điều này thì mentee quay lại bước chọn giờ sẽ thấy chính
   * slot mình đang giữ hiện là đã có người đặt.
   */
  async calendar(
    menteeId: string,
    query: BookingCalendarQueryDto,
  ): Promise<BookingCalendarDto> {
    await this.requireBookableMentor(query.mentorId, menteeId);

    const today = todayInVietnam();
    const from = query.from && query.from > today ? query.from : today;
    const to = query.to ?? addDays(from, DEFAULT_CALENDAR_DAYS - 1);
    const horizon = addDays(today, MAX_HORIZON_DAYS); // BR-29

    const [days, hold, pendingCount] = await Promise.all([
      this.slots.getSlots(
        query.mentorId,
        from,
        to > horizon ? horizon : to,
        menteeId,
      ),
      this.currentHold(menteeId),
      this.countPending(menteeId),
    ]);

    return {
      days,
      hold,
      pendingCount,
      pendingLimit: MAX_PENDING_PER_MENTEE,
    };
  }

  /** Lượt giữ chỗ còn hiệu lực của mentee, dùng để dựng lại đồng hồ đếm ngược */
  async currentHold(menteeId: string): Promise<SlotHoldDto | null> {
    const hold = await this.prisma.slotHold.findUnique({
      where: { menteeId },
      select: {
        mentorId: true,
        startAt: true,
        endAt: true,
        expiresAt: true,
      },
    });

    // Lượt đã quá hạn coi như không còn, kể cả khi J-01 chưa kịp dọn bản ghi.
    // Nhờ vậy hệ thống vẫn đúng khi công việc định kỳ tạm ngừng chạy.
    if (!hold || hold.expiresAt <= new Date()) return null;

    return this.toHoldDto(hold);
  }

  // =========================================================================
  // Bước 2 → 3 · Giữ chỗ 10 phút
  // =========================================================================

  async createHold(
    menteeId: string,
    dto: CreateSlotHoldDto,
  ): Promise<SlotHoldDto> {
    const mentor = await this.requireBookableMentor(dto.mentorId, menteeId);
    const startAt = new Date(dto.startAt);

    await this.requireAvailableSlot(dto.mentorId, startAt, menteeId);

    const endAt = new Date(
      startAt.getTime() + mentor.sessionDurationMinutes * 60_000,
    );
    const expiresAt = new Date(Date.now() + HOLD_MINUTES * 60_000);

    // Ràng buộc `no_overlap_hold` không có điều kiện `expires_at > now()`, vì
    // PostgreSQL không cho dùng hàm không bất biến trong biểu thức ràng buộc.
    // Cách xử lý: dọn các lượt đã hết hạn của mentor này TRONG CÙNG giao dịch
    // trước khi ghi lượt mới. Trình tự này vừa đúng vừa đơn giản.
    const hold = await this.prisma.$transaction(async (tx) => {
      await tx.slotHold.deleteMany({
        where: { mentorId: dto.mentorId, expiresAt: { lte: new Date() } },
      });

      // BR-36b · Mỗi mentee chỉ giữ được một slot tại một thời điểm. Chọn slot
      // mới thì lượt cũ tự được nhả, mentee không phải tự bỏ.
      await tx.slotHold.deleteMany({ where: { menteeId } });

      // Vi phạm EXCLUDE ở đây nghĩa là người khác vừa giữ slot này trước —
      // đúng ngoại lệ E4 của UC-16. PrismaExceptionFilter đổi mã 23P01 thành
      // phản hồi 409 kèm câu "Giờ này vừa có người chọn…".
      return tx.slotHold.create({
        data: { mentorId: dto.mentorId, menteeId, startAt, endAt, expiresAt },
        select: {
          mentorId: true,
          startAt: true,
          endAt: true,
          expiresAt: true,
        },
      });
    });

    return this.toHoldDto(hold);
  }

  /** Mentee lùi về bước chọn giờ hoặc bỏ ngang thì nhả chỗ ngay cho người khác */
  async releaseHold(menteeId: string): Promise<void> {
    await this.prisma.slotHold.deleteMany({ where: { menteeId } });
  }

  // =========================================================================
  // Bước 3 · Gửi yêu cầu đặt lịch
  // =========================================================================

  async create(
    menteeId: string,
    dto: CreateBookingDto,
  ): Promise<BookedSessionDto> {
    const mentor = await this.requireBookableMentor(dto.mentorId, menteeId);

    // BR-41 · Hình thức mentee chọn phải nằm trong các hình thức mentor nhận
    const isOnline = dto.mode === SessionMode.ONLINE;
    const accepted = mentor.acceptedMode;
    const modeAllowed =
      accepted === 'BOTH' ||
      (isOnline ? accepted === 'ONLINE' : accepted === 'OFFLINE');

    if (!modeAllowed) {
      throw new BadRequestException(
        isOnline
          ? 'Mentor này chỉ nhận gặp trực tiếp tại trường.'
          : 'Mentor này chỉ nhận hình thức trực tuyến.',
      );
    }

    const topic = await this.resolveTopic(dto);

    // BR-42 · Giờ kết thúc do backend tính từ thời lượng của mentor. Không nhận
    // giờ kết thúc từ client, nếu không mentee có thể tự đặt buổi dài bao nhiêu
    // cũng được.
    const startAt = new Date(dto.startAt);
    const durationMinutes = mentor.sessionDurationMinutes;
    const endAt = new Date(startAt.getTime() + durationMinutes * 60_000);

    await this.requireAvailableSlot(dto.mentorId, startAt, menteeId);

    // BR-35 · Hạn mức yêu cầu đang chờ. Chặn ở đây thay vì lúc giữ chỗ, đúng
    // theo bước 12 của UC-16, và nêu rõ con số để mentee biết phải làm gì.
    const pendingCount = await this.countPending(menteeId);
    if (pendingCount >= MAX_PENDING_PER_MENTEE) {
      throw new BadRequestException(
        `Bạn đang có ${pendingCount} yêu cầu chờ Mentor xác nhận, tối đa là ` +
          `${MAX_PENDING_PER_MENTEE}. Hãy chờ Mentor phản hồi hoặc tự hủy bớt ` +
          `ở trang Lịch hẹn của tôi.`,
      );
    }

    const autoConfirm = mentor.autoConfirm; // BR-40

    const session = await this.prisma.$transaction(async (tx) => {
      // Dọn lượt hết hạn trước khi kiểm tra, cùng lý do như ở createHold
      await tx.slotHold.deleteMany({
        where: { mentorId: dto.mentorId, expiresAt: { lte: new Date() } },
      });

      // BR-36 · Lượt giữ chỗ phải còn hiệu lực và đúng slot đang gửi.
      // Không còn nghĩa là mentee ngồi quá 10 phút ở bước 3 (ngoại lệ E5).
      const hold = await tx.slotHold.findFirst({
        where: {
          menteeId,
          mentorId: dto.mentorId,
          startAt,
          expiresAt: { gt: new Date() },
        },
        select: { id: true },
      });
      if (!hold) {
        throw new ConflictException(
          'Đã hết thời gian giữ chỗ cho giờ hẹn này. Bạn chọn lại giờ giúp ' +
            'mình nhé, nội dung vừa nhập vẫn được giữ nguyên.',
        );
      }

      // Ràng buộc EXCLUDE `no_overlap_mentor` và `no_overlap_mentee` chặn mọi
      // trường hợp chồng giờ ở đây (BR-37). Đây là lớp bảo đảm cuối cùng, các
      // phép kiểm tra phía trên chỉ để báo lỗi sớm và dễ hiểu.
      const created = await tx.mentoringSession.create({
        data: {
          mentorId: dto.mentorId,
          menteeId,
          topicId: topic.id,
          topicText: topic.text,
          goal: dto.goal,
          supportContent: dto.supportContent,
          menteeMessage: dto.menteeMessage ?? null,
          startAt,
          endAt,
          durationMinutes,
          mode: dto.mode,
          status: autoConfirm ? 'CONFIRMED' : 'PENDING',
          autoConfirmed: autoConfirm,
          confirmedAt: autoConfirm ? new Date() : null,
          // Buổi tự động xác nhận thì gán luôn link họp / địa điểm mặc định của
          // mentor, vì không có bước mentor điền tay như ở UC-17
          meetingUrl: autoConfirm && isOnline ? mentor.defaultMeetingUrl : null,
          location: autoConfirm && !isOnline ? mentor.defaultLocation : null,
        },
        select: {
          id: true,
          status: true,
          autoConfirmed: true,
          topicText: true,
          startAt: true,
          endAt: true,
          durationMinutes: true,
          mode: true,
          meetingUrl: true,
          location: true,
          createdAt: true,
        },
      });

      // Lượt giữ chỗ đã dùng xong thì bỏ, nếu không nó chặn chính buổi vừa tạo
      // khỏi việc hiện đúng trạng thái trong 10 phút tiếp theo
      await tx.slotHold.delete({ where: { id: hold.id } });

      await this.notifyBooked(tx, {
        mentorId: dto.mentorId,
        menteeId,
        menteeName: mentor.menteeName,
        mentorName: mentor.mentorName,
        sessionId: created.id,
        topicText: created.topicText,
        startAt: created.startAt,
        autoConfirm,
      });

      return created;
    });

    return {
      id: session.id,
      status: session.status,
      autoConfirmed: session.autoConfirmed,
      mentorId: dto.mentorId,
      mentorName: mentor.mentorName,
      topicText: session.topicText,
      startAt: session.startAt.toISOString(),
      endAt: session.endAt.toISOString(),
      durationMinutes: session.durationMinutes,
      mode: session.mode,
      meetingUrl: session.meetingUrl,
      location: session.location,
      respondBy: autoConfirm
        ? null
        : this.respondDeadline(
            session.createdAt,
            session.startAt,
          ).toISOString(),
    };
  }

  // =========================================================================
  // Hỗ trợ
  // =========================================================================

  /**
   * Mentor phải đang thật sự nhận lịch (BR-20, BR-33, BR-34).
   *
   * Trả về kèm tên của cả hai bên để phần soạn thông báo không phải truy vấn
   * thêm một lượt nữa.
   */
  private async requireBookableMentor(mentorId: string, menteeId: string) {
    // BR-34 · Không đặt lịch với chính mình. Kiểm tra trước mọi truy vấn khác
    // để câu trả lời không phụ thuộc trạng thái hồ sơ.
    if (mentorId === menteeId) {
      throw new ForbiddenException(
        'Bạn không thể đặt lịch mentoring với chính mình.',
      );
    }

    const [profile, mentee] = await Promise.all([
      this.prisma.mentorProfile.findFirst({
        where: {
          userId: mentorId,
          status: 'ACTIVE',
          user: { status: 'ACTIVE', emailVerifiedAt: { not: null } },
        },
        select: {
          sessionDurationMinutes: true,
          acceptedMode: true,
          defaultMeetingUrl: true,
          defaultLocation: true,
          autoConfirm: true,
          user: { select: { fullName: true } },
        },
      }),
      this.prisma.user.findUnique({
        where: { id: menteeId },
        select: { fullName: true },
      }),
    ]);

    // Không phân biệt "không tồn tại" với "chưa duyệt / đang tạm ngưng", để
    // không tiết lộ sự tồn tại của hồ sơ chưa công khai. Cũng là câu trả lời
    // cho ngoại lệ E8 của UC-16 khi mentor bị tạm ngưng giữa lúc đang đặt.
    if (!profile) {
      throw new NotFoundException(
        'Mentor này hiện không nhận lịch hẹn. Bạn thử tìm Mentor khác nhé.',
      );
    }

    return {
      ...profile,
      mentorName: profile.user.fullName,
      menteeName: mentee?.fullName ?? 'Một Mentee',
    };
  }

  /**
   * Mốc giờ client gửi lên phải đúng là đầu một slot đang trống.
   *
   * Phép kiểm tra này phủ một lượt các quy tắc về lịch: đúng ô của khung giờ
   * (BR-27), không phải ngày nghỉ (BR-30), cách hiện tại đủ 12 giờ (BR-28),
   * trong tầm 4 tuần (BR-29), và chưa có ai đặt (BR-37). Không có nó thì gọi
   * thẳng API là đặt được một giờ nằm ngoài lịch của mentor.
   */
  private async requireAvailableSlot(
    mentorId: string,
    startAt: Date,
    menteeId: string,
  ): Promise<void> {
    if (Number.isNaN(startAt.getTime())) {
      throw new BadRequestException('Giờ bắt đầu không hợp lệ.');
    }

    const slot = await this.slots.findSlot(mentorId, startAt, menteeId);

    if (!slot) {
      throw new BadRequestException(
        'Giờ này không nằm trong lịch nhận hẹn của Mentor. Bạn chọn lại từ ' +
          'danh sách giờ trống nhé.',
      );
    }

    if (slot.available) return;

    if (slot.reason === 'TOO_SOON') {
      throw new BadRequestException(
        `Buổi hẹn phải cách hiện tại tối thiểu ${MIN_NOTICE_HOURS} giờ để ` +
          `Mentor có thời gian chuẩn bị.`,
      );
    }

    // Slot đã có người đặt hoặc đang được người khác giữ chỗ (ngoại lệ E4)
    throw new ConflictException(
      'Giờ này vừa có người chọn, bạn chọn giúp giờ khác nhé.',
    );
  }

  /** BR-38 · Chủ đề lấy từ danh sách của mentor, hoặc mentee tự nhập */
  private async resolveTopic(
    dto: CreateBookingDto,
  ): Promise<{ id: string | null; text: string }> {
    if (dto.topicId) {
      const topic = await this.prisma.mentorTopic.findFirst({
        where: { id: dto.topicId, mentorId: dto.mentorId, isActive: true },
        select: { id: true, title: true },
      });
      if (!topic) {
        throw new BadRequestException(
          'Chủ đề này không còn trong danh sách của Mentor. Bạn chọn lại nhé.',
        );
      }
      // Sao tiêu đề sang `topic_text` để buổi hẹn giữ được nội dung đã chọn kể
      // cả khi mentor sửa hoặc bỏ chủ đề đó sau này
      return { id: topic.id, text: topic.title };
    }

    if (!dto.topicText) {
      throw new BadRequestException(
        'Vui lòng chọn một chủ đề, hoặc chọn "Chủ đề khác" rồi tự nhập tên chủ đề.',
      );
    }

    return { id: null, text: dto.topicText.slice(0, TOPIC_TEXT_MAX) };
  }

  /** BR-35 · Số buổi của mentee đang chờ mentor xác nhận */
  private countPending(menteeId: string): Promise<number> {
    return this.prisma.mentoringSession.count({
      where: { menteeId, status: 'PENDING' },
    });
  }

  /** BR-45 · Hết hạn khi đủ 72 giờ, hoặc còn 2 giờ trước giờ hẹn — cái nào trước */
  private respondDeadline(createdAt: Date, startAt: Date): Date {
    const byAge = createdAt.getTime() + RESPOND_WITHIN_HOURS * 3_600_000;
    const byStart = startAt.getTime() - RESPOND_CUTOFF_HOURS * 3_600_000;
    return new Date(Math.min(byAge, byStart));
  }

  /**
   * Thông báo in-app theo ma trận ở mục 8 của tài liệu nghiệp vụ.
   *
   * Ghi trong cùng giao dịch với buổi hẹn: buổi hẹn không lưu được thì cũng
   * không có thông báo sai lệch nằm lại. Chuông và trang danh sách thông báo
   * thuộc M-16, ở đây chỉ ghi dữ liệu.
   */
  private async notifyBooked(
    tx: Prisma.TransactionClient,
    input: {
      mentorId: string;
      menteeId: string;
      menteeName: string;
      mentorName: string;
      sessionId: string;
      topicText: string;
      startAt: Date;
      autoConfirm: boolean;
    },
  ): Promise<void> {
    const when = formatVnDateTime(input.startAt);
    const link = `/me/sessions/${input.sessionId}`;

    // N-01 · Mentor luôn được thông báo, kể cả khi buổi đã tự động xác nhận —
    // buổi đó vẫn chiếm giờ của mentor nên mentor cần biết
    const rows: Prisma.NotificationCreateManyInput[] = [
      {
        userId: input.mentorId,
        type: 'NEW_REQUEST',
        title: input.autoConfirm
          ? 'Có buổi mentoring mới được đặt'
          : 'Có yêu cầu mentoring mới',
        body:
          `${input.menteeName} muốn trao đổi về "${input.topicText}" lúc ${when}.` +
          (input.autoConfirm
            ? ' Buổi hẹn đã được xác nhận tự động.'
            : ' Hãy phản hồi trong 72 giờ.'),
        linkUrl: link,
        payload: { sessionId: input.sessionId, topicText: input.topicText },
      },
    ];

    // N-02 · Chỉ sinh khi buổi đã CONFIRMED. Buổi còn PENDING thì mentee vừa
    // gửi xong và đang xem trang kết quả, thông báo lúc này là dư.
    if (input.autoConfirm) {
      rows.push({
        userId: input.menteeId,
        type: 'REQUEST_CONFIRMED',
        title: 'Buổi mentoring đã được xác nhận',
        body: `Buổi với ${input.mentorName} lúc ${when} đã được xác nhận.`,
        linkUrl: link,
        payload: { sessionId: input.sessionId },
      });
    }

    await tx.notification.createMany({ data: rows });
  }

  private toHoldDto(hold: {
    mentorId: string;
    startAt: Date;
    endAt: Date;
    expiresAt: Date;
  }): SlotHoldDto {
    return {
      mentorId: hold.mentorId,
      startAt: hold.startAt.toISOString(),
      endAt: hold.endAt.toISOString(),
      expiresAt: hold.expiresAt.toISOString(),
      secondsLeft: Math.max(
        0,
        Math.round((hold.expiresAt.getTime() - Date.now()) / 1000),
      ),
    };
  }
}
