'use client';

import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { api, ApiError } from '@/lib/api';

type State =
  | { kind: 'loading' }
  | { kind: 'success'; message: string }
  | { kind: 'error'; message: string };

/**
 * Trang người dùng đến khi bấm liên kết trong email (UC-02).
 * Token nằm trong địa chỉ: /verify-email?token=...
 */
export function VerifyEmailView() {
  const params = useSearchParams();
  const token = params.get('token');
  const { refreshUser, user } = useAuth();

  // Thiếu token thì biết ngay lúc khởi tạo, không cần chờ effect chạy
  const [state, setState] = useState<State>(() =>
    token
      ? { kind: 'loading' }
      : { kind: 'error', message: 'Liên kết không hợp lệ: thiếu mã xác thực.' },
  );

  // Chặn gọi hai lần khi React chạy effect lần thứ hai ở chế độ phát triển —
  // nếu không thì lần thứ hai sẽ báo lỗi vì token đã bị tiêu ở lần đầu.
  const called = useRef(false);

  useEffect(() => {
    if (!token || called.current) return;
    called.current = true;

    void (async () => {
      try {
        const result = await api.verifyEmail(token);
        setState({ kind: 'success', message: result.message });
        if (user) await refreshUser();
      } catch (e) {
        setState({
          kind: 'error',
          message:
            e instanceof ApiError
              ? e.message
              : 'Không kết nối được tới hệ thống.',
        });
      }
    })();
  }, [token, refreshUser, user]);

  if (state.kind === 'loading') {
    return (
      <div className="flex flex-col items-center py-10 text-center">
        <Loader2 className="size-8 animate-spin text-neu-600" aria-hidden />
        <p className="mt-4 text-[15px] text-gray-600">Đang xác thực email…</p>
      </div>
    );
  }

  if (state.kind === 'success') {
    return (
      <div className="text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-green-50 text-green-600">
          <CheckCircle2 className="size-7" aria-hidden />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-gray-900">
          Xác thực thành công
        </h1>
        <p className="mt-2.5 text-[15px] leading-relaxed text-gray-600">
          {state.message} Bạn đã có thể dùng đầy đủ chức năng của hệ thống, bao
          gồm đặt lịch mentoring.
        </p>

        <div className="mt-7 flex flex-col gap-2.5">
          <ButtonLink href="/mentors" size="lg">
            Tìm Mentor ngay
          </ButtonLink>
          <ButtonLink href="/me/profile" variant="outline" size="lg">
            Hoàn thiện hồ sơ
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-red-50 text-red-600">
        <XCircle className="size-7" aria-hidden />
      </span>
      <h1 className="mt-5 text-2xl font-bold text-gray-900">
        Không xác thực được
      </h1>

      <Alert tone="error" className="mt-5 text-left">
        {state.message}
      </Alert>

      <p className="mt-5 text-sm leading-relaxed text-gray-600">
        Liên kết xác thực chỉ dùng được một lần và hết hiệu lực sau 24 giờ. Nếu
        liên kết đã cũ, hãy yêu cầu gửi lại.
      </p>

      <div className="mt-6 flex flex-col gap-2.5">
        <ButtonLink href="/verify-email/pending" size="lg">
          Yêu cầu gửi lại liên kết
        </ButtonLink>
        <ButtonLink href="/login" variant="ghost" size="lg">
          Về trang đăng nhập
        </ButtonLink>
      </div>
    </div>
  );
}
