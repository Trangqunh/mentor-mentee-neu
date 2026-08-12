import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'info' | 'success' | 'warning' | 'error';

const tones: Record<Tone, { box: string; icon: typeof Info }> = {
  info: { box: 'border-neu-200 bg-neu-50 text-neu-800', icon: Info },
  success: {
    box: 'border-green-200 bg-green-50 text-green-800',
    icon: CheckCircle2,
  },
  warning: {
    box: 'border-accent-100 bg-accent-50 text-accent-600',
    icon: AlertTriangle,
  },
  error: { box: 'border-red-200 bg-red-50 text-red-700', icon: XCircle },
};

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: Tone;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  const { box, icon: Icon } = tones[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-lg border px-4 py-3 text-sm', box, className)}
    >
      <Icon className="mt-0.5 size-4.5 shrink-0" aria-hidden />
      <div className="space-y-1">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className="leading-relaxed">{children}</div>}
      </div>
    </div>
  );
}
