'use client';

import { Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import type { SlotHold } from '@/lib/api';

/**
 * Đồng hồ đếm ngược lượt giữ chỗ 10 phút (BR-36).
 *
 * Đếm từ `secondsLeft` do server tính, không tự trừ `expiresAt` cho giờ máy.
 * Đồng hồ máy người dùng lệch vài phút là chuyện thường, mà lệch thì đồng hồ
 * này sai theo, dẫn tới hoặc báo hết chỗ khi vẫn còn, hoặc ngược lại.
 *
 * Ở đây chỉ đếm cho người dùng thấy. Việc lượt giữ chỗ còn hiệu lực hay không
 * do backend quyết khi nhận yêu cầu đặt lịch, nên đồng hồ chạy sai một hai giây
 * cũng không sinh ra dữ liệu sai.
 */
export function HoldTimer({
  hold,
  onExpire,
}: {
  hold: SlotHold;
  onExpire: () => void;
}) {
  // Đếm từ số giây ban đầu, chỉ đặt một lần khi component xuất hiện. Giữ chỗ
  // mới thì component cha gắn `key` khác nên component này được dựng lại, nhờ
  // vậy không cần đặt lại state trong effect.
  const [left, setLeft] = useState(hold.secondsLeft);

  useEffect(() => {
    const id = setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (left === 0) onExpire();
  }, [left, onExpire]);

  const minutes = Math.floor(left / 60);
  const seconds = left % 60;
  const urgent = left <= 60;

  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm',
        urgent
          ? 'border-red-200 bg-red-50 text-red-700'
          : 'border-accent-100 bg-accent-50 text-accent-600',
      )}
    >
      <Timer className="size-4 shrink-0" aria-hidden />
      <span>
        Giờ hẹn đang được giữ riêng cho bạn:{' '}
        <strong
          className="tabular-nums"
          // Đọc lại mỗi 30 giây thay vì mỗi giây, để trình đọc màn hình không
          // nói liên tục át hết mọi thứ khác
          aria-live={seconds % 30 === 0 ? 'polite' : 'off'}
        >
          {minutes}:{String(seconds).padStart(2, '0')}
        </strong>
      </span>
    </div>
  );
}
