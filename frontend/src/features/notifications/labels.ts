import {
  CalendarCheck,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  CircleCheckBig,
  FileCheck2,
  type LucideIcon,
} from 'lucide-react';
import type { NotificationType } from '@/lib/api';

/**
 * Biểu tượng, nhãn và màu cho bảy mốc thông báo của BR-75.
 *
 * Chọn theo `type` chứ không đoán theo nội dung tiêu đề: tiêu đề do backend soạn
 * và có thể đổi câu chữ bất cứ lúc nào, còn `type` là hợp đồng giữa hai bên.
 */
export const NOTIFICATION_META: Record<
  NotificationType,
  { icon: LucideIcon; label: string; box: string }
> = {
  NEW_REQUEST: {
    icon: CalendarPlus,
    label: 'Yêu cầu mới',
    box: 'bg-accent-50 text-accent-600',
  },
  REQUEST_CONFIRMED: {
    icon: CalendarCheck,
    label: 'Đã xác nhận',
    box: 'bg-green-50 text-green-700',
  },
  REQUEST_REJECTED: {
    icon: CalendarX2,
    label: 'Không được nhận',
    box: 'bg-red-50 text-red-600',
  },
  // Đã cắt (docs 1.6) nhưng vẫn còn trong enum của database, nên vẫn phải có
  // nhãn — thiếu thì giao diện vỡ nếu gặp một bản ghi cũ
  RESCHEDULE_PROPOSED: {
    icon: CalendarClock,
    label: 'Đề xuất giờ khác',
    box: 'bg-gray-100 text-gray-600',
  },
  SESSION_CANCELLED: {
    icon: CalendarX2,
    label: 'Buổi bị hủy',
    box: 'bg-gray-100 text-gray-600',
  },
  SESSION_COMPLETED: {
    icon: CircleCheckBig,
    label: 'Đã hoàn thành',
    box: 'bg-neu-50 text-neu-700',
  },
  APPLICATION_REVIEWED: {
    icon: FileCheck2,
    label: 'Kết quả đơn Mentor',
    box: 'bg-neu-50 text-neu-700',
  },
};

/**
 * "vừa xong", "5 phút trước", "3 ngày trước".
 *
 * Với thông báo thì khoảng cách tới hiện tại có ý nghĩa hơn mốc tuyệt đối. Quá
 * bảy ngày thì đổi sang ngày tháng, vì "23 ngày trước" bắt người đọc tự tính.
 */
export function timeAgo(iso: string, now = Date.now()): string {
  const diff = now - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60_000);

  if (minutes < 1) return 'vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;

  const days = Math.floor(hours / 24);
  if (days <= 7) return `${days} ngày trước`;

  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'short',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date(iso));
}

/** Con số trên chuông. Trên 9 thì hiện "9+" để không phá bố cục (BR-77) */
export const badgeText = (count: number): string =>
  count > 9 ? '9+' : String(count);
