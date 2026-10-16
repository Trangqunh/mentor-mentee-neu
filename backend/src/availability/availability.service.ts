import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AcceptedMode } from '../generated/prisma/enums';
import { PrismaService } from '../prisma/prisma.service';
import {
  MINUTES_PER_DAY,
  type AvailabilityDto,
  type CreateAvailabilityExceptionDto,
  type CreateAvailabilityRuleDto,
  type UpdateAvailabilityConfigDto,
} from './dto/availability.dto';
import {
  addDays,
  countSlots,
  SlotService,
  todayInVietnam,
  vnDateAndMinute,
} from './slot.service';

/** Số ngày của bản xem trước ở trang khai lịch (UC-14 bước 5) */
const PREVIEW_DAYS = 14;

/** Khoảng nghỉ dài nhất khai được một lần, tính bằng ngày */
const MAX_EXCEPTION_DAYS = 90;

const formatDate = (value: Date): string => value.toISOString().slice(0, 10);
const toDateOnly = (value: string): Date =>
  new Date(`${value.slice(0, 10)}T00:00:00Z`);

/** 1140 → "19:00", chỉ để ghép câu thông báo lỗi cho dễ đọc */
const formatMinute = (minute: number): string =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(
    minute % 60,
  ).padStart(2, '0')}`;

/**
 * Lịch rảnh của Mentor (M-08, UC-14).
 *
 * Ở đây chỉ có việc lưu và kiểm tra cấu hình. Việc biến khung giờ thành các
 * buổi đặt được nằm ở {@link SlotService}.
 */
@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly slots: SlotService,
  ) {}

  // =========================================================================
  // Đọc
  // =========================================================================

  async get(userId: string): Promise<AvailabilityDto> {
    const profile = await this.prisma.mentorProfile.findUnique({
      where: { userId },
      select: {
        status: true,
        sessionDurationMinutes: true,
        bufferMinutes: true,
        acceptedMode: true,
        defaultMeetingUrl: true,
        defaultLocation: true,
        autoConfirm: true,
      },
    });

    // Chưa khai hồ sơ Mentor thì trả về khung rỗng kèm cờ hasMentorProfile,
    // để giao diện chỉ đường sang trang hồ sơ thay vì báo lỗi.
    if (!profile) {
      return {
        hasMentorProfile: false,
        status: 'DRAFT',
        sessionDurationMinutes: 60,
        bufferMinutes: 0,
        acceptedMode: AcceptedMode.ONLINE,
        defaultMeetingUrl: null,
        defaultLocation: null,
        autoConfirm: false,
        rules: [],
        exceptions: [],
        slotsPerWeek: 0,
        sessionsOutsideRules: 0,
        preview: [],
      };
    }

    const today = todayInVietnam();
    const [rules, exceptions, preview, sessionsOutsideRules] =
      await Promise.all([
        this.prisma.availabilityRule.findMany({
          where: { mentorId: userId },
          orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
          select: {
            id: true,
            weekday: true,
            startMinute: true,
            endMinute: true,
          },
        }),
        this.prisma.availabilityException.findMany({
          where: { mentorId: userId, endDate: { gte: toDateOnly(today) } },
          orderBy: { startDate: 'asc' },
          select: {
            id: true,
            startDate: true,
            endDate: true,
            reason: true,
          },
        }),
        this.slots.getSlots(userId, today, addDays(today, PREVIEW_DAYS - 1)),
        this.countSessionsOutsideRules(userId),
      ]);

    const duration = profile.sessionDurationMinutes;
    const buffer = profile.bufferMinutes;
    const withCount = rules.map((r) => ({
      ...r,
      // Dùng chính hàm mà vòng sinh slot dùng, để con số hiện trên giao diện
      // không bao giờ lệch số buổi thật sự mở ra (BR-26, BR-27)
      slotCount: countSlots(r.endMinute - r.startMinute, duration, buffer),
    }));

    return {
      hasMentorProfile: true,
      status: profile.status,
      sessionDurationMinutes: duration,
      bufferMinutes: buffer,
      acceptedMode: profile.acceptedMode,
      defaultMeetingUrl: profile.defaultMeetingUrl,
      defaultLocation: profile.defaultLocation,
      autoConfirm: profile.autoConfirm,
      rules: withCount,
      exceptions: exceptions.map((e) => ({
        id: e.id,
        startDate: formatDate(e.startDate),
        endDate: formatDate(e.endDate),
        reason: e.reason,
      })),
      slotsPerWeek: withCount.reduce((sum, r) => sum + r.slotCount, 0),
      sessionsOutsideRules,
      preview,
    };
  }

  // =========================================================================
  // Cấu hình nhận lịch
  // =========================================================================

  async updateConfig(
    userId: string,
    dto: UpdateAvailabilityConfigDto,
  ): Promise<AvailabilityDto> {
    const current = await this.requireProfile(userId);

    // Ghép giá trị cũ với giá trị mới trước khi kiểm tra, vì client có thể chỉ
    // gửi lên một phần.
    const mode = dto.acceptedMode ?? current.acceptedMode;
    const meetingUrl =
      dto.defaultMeetingUrl !== undefined
        ? dto.defaultMeetingUrl
        : current.defaultMeetingUrl;
    const location =
      dto.defaultLocation !== undefined
        ? dto.defaultLocation
        : current.defaultLocation;

    // BR-32 · Nhận hình thức nào thì phải có thông tin của hình thức đó
    const acceptsOnline = mode === 'ONLINE' || mode === 'BOTH';
    const acceptsOffline = mode === 'OFFLINE' || mode === 'BOTH';

    if (acceptsOnline && !meetingUrl) {
      throw new BadRequestException(
        'Bạn nhận hình thức Online nên cần nhập link họp mặc định.',
      );
    }
    if (acceptsOffline && !location) {
      throw new BadRequestException(
        'Bạn nhận hình thức Offline nên cần nhập địa điểm gặp mặc định.',
      );
    }
    if (meetingUrl && !/^https?:\/\/\S+$/.test(meetingUrl)) {
      throw new BadRequestException(
        'Link họp phải là một địa chỉ web, bắt đầu bằng http:// hoặc https://',
      );
    }

    await this.prisma.mentorProfile.update({
      where: { userId },
      data: {
        ...(dto.sessionDurationMinutes !== undefined && {
          sessionDurationMinutes: dto.sessionDurationMinutes,
        }),
        // BR-26 · Đổi khoảng nghỉ cũng không sửa và không xóa khung giờ nào,
        // cùng nguyên tắc với việc đổi thời lượng. Khung nào hóa ra không còn
        // đủ chỗ sẽ có slotCount thấp hơn và giao diện tự nói ra.
        ...(dto.bufferMinutes !== undefined && {
          bufferMinutes: dto.bufferMinutes,
        }),
        acceptedMode: mode,
        // Hình thức không nhận nữa thì xóa thông tin kèm theo, tránh để dữ liệu
        // cũ gây nhầm lẫn khi mentor bật lại hình thức đó sau này.
        defaultMeetingUrl: acceptsOnline ? meetingUrl : null,
        defaultLocation: acceptsOffline ? location : null,
        ...(dto.autoConfirm !== undefined && { autoConfirm: dto.autoConfirm }),
      },
    });

    // Đổi thời lượng KHÔNG sửa và KHÔNG xóa khung giờ nào (ngoại lệ E3c của
    // UC-14). Khung nào hóa ra quá ngắn sẽ có slotCount = 0 và giao diện tự
    // cảnh báo. Buổi đã đặt giữ nguyên giờ của nó (BR-32b).
    return this.get(userId);
  }

  // =========================================================================
  // Khung giờ rảnh lặp theo tuần
  // =========================================================================

  async addRule(
    userId: string,
    dto: CreateAvailabilityRuleDto,
  ): Promise<AvailabilityDto> {
    const profile = await this.requireProfile(userId);
    const duration = profile.sessionDurationMinutes;

    if (dto.endMinute <= dto.startMinute) {
      throw new BadRequestException('Giờ kết thúc phải sau giờ bắt đầu.');
    }
    if (dto.endMinute > MINUTES_PER_DAY) {
      throw new BadRequestException(
        'Khung giờ phải nằm trong cùng một ngày. Muốn khai giờ qua nửa đêm thì ' +
          'tách thành hai khung ở hai ngày.',
      );
    }

    // BR-24 · Khung phải đủ dài cho ít nhất một buổi
    if (dto.endMinute - dto.startMinute < duration) {
      throw new BadRequestException(
        `Khung giờ phải dài tối thiểu ${duration} phút, đúng bằng thời lượng ` +
          `một buổi của bạn. Khung vừa nhập chỉ dài ` +
          `${dto.endMinute - dto.startMinute} phút.`,
      );
    }

    // BR-24 · Các khung trong cùng một thứ không được chồng lấn
    const overlapping = await this.prisma.availabilityRule.findFirst({
      where: {
        mentorId: userId,
        weekday: dto.weekday,
        startMinute: { lt: dto.endMinute },
        endMinute: { gt: dto.startMinute },
      },
      select: { startMinute: true, endMinute: true },
    });
    if (overlapping) {
      throw new BadRequestException(
        `Khung giờ này chồng lấn khung ${formatMinute(
          overlapping.startMinute,
        )}–${formatMinute(overlapping.endMinute)} đã khai cùng ngày.`,
      );
    }

    await this.prisma.availabilityRule.create({
      data: {
        mentorId: userId,
        weekday: dto.weekday,
        startMinute: dto.startMinute,
        endMinute: dto.endMinute,
      },
    });

    return this.get(userId);
  }

  /**
   * Xóa một khung giờ. Buổi hẹn đã đặt trong khung đó KHÔNG bị ảnh hưởng
   * (BR-31) — chúng lưu giờ riêng nên vẫn hiện đúng trên lịch của hai bên.
   * Số buổi rơi vào tình trạng này được đếm ở `sessionsOutsideRules`.
   */
  async removeRule(userId: string, id: string): Promise<AvailabilityDto> {
    await this.requireProfile(userId);

    const { count } = await this.prisma.availabilityRule.deleteMany({
      where: { id, mentorId: userId },
    });
    if (count === 0) {
      throw new NotFoundException('Không tìm thấy khung giờ này.');
    }

    return this.get(userId);
  }

  // =========================================================================
  // Ngoại lệ nghỉ
  // =========================================================================

  async addException(
    userId: string,
    dto: CreateAvailabilityExceptionDto,
  ): Promise<AvailabilityDto> {
    await this.requireProfile(userId);

    const startDate = toDateOnly(dto.startDate);
    const endDate = toDateOnly(dto.endDate);

    if (endDate < startDate) {
      throw new BadRequestException(
        'Ngày kết thúc nghỉ phải bằng hoặc sau ngày bắt đầu.',
      );
    }

    const days = (endDate.getTime() - startDate.getTime()) / 86_400_000 + 1;
    if (days > MAX_EXCEPTION_DAYS) {
      throw new BadRequestException(
        `Mỗi lần chỉ khai được khoảng nghỉ tối đa ${MAX_EXCEPTION_DAYS} ngày.`,
      );
    }

    const today = toDateOnly(todayInVietnam());
    if (endDate < today) {
      throw new BadRequestException(
        'Khoảng nghỉ đã ở quá khứ nên không có tác dụng.',
      );
    }

    await this.prisma.availabilityException.create({
      data: {
        mentorId: userId,
        startDate,
        endDate,
        reason: dto.reason ?? null,
      },
    });

    return this.get(userId);
  }

  async removeException(userId: string, id: string): Promise<AvailabilityDto> {
    await this.requireProfile(userId);

    const { count } = await this.prisma.availabilityException.deleteMany({
      where: { id, mentorId: userId },
    });
    if (count === 0) {
      throw new NotFoundException('Không tìm thấy khoảng nghỉ này.');
    }

    return this.get(userId);
  }

  // =========================================================================
  // Hỗ trợ
  // =========================================================================

  private async requireProfile(userId: string) {
    const profile = await this.prisma.mentorProfile.findUnique({
      where: { userId },
      select: {
        sessionDurationMinutes: true,
        acceptedMode: true,
        defaultMeetingUrl: true,
        defaultLocation: true,
      },
    });
    if (!profile) {
      throw new NotFoundException(
        'Bạn cần khai hồ sơ Mentor trước khi mở lịch nhận hẹn.',
      );
    }
    return profile;
  }

  /**
   * Đếm số buổi hẹn sắp tới nằm ngoài khung giờ rảnh hiện tại (ngoại lệ E5 của
   * UC-14). Chỉ để cảnh báo cho mentor biết, không thay đổi buổi nào (BR-31).
   */
  private async countSessionsOutsideRules(userId: string): Promise<number> {
    const now = new Date();

    const [rules, exceptions, sessions] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: { mentorId: userId },
        select: { weekday: true, startMinute: true, endMinute: true },
      }),
      this.prisma.availabilityException.findMany({
        where: { mentorId: userId, endDate: { gte: now } },
        select: { startDate: true, endDate: true },
      }),
      this.prisma.mentoringSession.findMany({
        where: {
          mentorId: userId,
          // Cùng hai trạng thái "đang chiếm giờ" mà slot.service.ts dùng
          status: { in: ['PENDING', 'CONFIRMED'] },
          startAt: { gt: now },
        },
        select: { startAt: true, endAt: true },
      }),
    ]);

    if (sessions.length === 0) return 0;

    const blocked = exceptions.map((e) => ({
      from: formatDate(e.startDate),
      to: formatDate(e.endDate),
    }));

    return sessions.filter((s) => {
      const start = vnDateAndMinute(s.startAt);
      const end = vnDateAndMinute(s.endAt);

      if (blocked.some((b) => start.date >= b.from && start.date <= b.to)) {
        return true;
      }

      // Buổi kết thúc sang ngày khác thì chắc chắn không nằm trong khung nào
      if (end.date !== start.date) return true;

      const weekday = new Date(`${start.date}T00:00:00Z`).getUTCDay();
      return !rules.some(
        (r) =>
          r.weekday === weekday &&
          start.minute >= r.startMinute &&
          end.minute <= r.endMinute,
      );
    }).length;
  }
}
