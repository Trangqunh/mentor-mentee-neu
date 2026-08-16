import type { SessionStatus, SessionTab, SessionViewRole } from '@/lib/api';

/**
 * Nhãn và cách hiển thị cho vòng đời buổi hẹn (M-10, M-11).
 *
 * Tách khỏi component vì cùng một trạng thái xuất hiện ở thẻ danh sách, trang
 * chi tiết và sau này là khu vực quản trị. Để mỗi chỗ tự viết chuỗi thì sớm
 * muộn "Đã hủy" ở một nơi thành "Bị hủy" ở nơi khác.
 */

type Tone = 'neutral' | 'blue' | 'yellow' | 'green' | 'red';

export const SESSION_STATUS_LABELS: Record<SessionStatus, string> = {
  PENDING: 'Chờ Mentor xác nhận',
  CONFIRMED: 'Đã xác nhận',
  RESCHEDULE_PROPOSED: 'Mentor đề xuất giờ khác',
  COMPLETED: 'Đã hoàn thành',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Mentor không nhận',
  EXPIRED: 'Đã hết hạn',
  NO_SHOW: 'Vắng mặt',
};

export const SESSION_STATUS_TONES: Record<SessionStatus, Tone> = {
  PENDING: 'yellow',
  CONFIRMED: 'green',
  RESCHEDULE_PROPOSED: 'yellow',
  COMPLETED: 'blue',
  CANCELLED: 'neutral',
  REJECTED: 'red',
  EXPIRED: 'neutral',
  NO_SHOW: 'red',
};

/**
 * Tên tab đổi theo vai vì việc cần làm của hai bên khác nhau. Mentee cần viết
 * đánh giá, còn Mentor cần chốt kết quả buổi đã diễn ra.
 */
export function tabLabel(tab: SessionTab, role: SessionViewRole): string {
  switch (tab) {
    case 'PENDING':
      return role === 'MENTOR' ? 'Cần phản hồi' : 'Chờ xác nhận';
    case 'UPCOMING':
      return 'Sắp tới';
    case 'TO_REVIEW':
      return role === 'MENTOR' ? 'Chờ chốt kết quả' : 'Chờ đánh giá';
    case 'PAST':
      return 'Đã qua';
  }
}

export const TAB_ORDER: SessionTab[] = [
  'PENDING',
  'UPCOMING',
  'TO_REVIEW',
  'PAST',
];

/** Câu giải thích khi một tab rỗng, nói rõ tab đó dùng để làm gì */
export function emptyTabHint(tab: SessionTab, role: SessionViewRole): string {
  const asMentor = role === 'MENTOR';

  switch (tab) {
    case 'PENDING':
      return asMentor
        ? 'Chưa có yêu cầu nào đang chờ bạn phản hồi.'
        : 'Bạn chưa gửi yêu cầu nào đang chờ Mentor xác nhận.';
    case 'UPCOMING':
      return asMentor
        ? 'Bạn chưa có buổi mentoring nào đã xác nhận.'
        : 'Bạn chưa có buổi mentoring nào sắp diễn ra.';
    case 'TO_REVIEW':
      return asMentor
        ? 'Không có buổi nào đã diễn ra mà chờ bạn chốt kết quả.'
        : 'Không có buổi nào chờ bạn đánh giá.';
    case 'PAST':
      return 'Chưa có buổi nào đã kết thúc.';
  }
}

/**
 * "còn 2 ngày 5 giờ", "còn 45 phút", "đã hết hạn".
 *
 * Dùng cho mốc mentor phải phản hồi trước (BR-45). Cố ý không hiện tới từng
 * giây: mốc này cách hiện tại hàng chục giờ, đếm từng giây chỉ gây nhiễu.
 */
export function timeLeft(iso: string, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now;
  if (diff <= 0) return 'đã hết hạn';

  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    const restHours = hours % 24;
    return restHours > 0 ? `còn ${days} ngày ${restHours} giờ` : `còn ${days} ngày`;
  }
  if (hours > 0) {
    const restMinutes = minutes % 60;
    return restMinutes > 0
      ? `còn ${hours} giờ ${restMinutes} phút`
      : `còn ${hours} giờ`;
  }
  return `còn ${minutes} phút`;
}

/** Mốc phản hồi còn dưới 12 giờ thì tô đỏ cho mentor thấy là gấp */
export function isUrgent(iso: string, now = Date.now()): boolean {
  const diff = new Date(iso).getTime() - now;
  return diff > 0 && diff < 12 * 3_600_000;
}

/** "Bạn đã hủy" / "Mentee đã hủy" — ai hủy thì nói rõ (BR-49) */
export function cancelledByLabel(
  cancelledByRole: string | null,
  viewerRole: SessionViewRole,
): string {
  if (!cancelledByRole) return 'Buổi hẹn đã bị hủy';
  if (cancelledByRole === 'ADMIN') return 'Quản trị viên đã hủy buổi này';
  if (cancelledByRole === 'SYSTEM') return 'Hệ thống đã hủy buổi này';
  if (cancelledByRole === viewerRole) return 'Bạn đã hủy buổi này';
  return cancelledByRole === 'MENTOR'
    ? 'Mentor đã hủy buổi này'
    : 'Mentee đã hủy buổi này';
}
