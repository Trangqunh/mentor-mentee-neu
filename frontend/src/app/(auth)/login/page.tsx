import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Đăng nhập' };

export default function LoginPage() {
  // useSearchParams() cần một ranh giới Suspense khi Next.js dựng trang tĩnh
  return (
    <Suspense fallback={<p className="text-sm text-gray-500">Đang tải…</p>}>
      <LoginForm />
    </Suspense>
  );
}
