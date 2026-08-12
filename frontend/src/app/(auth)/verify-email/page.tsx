import type { Metadata } from 'next';
import { Suspense } from 'react';
import { VerifyEmailView } from './verify-email-view';

export const metadata: Metadata = { title: 'Xác thực email' };

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={<p className="text-sm text-gray-500">Đang tải…</p>}
    >
      <VerifyEmailView />
    </Suspense>
  );
}
