import { Construction } from 'lucide-react';
import { ButtonLink } from '@/components/ui/button';
import { Badge } from '@/components/ui/card';

/**
 * Trang tạm cho các chức năng đã có trong phạm vi nhưng chưa lập trình.
 * Dùng để khung điều hướng đi lại được ngay từ đầu, không gặp lỗi 404.
 */
export function ComingSoon({
  title,
  code,
  description,
  planned,
}: {
  title: string;
  /** Mã chức năng trong docs/01-pham-vi-du-an.md, ví dụ "M-06" */
  code: string;
  description: string;
  /** Tuần dự kiến làm, theo kế hoạch 4 tuần */
  planned: string;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent-50 text-accent-600">
        <Construction className="size-7" aria-hidden />
      </span>

      <Badge tone="blue" className="mt-5">
        {code}
      </Badge>

      <h1 className="mt-3 text-2xl font-bold text-gray-900 md:text-3xl">
        {title}
      </h1>

      <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-gray-600">
        {description}
      </p>

      <p className="mt-5 text-sm text-gray-500">
        Dự kiến hoàn thành: <span className="font-medium">{planned}</span>
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <ButtonLink href="/">Về trang chủ</ButtonLink>
        <ButtonLink href="/login" variant="outline">
          Đăng nhập
        </ButtonLink>
      </div>
    </div>
  );
}
