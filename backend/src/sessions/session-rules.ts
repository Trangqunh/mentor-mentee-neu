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

/**
 * BR-48 · Mốc phân biệt hủy sớm và hủy muộn: 24 giờ trước giờ hẹn.
 *
 * Trước bản 1.11 đây là mốc CHẶN hủy. Nay nó chỉ còn là mốc PHÂN LOẠI — xem
 * {@link cancelKind} để biết vì sao đổi.
 */
export const CANCEL_NOTICE_HOURS = 24;

/**
 * BR-48b · Hủy muộn phải giải thích dài hơn hủy sớm.
 *
 * Hủy sớm thì 10 ký tự là đủ ("Mình có việc gấp"), vì bên kia còn cả ngày để
 * sắp xếp lại. Hủy trước hai tiếng thì bên kia đã dành sẵn buổi tối đó, nên
 * một câu cho qua là không đủ. Con số này không nhằm cản người dùng mà nhằm
 * buộc họ viết đủ để bên kia hiểu chuyện gì đã xảy ra.
 */
export const LATE_CANCEL_REASON_MIN = 30;

/**
 * BR-53, BR-54 · Cửa sổ 48 giờ sau giờ kết thúc.
 *
 * Một con số dùng cho hai việc ngược nhau: trong 48 giờ đó mentor được đánh dấu
 * hoàn thành hoặc vắng mặt; hết 48 giờ mà chưa ai bấm thì hệ thống tự cho là
 * hoàn thành. Cùng một mốc nên khai một lần.
 */
export const SETTLE_WINDOW_HOURS = 48;

/** BR-51 · Đếm số lần hủy MUỘN trong 30 ngày gần nhất */
export const CANCEL_WINDOW_DAYS = 30;

/** BR-51 · Đạt mức này thì sinh cảnh báo trong khu vực quản trị */
export const CANCEL_WARNING_THRESHOLD = 3;

/** BR-51 · Mốc đầu của cửa sổ đếm hủy muộn */
export function cancelWindowStart(now = new Date()): Date {
  return new Date(now.getTime() - CANCEL_WINDOW_DAYS * 86_400_000);
}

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
 * Hủy bây giờ là hủy sớm hay hủy muộn. `null` nghĩa là không hủy được nữa.
 *
 * VÌ SAO KHÔNG CHẶN HỦY MUỘN (đổi ở bản 1.11):
 *
 * Bản đầu của BR-48 chặn hẳn việc hủy khi còn dưới 24 giờ, với lý do "để bên
 * còn lại kịp sắp xếp lại". Lý do đúng, nhưng cách làm không đạt được nó. Chặn
 * nút Hủy không làm người có việc gấp đến được buổi hẹn — nó chỉ làm bên còn
 * lại KHÔNG ĐƯỢC BÁO TRƯỚC. Kết quả là một ca hủy muộn có thông báo bị biến
 * thành một ca vắng mặt không thông báo, mà bên còn lại vẫn dành thời gian ra
 * rồi ngồi chờ. Với họ thì như vậy tệ hơn hẳn.
 *
 * Quy định cũ còn tạo ra một ngõ cụt thật: Mentee không có cách nào ghi nhận
 * việc Mentor vắng mặt (BR-54 chỉ cho Mentor bấm), nên quá 48 giờ là J-04 tự
 * cho buổi là hoàn thành và cộng vào số buổi của cả hai bên — Mentor được cộng
 * một buổi họ không hề tham gia.
 *
 * Nên BR-48 nay tách làm hai việc khác nhau, đúng như bản chất của chúng:
 *   - Hủy sớm (≥ 24 giờ): chuyện bình thường, không ghi nhận gì thêm.
 *   - Hủy muộn (< 24 giờ): vẫn cho, nhưng bắt giải thích dài hơn, nói rõ trong
 *     thông báo gửi bên kia, và tính vào bộ đếm cảnh báo của BR-51.
 *
 * Mục tiêu "giữ cho người ta không hủy bừa" vẫn đạt, nhưng bằng cách ghi vào
 * lịch sử chứ không bằng cách dồn người dùng vào chỗ buộc phải im lặng.
 *
 * Tính ở backend rồi trả xuống, thay vì để mỗi giao diện tự tính. Hai bên cùng
 * nhìn một buổi hẹn phải thấy cùng một câu trả lời.
 */
export function cancelKind(
  status: SessionStatus,
  startAt: Date,
  viewerIsMentor: boolean,
  now = new Date(),
): CancelKind | null {
  const cancellable: SessionStatus[] = ['PENDING', 'CONFIRMED'];
  if (!cancellable.includes(status)) return null;

  // Mentor KHÔNG hủy một yêu cầu chưa xác nhận — việc của họ là "Không nhận"
  // (BR-44). Hai hành động trông giống nhau nhưng khác hẳn về bản chất:
  //
  //   - Hủy là phá một thỏa thuận đã có. Với buổi còn PENDING thì Mentor chưa
  //     đồng ý gì cả, nên không có thỏa thuận nào để phá.
  //   - Mentee nhận thông báo sai: "Buổi mentoring đã bị hủy" (N-05) thay vì
  //     "Yêu cầu bị từ chối" (N-03). Chỉ N-03 dẫn về trang tìm Mentor, đúng
  //     việc Mentee cần làm tiếp.
  //   - Buổi rơi vào CANCELLED thay vì REJECTED, làm lẫn số liệu.
  //   - Nặng nhất: yêu cầu còn dưới 24 giờ mà Mentor bấm Hủy thì bị ghi là hủy
  //     muộn và tính vào bộ đếm cảnh báo BR-51 — Mentor nhận một vết cho việc
  //     từ chối một buổi họ chưa từng nhận.
  //
  // Mentee thì VẪN hủy được yêu cầu PENDING của mình: đó là rút lại đề nghị
  // của chính họ, hoàn toàn hợp lý.
  if (status === 'PENDING' && viewerIsMentor) return null;

  // Giờ hẹn đã trôi qua: không còn gì để hủy. Từ đây việc cần làm là chốt kết
  // quả buổi (hoàn thành hoặc vắng mặt), không phải hủy.
  const msLeft = startAt.getTime() - now.getTime();
  if (msLeft <= 0) return null;

  return msLeft >= CANCEL_NOTICE_HOURS * HOUR ? 'EARLY' : 'LATE';
}

/** Hai loại hủy do hai bên tự thực hiện (BR-48, BR-48b) */
export type CancelKind = 'EARLY' | 'LATE';

/**
 * BR-48 · Còn hủy được không. Luôn nhất quán với {@link cancelKind} vì suy ra
 * từ chính nó — không có đường nào để hai câu trả lời lệch nhau.
 */
export function canCancel(
  status: SessionStatus,
  startAt: Date,
  viewerIsMentor: boolean,
  now = new Date(),
): boolean {
  return cancelKind(status, startAt, viewerIsMentor, now) !== null;
}

/** BR-48b · Số ký tự tối thiểu của lý do, tùy loại hủy */
export function reasonMinFor(kind: CancelKind, earlyMin: number): number {
  return kind === 'LATE' ? LATE_CANCEL_REASON_MIN : earlyMin;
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
