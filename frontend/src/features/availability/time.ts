/**
 * Tiện ích giờ và ngày cho lịch rảnh (M-08) và đặt lịch (M-09).
 *
 * Toàn bộ hệ thống hiển thị theo GIỜ VIỆT NAM. Backend lưu khung giờ dạng số
 * phút từ nửa đêm, còn slot trả về dạng mốc ISO theo UTC — hai kiểu dữ liệu này
 * đều được đổi về chuỗi dễ đọc ở đây để không lặp lại logic ở nhiều màn hình.
 */

const VN_TIME_ZONE = 'Asia/Ho_Chi_Minh';

/** Chỉ số khớp với `weekday` của backend: 0 = Chủ nhật … 6 = Thứ bảy */
export const WEEKDAY_LABELS = [
  'Chủ nhật',
  'Thứ hai',
  'Thứ ba',
  'Thứ tư',
  'Thứ năm',
  'Thứ sáu',
  'Thứ bảy',
] as const;

export const WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

/** Thứ tự hiển thị: bắt đầu từ Thứ hai, Chủ nhật xuống cuối cho quen mắt */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** 1140 → "19:00" */
export function minuteToTime(minute: number): string {
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** "19:00" → 1140. Chuỗi sai định dạng trả về null */
export function timeToMinute(value: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 24 || m > 59 || h * 60 + m > 1440) return null;
  return h * 60 + m;
}

/** Mốc ISO → "19:00" theo giờ Việt Nam */
export function slotTime(iso: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: VN_TIME_ZONE,
  }).format(new Date(iso));
}

/** "2026-08-13" → "Thứ năm, 13/08" */
export function dayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${WEEKDAY_LABELS[weekday]}, ${String(d).padStart(2, '0')}/${String(
    m,
  ).padStart(2, '0')}`;
}

/** "2026-08-13" → "13/08/2026" */
export function shortDate(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

/** Hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD */
export function todayInVietnam(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: VN_TIME_ZONE }).format(
    new Date(),
  );
}

/** Cộng ngày vào một chuỗi YYYY-MM-DD */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** "90 phút" → "1 giờ 30 phút", dùng để mô tả độ dài khung giờ */
export function describeLength(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} phút`;
  if (m === 0) return `${h} giờ`;
  return `${h} giờ ${m} phút`;
}

// ---------------------------------------------------------------------------
// Cách một khung giờ được chia thành các buổi (BR-27)
// ---------------------------------------------------------------------------

/**
 * BR-25 · Các mức thời lượng buổi hợp lệ: bội số của 15 phút, từ 30 đến 120.
 *
 * Lấy đúng quy tắc backend kiểm (`ALLOWED_DURATIONS` trong
 * `availability/dto/availability.dto.ts`), nên giao diện không bao giờ mở ra
 * một lựa chọn mà server sẽ từ chối.
 */
export const DURATION_MIN = 30;
export const DURATION_MAX = 120;
export const DURATION_STEP = 15;

export const DURATION_OPTIONS: number[] = Array.from(
  { length: (DURATION_MAX - DURATION_MIN) / DURATION_STEP + 1 },
  (_, i) => DURATION_MIN + i * DURATION_STEP,
);

/**
 * BR-26 · Thời gian nghỉ giữa hai buổi: bội số của 5 phút, 0–30.
 *
 * Mặc định 0 nghĩa là các buổi kề sát nhau. Lấy đúng quy tắc backend kiểm
 * (`ALLOWED_BUFFERS`), nên giao diện không mở ra lựa chọn server sẽ từ chối.
 */
export const BUFFER_MIN = 0;
export const BUFFER_MAX = 30;
export const BUFFER_STEP = 5;

export const BUFFER_OPTIONS: number[] = Array.from(
  { length: (BUFFER_MAX - BUFFER_MIN) / BUFFER_STEP + 1 },
  (_, i) => BUFFER_MIN + i * BUFFER_STEP,
);

/**
 * BR-27 · Giờ bắt đầu của từng buổi sinh ra từ một khung giờ.
 *
 * Khung được cắt thành các ô không chồng lấn, mỗi ô dài đúng bằng thời lượng
 * buổi, cách nhau đúng bằng khoảng nghỉ Mentor đã chọn (BR-26). Phần dư cuối
 * khung không đủ một ô thì bỏ — xem {@link leftoverMinutes}.
 *
 * Đây là bản sao của vòng lặp trong `SlotService.getSlots` ở backend, dùng để
 * hiện xem trước NGAY lúc Mentor đang nhập, trước khi gửi lên server. Backend
 * vẫn là bên quyết định; phần này chỉ để Mentor không phải tự nhẩm trong đầu.
 */
export function slotStartMinutes(
  startMinute: number,
  endMinute: number,
  durationMinutes: number,
  bufferMinutes = 0,
): number[] {
  if (durationMinutes <= 0) return [];

  const starts: number[] = [];
  // Bước nhảy cộng khoảng nghỉ, nhưng điều kiện dừng thì không — buổi cuối
  // không cần khoảng nghỉ theo sau vì không có buổi nào tiếp theo (BR-26)
  for (
    let t = startMinute;
    t + durationMinutes <= endMinute;
    t += durationMinutes + bufferMinutes
  ) {
    starts.push(t);
  }
  return starts;
}

/** BR-26, BR-27 · Số buổi sinh ra từ một khung giờ */
export function slotsInWindow(
  startMinute: number,
  endMinute: number,
  durationMinutes: number,
  bufferMinutes = 0,
): number {
  return slotStartMinutes(
    startMinute,
    endMinute,
    durationMinutes,
    bufferMinutes,
  ).length;
}

/**
 * BR-27 · Số phút cuối khung bị bỏ vì không đủ cho một buổi nữa.
 *
 * Đây là chỗ hay gây bất ngờ nhất: khung 19:00–21:30 với buổi 60 phút sinh ra
 * hai buổi và 30 phút cuối lặng lẽ biến mất. Tách thành hàm riêng để giao diện
 * nói thẳng con số đó ra thay vì để Mentor tự phát hiện.
 */
export function leftoverMinutes(
  startMinute: number,
  endMinute: number,
  durationMinutes: number,
  bufferMinutes = 0,
): number {
  const starts = slotStartMinutes(
    startMinute,
    endMinute,
    durationMinutes,
    bufferMinutes,
  );
  if (starts.length === 0) return Math.max(0, endMinute - startMinute);

  // Tính từ giờ kết thúc của buổi cuối, không dùng phép chia lấy dư — có khoảng
  // nghỉ thì công thức chia dư không còn đúng
  const lastEnd = starts[starts.length - 1] + durationMinutes;
  return Math.max(0, endMinute - lastEnd);
}
