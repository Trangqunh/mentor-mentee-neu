'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field, TextInput } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';

const schema = z.object({
  email: z
    .string()
    .min(1, 'Vui lòng nhập email')
    .email('Email không đúng định dạng'),
});

type FormValues = z.infer<typeof schema>;

export function ForgotPasswordForm() {
  const [sent, setSent] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      const r = await api.forgotPassword(values.email);
      setSent(r.message);
    } catch (e) {
      setServerError(
        e instanceof ApiError ? e.message : 'Không kết nối được tới hệ thống.',
      );
    }
  };

  if (sent) {
    return (
      <div>
        <span className="grid size-14 place-items-center rounded-full bg-neu-50 text-neu-600">
          <MailCheck className="size-7" aria-hidden />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-gray-900">Đã gửi yêu cầu</h1>
        <p className="mt-2.5 text-[15px] leading-relaxed text-gray-600">{sent}</p>

        <Alert tone="info" className="mt-5">
          Liên kết đặt lại mật khẩu có hiệu lực trong 1 giờ và chỉ dùng được một
          lần. Trong quá trình phát triển, liên kết được ghi vào{' '}
          <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">
            backend/.mail-outbox/latest.json
          </code>
          .
        </Alert>

        <ButtonLink href="/login" variant="outline" fullWidth size="lg" className="mt-7">
          Về trang đăng nhập
        </ButtonLink>
      </div>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-bold text-gray-900">Quên mật khẩu</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-gray-600">
        Nhập email bạn đã dùng để đăng ký. Chúng tôi sẽ gửi liên kết đặt lại mật
        khẩu.
      </p>

      {serverError && (
        <Alert tone="error" className="mt-6">
          {serverError}
        </Alert>
      )}

      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        className="mt-6 space-y-5"
        noValidate
      >
        <Field label="Email" error={errors.email?.message} required>
          {({ id, invalid }) => (
            <TextInput
              id={id}
              type="email"
              autoComplete="email"
              placeholder="nguyenvana@gmail.com"
              invalid={invalid}
              {...register('email')}
            />
          )}
        </Field>

        <Button type="submit" fullWidth size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Đang gửi…' : 'Gửi liên kết đặt lại'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-gray-600">
        <Link href="/login" className="font-medium text-neu-600 hover:underline">
          Quay lại đăng nhập
        </Link>
      </p>
    </>
  );
}
