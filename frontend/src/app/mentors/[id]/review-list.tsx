'use client';

import { Star } from 'lucide-react';
import { useState } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/features/mentors/labels';
import { api, type MentorDetail, type PublicReview } from '@/lib/api';

/**
 * Dãy 5 ngôi sao, tô vàng theo số điểm.
 *
 * Nhận điểm thật (có thể là số thập phân như 4.43) và tô đúng tỷ lệ đó bằng cách
 * phủ một dãy sao vàng đã cắt bớt bề ngang lên dãy sao xám. Không làm tròn lên
 * sao nguyên: mentor 4.5 mà hiện 5 sao đầy là nói quá điểm thực tế. Nhãn đọc cho
 * trình đọc màn hình cũng là điểm thật, không phải điểm đã làm tròn.
 */
export function Stars({
  value,
  size = 'sm',
}: {
  value: number;
  size?: 'sm' | 'lg';
}) {
  const cls = size === 'lg' ? 'size-5' : 'size-4';

  // Bề rộng phần tô phải tính theo từng ngôi sao, không phải theo tỷ lệ value/5
  // của cả dãy: giữa các sao có khoảng hở, nên lấy 20% bề rộng dãy cho 1 sao sẽ
  // ăn lấn sang sao thứ hai. Đây là lý do phải biết kích thước thật: size-4 là
  // 1rem, size-5 là 1.25rem, gap-0.5 là 0.125rem.
  const starRem = size === 'lg' ? 1.25 : 1;
  const gapRem = 0.125;
  const clamped = Math.min(5, Math.max(0, value));
  const full = Math.floor(clamped);
  const fraction = clamped - full;
  const totalRem = 5 * starRem + 4 * gapRem;
  const filledRem = Math.min(
    totalRem,
    full * (starRem + gapRem) + fraction * starRem,
  );

  const row = (filled: boolean) =>
    [1, 2, 3, 4, 5].map((i) => (
      <Star
        key={i}
        className={
          filled
            ? `${cls} shrink-0 fill-accent-500 text-accent-500`
            : `${cls} shrink-0 text-gray-300`
        }
        aria-hidden
      />
    ));

  return (
    <span
      className="relative inline-flex"
      role="img"
      aria-label={`${Number.isInteger(value) ? value : value.toFixed(1)} trên 5 sao`}
    >
      <span className="flex gap-0.5">{row(false)}</span>
      <span
        className="absolute inset-y-0 left-0 flex shrink-0 overflow-hidden"
        style={{ width: `${filledRem}rem` }}
        aria-hidden
      >
        <span className="flex shrink-0 gap-0.5">{row(true)}</span>
      </span>
    </span>
  );
}

/** Biểu đồ phân bố số sao */
export function RatingBreakdown({
  breakdown,
  total,
}: {
  breakdown: MentorDetail['ratingBreakdown'];
  total: number;
}) {
  const rows = [
    { star: 5, count: breakdown.star5 },
    { star: 4, count: breakdown.star4 },
    { star: 3, count: breakdown.star3 },
    { star: 2, count: breakdown.star2 },
    { star: 1, count: breakdown.star1 },
  ];

  return (
    <div className="space-y-1.5">
      {rows.map((r) => (
        <div key={r.star} className="flex items-center gap-2.5 text-sm">
          <span className="w-3 text-right text-gray-600">{r.star}</span>
          <Star className="size-3.5 fill-accent-500 text-accent-500" aria-hidden />
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-gray-100">
            <div
              className="h-full rounded-full bg-accent-500"
              style={{ width: total > 0 ? `${(r.count / total) * 100}%` : '0%' }}
            />
          </div>
          <span className="w-6 text-right text-gray-500">{r.count}</span>
        </div>
      ))}
    </div>
  );
}

export function ReviewList({
  mentorId,
  initial,
  total,
}: {
  mentorId: string;
  initial: PublicReview[];
  total: number;
}) {
  const [reviews, setReviews] = useState(initial);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const loadMore = async () => {
    setLoading(true);
    try {
      const next = await api.mentorReviews(mentorId, page + 1);
      setReviews((prev) => [...prev, ...next.items]);
      setPage(page + 1);
    } finally {
      setLoading(false);
    }
  };

  if (reviews.length === 0) {
    return (
      <p className="text-sm text-gray-500">
        Mentor này chưa có đánh giá nào. Đánh giá chỉ xuất hiện sau khi buổi
        mentoring hoàn thành.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <ul className="space-y-5">
        {reviews.map((r) => (
          <li key={r.id} className="border-b border-gray-100 pb-5 last:border-0">
            <div className="flex items-start gap-3">
              <Avatar src={r.menteeAvatarUrl} name={r.menteeName} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <p className="font-medium text-gray-900">{r.menteeName}</p>
                  <Stars value={r.rating} />
                  <span className="text-xs text-gray-500">
                    {formatDate(r.createdAt)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-gray-500">
                  Chủ đề: {r.topicText}
                </p>
                {r.comment && (
                  <p className="mt-2 text-sm leading-relaxed text-gray-700">
                    {r.comment}
                  </p>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>

      {reviews.length < total && (
        <Button variant="outline" onClick={() => void loadMore()} disabled={loading}>
          {loading
            ? 'Đang tải…'
            : `Xem thêm đánh giá (còn ${total - reviews.length})`}
        </Button>
      )}
    </div>
  );
}
