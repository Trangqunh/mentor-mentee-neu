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

export function Select({
  invalid,
  className,
  ...props
}: { invalid?: boolean } & ComponentProps<'select'>) {
  return (
    <select
      aria-invalid={invalid}
      className={cn(
        inputBase,
        'appearance-none bg-[length:1rem] bg-[right_0.75rem_center] bg-no-repeat pr-10',
        "bg-[url(\"data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%236b7280' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")]",
        invalid
          ? 'border-red-400 focus:border-red-500'
          : 'border-gray-300 focus:border-neu-500',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  invalid,
  className,
  ...props
}: { invalid?: boolean } & ComponentProps<'textarea'>) {
  return (
    <textarea
      aria-invalid={invalid}
      className={cn(
        inputBase,
        'h-auto min-h-28 py-2.5 leading-relaxed',
        invalid
          ? 'border-red-400 focus:border-red-500'
          : 'border-gray-300 focus:border-neu-500',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Chọn nhiều mục từ danh sách, hiển thị dạng thẻ bấm được.
 * Dùng cho lĩnh vực quan tâm và kỹ năng — số lượng vừa phải nên hiện hết ra
 * dễ dùng hơn là ô tìm kiếm có gợi ý.
 */
export function ChipSelect({
  options,
  value,
  onChange,
  max,
}: {
  options: { id: string; name: string }[];
  value: string[];
  onChange: (next: string[]) => void;
  max?: number;
}) {
  const toggle = (id: string) => {
    if (value.includes(id)) {
      onChange(value.filter((v) => v !== id));
    } else if (!max || value.length < max) {
      onChange([...value, id]);
    }
  };

  const atLimit = max !== undefined && value.length >= max;

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = value.includes(option.id);
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => toggle(option.id)}
            aria-pressed={selected}
            disabled={!selected && atLimit}
            className={cn(
              'rounded-full border px-3.5 py-1.5 text-sm transition-colors',
              selected
                ? 'border-neu-600 bg-neu-600 text-white'
                : 'border-gray-300 bg-white text-gray-700 hover:border-neu-300 hover:bg-neu-50',
              !selected && atLimit && 'cursor-not-allowed opacity-45',
            )}
          >
            {option.name}
          </button>
        );
      })}
    </div>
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
