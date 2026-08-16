import { mediaUrl } from '@/lib/api';
import { cn, initials } from '@/lib/utils';

/**
 * Ảnh đại diện.
 *
 * Có ảnh thì hiện ảnh, không có thì hiện chữ cái đầu của tên trên nền màu. Ảnh
 * không bắt buộc (BR-11) nên trường hợp không có ảnh là hoàn toàn bình thường,
 * không phải trạng thái lỗi hay thiếu.
 *
 * `src` nhận cả đường dẫn tương đối do backend lưu (`/uploads/avatars/…`) và
 * địa chỉ đầy đủ. Việc ghép đường dẫn do `mediaUrl` lo.
 */
export function Avatar({
  src,
  name,
  size = 'md',
  className,
}: {
  src?: string | null;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const sizes = {
    sm: 'size-8 text-[11px]',
    md: 'size-10 text-[13px]',
    lg: 'size-14 text-base',
    xl: 'size-20 text-xl',
  };

  const shared = cn(
    'shrink-0 rounded-full object-cover',
    sizes[size],
    className,
  );

  const resolved = mediaUrl(src);

  if (resolved) {
    // Dùng thẻ img thường thay vì next/image: ảnh đại diện nhỏ, kích thước cố
    // định, phục vụ từ chính backend của dự án. Dùng next/image ở đây phải khai
    // báo tên miền trong cấu hình mà không đổi lại được gì.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={resolved} alt={`Ảnh đại diện của ${name}`} className={shared} />
    );
  }

  return (
    <span
      className={cn(
        shared,
        'grid place-items-center bg-neu-100 font-bold text-neu-700',
      )}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
