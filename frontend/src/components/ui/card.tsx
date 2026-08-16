import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-card border border-gray-200 bg-white shadow-sm',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: ReactNode;
  tone?: 'neutral' | 'blue' | 'yellow' | 'green' | 'red';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-gray-100 text-gray-700',
    blue: 'bg-neu-50 text-neu-700',
    yellow: 'bg-accent-50 text-accent-600',
    green: 'bg-green-50 text-green-700',
    // Dùng cho các trạng thái buổi hẹn không thành: bị từ chối, vắng mặt
    red: 'bg-red-50 text-red-700',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
