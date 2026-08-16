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

const HOUR = 3_600_000;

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
