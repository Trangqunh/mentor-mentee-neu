import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Chia khung giờ rảnh của Mentor thành các slot đặt được.
 *
 * Ý tưởng gọn trong một câu: mỗi khung giờ rảnh được chia thành các ô liên tiếp
 * bằng nhau, mỗi ô là một buổi mentoring. Ô nào đã có người đặt thì không cho
 * đặt nữa.
 *
 * Xem mục 6 của docs/02-dac-ta-nghiep-vu.md để biết giả mã và ví dụ minh họa.
 *
 * VÌ SAO KHÔNG SINH SẴN SLOT VÀO DATABASE (QĐ-04): không cần bảng slot riêng,
 * không cần công việc định kỳ sinh slot cho tương lai, và Mentor sửa lịch rảnh
 * thì kết quả cập nhật ngay mà không phải đồng bộ lại gì cả.
 */

/** Giờ Việt Nam là UTC+7, không có giờ mùa hè nên chênh lệch cố định */
const VN_OFFSET_MINUTES = 420;

/** BR-28 · Chỉ đặt được buổi cách hiện tại tối thiểu 12 giờ */
export const MIN_NOTICE_HOURS = 12;

/** BR-29 · Chỉ hiện lịch trống trong 4 tuần kể từ hôm nay */
export const MAX_HORIZON_DAYS = 28;

/**
 * BR-26, BR-27 · Số buổi sinh ra từ một khung giờ.
 *
 * Khai một lần ở đây rồi dùng cho cả vòng sinh slot thật và phép đếm
 * `slotCount` trả về giao diện. Để hai chỗ tự tính thì sớm muộn chúng lệch
 * nhau, mà lệch ở đây nghĩa là con số Mentor thấy khác số buổi thật sự mở ra.
 *
 * Công thức cộng `buffer` vào tử số vì buổi cuối KHÔNG cần khoảng nghỉ theo
 * sau — xem phần giải thích ở vòng lặp trong {@link SlotService.getSlots}.
 */
export function countSlots(
  lengthMinutes: number,
  durationMinutes: number,
  bufferMinutes: number,
): number {
  if (durationMinutes <= 0 || lengthMinutes < durationMinutes) return 0;
  return Math.floor(
    (lengthMinutes + bufferMinutes) / (durationMinutes + bufferMinutes),
  );
}

export interface Slot {
  /** Mốc bắt đầu, dạng ISO theo UTC */
  startAt: string;
  endAt: string;
  /** Đặt được hay không. Không đặt được vẫn trả về để hiện dạng gạch mờ */
  available: boolean;
  /** Vì sao không đặt được — chỉ dùng để giải thích trên giao diện */
  reason?: 'BOOKED' | 'TOO_SOON';
}

export interface SlotDay {
  /** Ngày theo giờ Việt Nam, dạng YYYY-MM-DD */
  date: string;
  /** 0 = Chủ nhật … 6 = Thứ bảy */
  weekday: number;
  slots: Slot[];
  availableCount: number;
}

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD */
export function todayInVietnam(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date());
}

/** Thứ trong tuần của một ngày lịch: 0 = Chủ nhật … 6 = Thứ bảy */
export function weekdayOf(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Cộng thêm số ngày vào một ngày lịch */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return next.toISOString().slice(0, 10);
}

/** Nửa đêm của một ngày theo giờ Việt Nam, đổi sang mốc UTC */
function vnMidnightUtcMs(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d) - VN_OFFSET_MINUTES * 60_000;
}

/**
 * Tách một mốc thời gian thành ngày lịch và số phút từ nửa đêm, THEO GIỜ VIỆT
 * NAM. Dùng để đối chiếu một buổi hẹn với các khung giờ rảnh.
 */
export function vnDateAndMinute(at: Date): { date: string; minute: number } {
  const shifted = new Date(at.getTime() + VN_OFFSET_MINUTES * 60_000);
  return {
    date: shifted.toISOString().slice(0, 10),
    minute: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

@Injectable()
export class SlotService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * @param viewerId Người đang xem. Lượt giữ chỗ của chính người này KHÔNG làm
   *   slot thành không khả dụng (BR-36c) — nếu không, mentee quay lại bước chọn
   *   giờ sẽ thấy chính slot mình đang giữ bị gạch mờ.
   */
  async getSlots(
    mentorId: string,
    fromDate: string,
    toDate: string,
    viewerId?: string,
  ): Promise<SlotDay[]> {
    const today = todayInVietnam();

    // Giới hạn phạm vi: không lấy ngày đã qua, không vượt quá 4 tuần (BR-29)
    const start = fromDate < today ? today : fromDate;
    const maxDate = addDays(today, MAX_HORIZON_DAYS);
    const end = toDate > maxDate ? maxDate : toDate;
    if (start > end) return [];

    const profile = await this.prisma.mentorProfile.findUnique({
      where: { userId: mentorId },
      select: { sessionDurationMinutes: true, bufferMinutes: true },
    });
    if (!profile) return [];

    const duration = profile.sessionDurationMinutes;
    const buffer = profile.bufferMinutes;
    const rangeStart = new Date(vnMidnightUtcMs(start));
    const rangeEnd = new Date(vnMidnightUtcMs(addDays(end, 1)));

    const [rules, exceptions, sessions, holds] = await Promise.all([
      this.prisma.availabilityRule.findMany({
        where: { mentorId },
        select: { weekday: true, startMinute: true, endMinute: true },
      }),
      this.prisma.availabilityException.findMany({
        where: { mentorId, endDate: { gte: rangeStart } },
        select: { startDate: true, endDate: true },
      }),
      // Buổi đã chiếm giờ. Buổi đã hủy, đã từ chối, đã hết hạn không tính.
      // Hai trạng thái này khớp đúng mệnh đề WHERE của hai ràng buộc EXCLUDE
      // `no_overlap_mentor` và `no_overlap_mentee` — lệch nhau thì tầng ứng
      // dụng mở ra một slot mà database sẽ từ chối khi ghi.
      this.prisma.mentoringSession.findMany({
        where: {
          mentorId,
          status: { in: ['PENDING', 'CONFIRMED'] },
          endAt: { gt: rangeStart },
          startAt: { lt: rangeEnd },
        },
        select: { startAt: true, endAt: true },
      }),
      // BR-36 · Lượt giữ chỗ còn hiệu lực cũng chiếm giờ
      this.prisma.slotHold.findMany({
        where: {
          mentorId,
          expiresAt: { gt: new Date() },
          endAt: { gt: rangeStart },
          startAt: { lt: rangeEnd },
          ...(viewerId && { menteeId: { not: viewerId } }),
        },
        select: { startAt: true, endAt: true },
      }),
    ]);

    if (rules.length === 0) return [];

    // Gộp buổi đã đặt và lượt giữ chỗ thành một danh sách khoảng đã bận
    const busy = [...sessions, ...holds].map((b) => ({
      from: b.startAt.getTime(),
      to: b.endAt.getTime(),
    }));

    // Ngày nghỉ, quy về dạng YYYY-MM-DD để so sánh chuỗi
    const blockedDays = new Set<string>();
    for (const ex of exceptions) {
      let day = ex.startDate.toISOString().slice(0, 10);
      const last = ex.endDate.toISOString().slice(0, 10);
      // Chặn vòng lặp vô hạn nếu dữ liệu bất thường
      for (let i = 0; day <= last && i <= 400; i += 1) {
        blockedDays.add(day);
        day = addDays(day, 1);
      }
    }

    const earliestStartMs = Date.now() + MIN_NOTICE_HOURS * 3_600_000;
    const result: SlotDay[] = [];

    for (let date = start; date <= end; date = addDays(date, 1)) {
      if (blockedDays.has(date)) continue; // BR-30

      const weekday = weekdayOf(date);
      const dayRules = rules.filter((r) => r.weekday === weekday);
      if (dayRules.length === 0) continue;

      const midnight = vnMidnightUtcMs(date);
      const slots: Slot[] = [];

      for (const rule of dayRules) {
        const rangeFrom = midnight + rule.startMinute * 60_000;
        const rangeTo = midnight + rule.endMinute * 60_000;

        // BR-27 · Chia khung thành các ô không chồng lấn, mỗi ô một buổi.
        // Phần dư cuối khung không đủ một ô thì bỏ.
        //
        // BR-26 · Bước nhảy là thời lượng CỘNG khoảng nghỉ, nhưng điều kiện
        // dừng chỉ xét `t + duration <= rangeTo`. Hai thứ đó phải khác nhau:
        // nếu điều kiện dừng cũng cộng khoảng nghỉ thì buổi cuối sẽ bị loại oan
        // khi khung không còn chỗ cho phần nghỉ sau nó — mà phần nghỉ sau buổi
        // cuối thì chẳng để làm gì, vì không có buổi nào theo sau nữa.
        //
        // Ví dụ khung 19:00–22:00, buổi 60 phút, nghỉ 15 phút:
        //   t = 19:00 → buổi 19:00–20:00   (19:00 + 60 ≤ 22:00 ✓)
        //   t = 20:15 → buổi 20:15–21:15   (20:15 + 60 ≤ 22:00 ✓)
        //   t = 21:30 → dừng               (21:30 + 60 > 22:00 ✗)
        // Kết quả 2 buổi, còn 45 phút cuối không đủ cho buổi thứ ba.
        for (
          let t = rangeFrom;
          t + duration * 60_000 <= rangeTo;
          t += (duration + buffer) * 60_000
        ) {
          const slotEnd = t + duration * 60_000;

          const tooSoon = t < earliestStartMs;
          const booked = busy.some((b) => t < b.to && slotEnd > b.from);

          slots.push({
            startAt: new Date(t).toISOString(),
            endAt: new Date(slotEnd).toISOString(),
            available: !tooSoon && !booked,
            ...(booked
              ? { reason: 'BOOKED' as const }
              : tooSoon
                ? { reason: 'TOO_SOON' as const }
                : {}),
          });
        }
      }

      if (slots.length === 0) continue;

      slots.sort((a, b) => a.startAt.localeCompare(b.startAt));
      result.push({
        date,
        weekday,
        slots,
        availableCount: slots.filter((s) => s.available).length,
      });
    }

    return result;
  }

  /**
   * Tìm slot bắt đầu đúng vào một mốc giờ.
   *
   * Dùng khi mentee giữ chỗ hoặc gửi yêu cầu đặt lịch (M-09): không tin mốc giờ
   * client gửi lên, mà tính lại từ lịch rảnh của mentor. Nhờ vậy không ai gửi
   * thẳng lên API một mốc giờ nằm ngoài lịch, lệch ô, hoặc rơi vào ngày nghỉ.
   *
   * Trả về `null` khi mốc giờ không phải đầu một slot nào. Trả về slot kèm cờ
   * `available` và `reason` khi có, để bên gọi báo lỗi đúng nguyên nhân thay vì
   * một câu chung chung.
   */
  async findSlot(
    mentorId: string,
    startAt: Date,
    viewerId?: string,
  ): Promise<Slot | null> {
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
    }).format(startAt);

    const days = await this.getSlots(mentorId, date, date, viewerId);
    const target = startAt.toISOString();

    for (const day of days) {
      const found = day.slots.find((s) => s.startAt === target);
      if (found) return found;
    }
    return null;
  }
}
