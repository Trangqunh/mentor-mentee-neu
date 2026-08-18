import type { SessionStatus } from '../generated/prisma/enums';

/**
 * Các quy tắc về vòng đời buổi hẹn, tách riêng vì cả luồng đặt lịch (M-09) và
 * luồng Mentor phản hồi (M-10) đều cần. Để mỗi bên tự định nghĩa thì sớm muộn
 * hai bên lệch nhau, mà lệch ở đây nghĩa là mốc hết hạn hiện trên giao diện
 * khác mốc backend dùng để xét.
 */

/** BR-45 · Yêu cầu tự hết hạn sau 72 giờ kể từ lúc gửi */
export const RESPOND_WITHIN_HOURS = 72;

/** BR-45 · … hoặc khi còn 2 giờ trước giờ hẹn, điều nào đến trước */
export const RESPOND_CUTOFF_HOURS = 2;

/** BR-48 · Chỉ hủy được khi còn tối thiểu 24 giờ trước giờ hẹn */
export const CANCEL_NOTICE_HOURS = 24;

/**
 * BR-53, BR-54 · Cửa sổ 48 giờ sau giờ kết thúc.
 *
 * Một con số dùng cho hai việc ngược nhau: trong 48 giờ đó mentor được đánh dấu
 * hoàn thành hoặc vắng mặt; hết 48 giờ mà chưa ai bấm thì hệ thống tự cho là
 * hoàn thành. Cùng một mốc nên khai một lần.
 */
export const SETTLE_WINDOW_HOURS = 48;

/** BR-51 · Đếm số lần hủy trong 30 ngày gần nhất */
export const CANCEL_WINDOW_DAYS = 30;

/** BR-51 · Đạt mức này thì sinh cảnh báo trong khu vực quản trị */
export const CANCEL_WARNING_THRESHOLD = 3;

/** Mục 5.2 · Buổi đã hoàn thành nằm ở tab "Chờ đánh giá" trong 14 ngày */
export const REVIEW_WINDOW_DAYS = 14;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/**
 * BR-45 · Mốc yêu cầu tự hết hạn.
 *
 * Lấy mốc nào đến trước. Điều kiện thứ hai quan trọng hơn nó trông: một yêu cầu
 * gửi hôm nay cho buổi hẹn tối mai thì 72 giờ chưa hết, nhưng để mentor xác nhận
 * lúc chỉ còn một tiếng thì mentee không kịp chuẩn bị gì.
 */
export function respondDeadline(createdAt: Date, startAt: Date): Date {
  return new Date(
    Math.min(
      createdAt.getTime() + RESPOND_WITHIN_HOURS * HOUR,
      startAt.getTime() - RESPOND_CUTOFF_HOURS * HOUR,
    ),
  );
}

/** Yêu cầu còn trong thời gian mentor được phản hồi hay không */
export function isWithinRespondWindow(
  createdAt: Date,
  startAt: Date,
  now = new Date(),
): boolean {
  return respondDeadline(createdAt, startAt).getTime() > now.getTime();
}

/**
 * BR-48 · Còn hủy được không.
 *
 * Tính ở backend rồi trả xuống, thay vì để mỗi giao diện tự tính. Hai bên cùng
 * nhìn một buổi hẹn phải thấy cùng một câu trả lời.
 */
export function canCancel(
  status: SessionStatus,
  startAt: Date,
  now = new Date(),
): boolean {
  const cancellable: SessionStatus[] = [
    'PENDING',
    'CONFIRMED',
    'RESCHEDULE_PROPOSED',
  ];
  if (!cancellable.includes(status)) return false;
  return startAt.getTime() - now.getTime() >= CANCEL_NOTICE_HOURS * HOUR;
}

/**
 * BR-52 · Mentor đánh dấu buổi đã hoàn thành.
 *
 * Chỉ sau giờ kết thúc. Không đặt giới hạn trên: nếu quá 48 giờ thì công việc
 * định kỳ J-04 đã tự chuyển sang COMPLETED, nên trên thực tế cửa sổ này tự đóng.
 */
export function canComplete(
  status: SessionStatus,
  endAt: Date,
  isMentor: boolean,
  now = new Date(),
): boolean {
  return isMentor && status === 'CONFIRMED' && endAt.getTime() <= now.getTime();
}

/**
 * BR-54 · Mentor đánh dấu vắng mặt.
 *
 * Chỉ trong 48 giờ sau giờ kết thúc. Quá hạn thì buổi đã thành COMPLETED và
 * không quay lại được — có chủ đích: đánh dấu vắng mặt là việc ảnh hưởng tới
 * mentee nên không để mở vô thời hạn.
 */
export function canMarkNoShow(
  status: SessionStatus,
  endAt: Date,
  isMentor: boolean,
  now = new Date(),
): boolean {
  if (!isMentor || status !== 'CONFIRMED') return false;
  const end = endAt.getTime();
  return (
    end <= now.getTime() && now.getTime() < end + SETTLE_WINDOW_HOURS * HOUR
  );
}

/** Mốc hệ thống tự cho buổi là hoàn thành nếu không ai chốt (BR-53) */
export function autoCompleteAt(endAt: Date): Date {
  return new Date(endAt.getTime() + SETTLE_WINDOW_HOURS * HOUR);
}

/** Mốc buổi đã hoàn thành rời khỏi tab "Chờ đánh giá" (mục 5.2) */
export function reviewWindowEndsAt(completedAt: Date): Date {
  return new Date(completedAt.getTime() + REVIEW_WINDOW_DAYS * DAY);
}

/** "19:00 thứ ba, 18/08/2026" theo giờ Việt Nam, dùng trong nội dung thông báo */
export function formatVnDateTime(at: Date): string {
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
  return `${get('hour')}:${get('minute')} ${get('weekday')}, ${get('day')}/${get(
    'month',
  )}/${get('year')}`;
}
