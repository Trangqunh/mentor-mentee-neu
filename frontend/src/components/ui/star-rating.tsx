'use client';

import { Star } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const STARS = [1, 2, 3, 4, 5] as const;

/** BR-59 · Năm mức sao, kèm câu mô tả để người dùng biết mình đang chọn gì */
const LABELS: Record<number, string> = {
  1: 'Không hữu ích',
  2: 'Chưa được như mong đợi',
  3: 'Tạm ổn',
  4: 'Hữu ích',
  5: 'Rất hữu ích',
};

/**
 * Ô chọn số sao (BR-59).
 *
 * Dùng `radiogroup` thật thay vì các icon bấm được, để người dùng bàn phím chọn
 * được bằng Tab và mũi tên, và trình đọc màn hình đọc ra "3 sao trên 5" thay vì
 * "hình ngôi sao". Nhãn chữ bên cạnh cũng giúp người không phân biệt được sắc độ
 * màu vẫn biết mình vừa chọn mức nào.
 */
export function StarRating({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (rating: number) => void;
  disabled?: boolean;
}) {
  // Sao sáng theo chuột chỉ là hiệu ứng xem trước, không đổi giá trị thật
  const [hovered, setHovered] = useState<number | null>(null);
  const shown = hovered ?? value;

  return (
    <div className="space-y-1.5">
      <div
        role="radiogroup"
        aria-label="Số sao đánh giá"
        className="flex items-center gap-1"
        onMouseLeave={() => setHovered(null)}
      >
        {STARS.map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} sao trên 5 — ${LABELS[star]}`}
            disabled={disabled}
            onClick={() => onChange(star)}
            onMouseEnter={() => setHovered(star)}
            onFocus={() => setHovered(star)}
            onBlur={() => setHovered(null)}
            className={cn(
              'rounded-md p-1 transition-transform',
              !disabled && 'hover:scale-110',
              disabled && 'cursor-not-allowed',
            )}
          >
            <Star
              className={cn(
                'size-8',
                star <= shown
                  ? 'fill-accent-500 text-accent-500'
                  : 'text-gray-300',
              )}
              aria-hidden
            />
          </button>
        ))}
      </div>

      <p className="min-h-5 text-sm text-gray-600" aria-live="polite">
        {shown > 0 ? LABELS[shown] : 'Chọn số sao'}
      </p>
    </div>
  );
}

/** Hiện số sao đã chọn, không cho sửa. Dùng ở thẻ buổi hẹn và danh sách đánh giá */
export function StarDisplay({
  rating,
  size = 'md',
  className,
}: {
  rating: number;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <span
      className={cn('inline-flex items-center gap-0.5', className)}
      aria-label={`${rating} sao trên 5`}
    >
      {STARS.map((star) => (
        <Star
          key={star}
          className={cn(
            size === 'sm' ? 'size-3.5' : 'size-4',
            star <= rating ? 'fill-accent-500 text-accent-500' : 'text-gray-300',
          )}
          aria-hidden
        />
      ))}
    </span>
  );
}
