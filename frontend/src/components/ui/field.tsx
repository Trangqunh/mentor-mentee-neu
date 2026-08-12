'use client';

import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useId, useState, type ComponentProps, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

const inputBase =
  'w-full rounded-lg border bg-white px-3.5 text-[15px] text-gray-900 h-11 ' +
  'placeholder:text-gray-400 transition-colors ' +
  'disabled:bg-gray-50 disabled:text-gray-500';

interface FieldProps {
  label: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  children: (props: { id: string; invalid: boolean }) => ReactNode;
}

/**
 * Bọc một ô nhập: nhãn, gợi ý, thông báo lỗi.
 * Nhãn được nối với ô nhập bằng `htmlFor` và lỗi được nối bằng `aria-describedby`
 * để trình đọc màn hình đọc đúng — yêu cầu về khả năng truy cập.
 */
export function Field({ label, error, hint, required, children }: FieldProps) {
  const id = useId();

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-gray-800">
        {label}
        {required && (
          <span className="ml-0.5 text-red-600" aria-hidden>
            *
          </span>
        )}
      </label>

      {children({ id, invalid: Boolean(error) })}

      {hint && !error && <p className="text-xs text-gray-500">{hint}</p>}

      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="flex items-start gap-1.5 text-xs text-red-600"
        >
          <AlertCircle className="mt-px size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  invalid,
  className,
  ...props
}: { invalid?: boolean } & ComponentProps<'input'>) {
  return (
    <input
      aria-invalid={invalid}
      className={cn(
        inputBase,
        invalid
          ? 'border-red-400 focus:border-red-500'
          : 'border-gray-300 focus:border-neu-500',
        className,
      )}
      {...props}
    />
  );
}

export function PasswordInput({
  invalid,
  className,
  ...props
}: { invalid?: boolean } & ComponentProps<'input'>) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        aria-invalid={invalid}
        className={cn(
          inputBase,
          'pr-11',
          invalid
            ? 'border-red-400 focus:border-red-500'
            : 'border-gray-300 focus:border-neu-500',
          className,
        )}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute top-0 right-0 grid h-11 w-11 place-items-center text-gray-400 hover:text-gray-700"
        aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
      >
        {visible ? (
          <EyeOff className="size-4.5" aria-hidden />
        ) : (
          <Eye className="size-4.5" aria-hidden />
        )}
      </button>
    </div>
  );
}
