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
