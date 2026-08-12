'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field, PasswordInput } from '@/components/ui/field';
import { api, ApiError } from '@/lib/api';

const schema = z
  .object({
    password: z
      .string()
      .min(8, 'Mật khẩu phải có ít nhất 8 ký tự')
      .max(72, 'Mật khẩu quá dài')
      .regex(/[A-Za-z]/, 'Mật khẩu phải có chữ')
      .regex(/\d/, 'Mật khẩu phải có số'),
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Hai mật khẩu không khớp nhau',
  });

type FormValues = z.infer<typeof schema>;

export function ResetPasswordForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get('token');
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  if (!token) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Liên kết không hợp lệ</h1>
        <Alert tone="error" className="mt-5">
          Liên kết đặt lại mật khẩu thiếu mã xác thực. Hãy yêu cầu gửi lại.
        </Alert>
        <ButtonLink href="/forgot-password" fullWidth size="lg" className="mt-6">
          Yêu cầu liên kết mới
        </ButtonLink>
      </div>
    );
  }

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      await api.resetPassword({ token, password: values.password });
      // BR-04 · Mọi phiên đã bị thu hồi, nên phải đăng nhập lại
      router.push('/login?reset=1');
    } catch (e) {
      setServerError(
        e instanceof ApiError ? e.message : 'Không kết nối được tới hệ thống.',
      );
    }
  };

  return (
    <>
      <h1 className="text-2xl font-bold text-gray-900">Đặt lại mật khẩu</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-gray-600">
        Nhập mật khẩu mới cho tài khoản của bạn. Sau khi đổi, mọi thiết bị đang
        đăng nhập sẽ bị đăng xuất.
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
        <Field
          label="Mật khẩu mới"
          error={errors.password?.message}
          hint="Ít nhất 8 ký tự, có cả chữ và số"
          required
        >
          {({ id, invalid }) => (
            <PasswordInput
              id={id}
              autoComplete="new-password"
              placeholder="Tạo mật khẩu mới"
              invalid={invalid}
              {...register('password')}
            />
          )}
        </Field>

        <Field
          label="Nhập lại mật khẩu mới"
          error={errors.confirmPassword?.message}
          required
        >
          {({ id, invalid }) => (
            <PasswordInput
              id={id}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu mới"
              invalid={invalid}
              {...register('confirmPassword')}
            />
          )}
        </Field>

        <Button type="submit" fullWidth size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Đang đổi mật khẩu…' : 'Đổi mật khẩu'}
        </Button>
      </form>
    </>
  );
}
