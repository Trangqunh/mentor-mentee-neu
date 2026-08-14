import { cn, initials } from '@/lib/utils';

/**
 * Ảnh đại diện.
 *
 * Có `src` thì hiện ảnh, không có thì hiện chữ cái đầu của tên trên nền màu.
 * Nhờ cách này, khi bổ sung chức năng tải ảnh về sau, chỉ cần lưu được URL vào
 * `users.avatar_url` là mọi chỗ đang dùng Avatar tự hiện ảnh, không phải sửa gì.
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

  if (src) {
    // Dùng thẻ img thường thay vì next/image: ảnh đại diện nhỏ, đến từ tên miền
    // ngoài, không cần tối ưu hóa và cấu hình domain cho next/image.
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={`Ảnh đại diện của ${name}`} className={shared} />;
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
