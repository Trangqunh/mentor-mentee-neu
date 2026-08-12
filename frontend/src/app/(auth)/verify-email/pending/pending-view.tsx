'use client';

import { MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field, TextInput } from '@/components/ui/field';
import { useAuth } from '@/features/auth/auth-context';
import { api, ApiError } from '@/lib/api';

/**
 * Trang hiện sau khi đăng ký: nhắc người dùng mở hộp thư.
 * Cũng dùng làm nơi yêu cầu gửi lại liên kết xác thực.
 */
export function PendingView() {
  const { user } = useAuth();
  const [email, setEmail] = useState(user?.email ?? '');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<
    { tone: 'success' | 'error'; message: string } | null
  >(null);

  const resend = async () => {
    setSending(true);
    setResult(null);
    try {
      const r = await api.resendVerification(email);
      setResult({ tone: 'success', message: r.message });
    } catch (e) {
      setResult({
        tone: 'error',
        message:
          e instanceof ApiError ? e.message : 'Không kết nối được tới hệ thống.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <span className="grid size-14 place-items-center rounded-full bg-neu-50 text-neu-600">
        <MailCheck className="size-7" aria-hidden />
      </span>

      <h1 className="mt-5 text-2xl font-bold text-gray-900">
        Kiểm tra hộp thư của bạn
      </h1>
      <p className="mt-2.5 text-[15px] leading-relaxed text-gray-600">
        Chúng tôi đã gửi một liên kết xác thực
        {user?.email ? (
          <>
            {' '}
            tới <span className="font-medium text-gray-900">{user.email}</span>
          </>
        ) : null}
        . Bấm vào liên kết đó để hoàn tất việc tạo tài khoản. Liên kết có hiệu lực
        trong 24 giờ.
      </p>

      <Alert tone="info" className="mt-5" title="Đang trong quá trình phát triển">
        Hệ thống chưa nối với dịch vụ gửi email thật, nên email được ghi ra file{' '}
        <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">
          backend/.mail-outbox/latest.json
        </code>
        . Mở file đó rồi bấm vào giá trị của <strong>link</strong>.
      </Alert>

      <div className="mt-7 space-y-4 rounded-card border border-gray-200 bg-gray-50/70 p-5">
        <p className="text-sm font-medium text-gray-900">
          Không nhận được email?
        </p>

        <Field label="Email đã đăng ký">
          {({ id }) => (
            <TextInput
              id={id}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nguyenvana@gmail.com"
            />
          )}
        </Field>

        {result && <Alert tone={result.tone}>{result.message}</Alert>}

        <Button
          onClick={() => void resend()}
          variant="secondary"
          fullWidth
          disabled={sending || email.trim().length === 0}
        >
          {sending ? 'Đang gửi lại…' : 'Gửi lại liên kết xác thực'}
        </Button>

        <p className="text-xs text-gray-500">
          Mỗi 15 phút chỉ gửi lại được tối đa 3 lần.
        </p>
      </div>

      <div className="mt-7 flex flex-col gap-2.5">
        <ButtonLink href="/mentors" variant="outline" size="lg">
          Xem danh sách Mentor trước
        </ButtonLink>
        <p className="text-center text-sm text-gray-500">
          Bạn vẫn xem được Mentor khi chưa xác thực, nhưng cần xác thực mới đặt
          được lịch.{' '}
          <Link href="/" className="text-neu-600 hover:underline">
            Về trang chủ
          </Link>
        </p>
      </div>
    </div>
  );
}
