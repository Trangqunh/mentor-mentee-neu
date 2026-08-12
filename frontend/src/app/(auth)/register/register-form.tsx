'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, PasswordInput, TextInput } from '@/components/ui/field';
import { useAuth } from '@/features/auth/auth-context';
import { ApiError } from '@/lib/api';

/**
 * Quy tắc kiểm tra phải khớp với DTO của backend (BR-02), để người dùng thấy
 * lỗi ngay tại ô nhập thay vì phải gửi lên rồi mới biết.
 */
const schema = z
  .object({
    fullName: z
      .string()
      .min(1, 'Vui lòng nhập họ tên')
      .max(120, 'Họ tên quá dài'),
    email: z
      .string()
      .min(1, 'Vui lòng nhập email')
      .email('Email không đúng định dạng'),
    password: z
      .string()
      .min(8, 'Mật khẩu phải có ít nhất 8 ký tự')
      .max(72, 'Mật khẩu quá dài')
      .regex(/[A-Za-z]/, 'Mật khẩu phải có chữ')
      .regex(/\d/, 'Mật khẩu phải có số'),
    confirmPassword: z.string().min(1, 'Vui lòng nhập lại mật khẩu'),
    acceptTerms: z.literal(true, {
      message: 'Bạn cần đồng ý với điều khoản sử dụng',
    }),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Hai mật khẩu không khớp nhau',
  });

type FormValues = z.infer<typeof schema>;

export function RegisterForm() {
  const { register: registerUser } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    mode: 'onBlur',
  });

  const onSubmit = async (values: FormValues) => {
    setServerError(null);
    try {
      await registerUser({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
      });
      // Sau khi đăng ký, hướng người dùng tới trang nhắc xác thực email (BR-03)
      router.push('/verify-email/pending');
    } catch (e) {
      setServerError(
        e instanceof ApiError ? e.message : 'Không kết nối được tới hệ thống.',
      );
    }
  };

  return (
    <>
      <h1 className="text-2xl font-bold text-gray-900">Tạo tài khoản</h1>
      <p className="mt-2 text-[15px] text-gray-600">
        Đã có tài khoản?{' '}
        <Link href="/login" className="font-medium text-neu-600 hover:underline">
          Đăng nhập
        </Link>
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
        <Field label="Họ và tên" error={errors.fullName?.message} required>
          {({ id, invalid }) => (
            <TextInput
              id={id}
              autoComplete="name"
              placeholder="Nguyễn Văn A"
              invalid={invalid}
              {...register('fullName')}
            />
          )}
        </Field>

        <Field
          label="Email"
          error={errors.email?.message}
          hint="Dùng email nào cũng được. Bạn sẽ nhận liên kết xác thực qua email này."
          required
        >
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

        <Field
          label="Mật khẩu"
          error={errors.password?.message}
          hint="Ít nhất 8 ký tự, có cả chữ và số"
          required
        >
          {({ id, invalid }) => (
            <PasswordInput
              id={id}
              autoComplete="new-password"
              placeholder="Tạo mật khẩu"
              invalid={invalid}
              {...register('password')}
            />
          )}
        </Field>

        <Field
          label="Nhập lại mật khẩu"
          error={errors.confirmPassword?.message}
          required
        >
          {({ id, invalid }) => (
            <PasswordInput
              id={id}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              invalid={invalid}
              {...register('confirmPassword')}
            />
          )}
        </Field>

        <div>
          <label className="flex items-start gap-2.5 text-sm text-gray-700">
            <input
              type="checkbox"
              className="mt-0.5 size-4 rounded border-gray-300 text-neu-600"
              {...register('acceptTerms')}
            />
            <span>
              Tôi đồng ý với{' '}
              <Link href="/terms" className="text-neu-600 hover:underline">
                điều khoản sử dụng
              </Link>{' '}
              của nền tảng
            </span>
          </label>
          {errors.acceptTerms && (
            <p role="alert" className="mt-1.5 text-xs text-red-600">
              {errors.acceptTerms.message}
            </p>
          )}
        </div>

        <Button type="submit" fullWidth size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}
        </Button>
      </form>
    </>
  );
}
