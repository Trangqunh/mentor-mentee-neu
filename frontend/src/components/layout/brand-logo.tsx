import Image from 'next/image';
import { cn } from '@/lib/utils';

/**
 * Con dấu của Đại học Kinh tế Quốc dân, dùng làm logo thương hiệu.
 *
 * Tệp gốc là PNG 500×500 nền trong suốt ở `public/logo-neu.png`.
 *
 * Dùng `next/image` chứ không dùng thẻ `img` thường như ở `Avatar`: ảnh này nằm
 * trong `public/` nên Next tự chuyển sang WebP và thu đúng kích thước hiển thị,
 * tệp gốc 290 KB xuống còn vài KB. Ảnh đại diện thì do backend phục vụ nên không
 * được lợi này — đó là lý do hai chỗ dùng hai cách khác nhau.
 *
 * `onWhite` đặt con dấu trên một đĩa trắng, cần khi nền tối: vòng ngoài của con
 * dấu là màu lam, đặt thẳng lên nền xanh đậm thì viền nhòe vào nền. Con dấu hình
 * tròn nên đĩa trắng phía sau không lộ ra góc nào.
 */
export function BrandLogo({
  size = 36,
  onWhite,
  priority,
  className,
}: {
  size?: number;
  onWhite?: boolean;
  priority?: boolean;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center',
        onWhite && 'rounded-full bg-white',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <Image
        src="/logo-neu.png"
        alt="Logo Đại học Kinh tế Quốc dân"
        width={size}
        height={size}
        priority={priority}
      />
    </span>
  );
}
