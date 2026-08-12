'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, PasswordInput, TextInput } from '@/components/ui/field';
import { useAuth } from '@/features/auth/auth-context';
import { ApiError } from '@/lib/api';

const schema = z.object({
  email: z.string().min(1, 'Vui lòng nhập email').email('Email không đúng định dạng'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu'),
});

type FormValues = z.infer<typeof schema>;

export function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  // Quay lại đúng trang người dùng đang xem trước khi bị yêu cầu đăng nhập
  const nextPath = params.get('next') ?? '/';
  const justRegistered = params.get('registered') === '1';
  const justReset = params.get('reset') === '1';

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      router.push(nextPath);
    } catch (e) {
      setServerError(
        e instanceof ApiError ? e.message : 'Không kết nối được tới hệ thống.',
      );
    }
  };

  return (
    <>
      <h1 className="text-2xl font-bold text-gray-900">Đăng nhập</h1>
      <p className="mt-2 text-[15px] text-gray-600">
        Chưa có tài khoản?{' '}
        <Link
          href="/register"
          className="font-medium text-neu-600 hover:underline"
        >
          Đăng ký miễn phí
        </Link>
      </p>

      {justRegistered && (
        <Alert tone="success" className="mt-6" title="Tạo tài khoản thành công">
          Bạn có thể đăng nhập ngay bây giờ.
        </Alert>
      )}

      {justReset && (
        <Alert tone="success" className="mt-6" title="Đã đổi mật khẩu">
          Hãy đăng nhập bằng mật khẩu mới.
        </Alert>
      )}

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

        <Field label="Mật khẩu" error={errors.password?.message} required>
          {({ id, invalid }) => (
            <PasswordInput
              id={id}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              invalid={invalid}
              {...register('password')}
            />
          )}
        </Field>

        <div className="flex justify-end">
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-neu-600 hover:underline"
          >
            Quên mật khẩu?
          </Link>
        </div>

        <Button type="submit" fullWidth size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </Button>
      </form>
    </>
  );
}
