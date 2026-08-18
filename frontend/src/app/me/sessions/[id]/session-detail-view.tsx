'use client';

import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { useSessionActions } from '@/features/sessions/use-session-actions';
import { ApiError, api, type SessionItem } from '@/lib/api';
import { SessionCard } from '../session-card';

/**
 * Chi tiết một buổi hẹn.
 *
 * Đây là đích của các thông báo N-02, N-05 và N-06: người dùng bấm vào thông báo
 * thì đến thẳng buổi hẹn được nói tới, thay vì phải tự tìm trong danh sách.
 *
 * Dùng lại đúng thẻ và đúng bộ hành động của trang danh sách. Một buổi hẹn hiển
 * thị giống nhau ở hai chỗ là điều mong muốn, mà viết lại lần nữa thì hai bản sẽ
 * lệch nhau dần.
 */
export function SessionDetailView({ sessionId }: { sessionId: string }) {
  const [reloadToken, setReloadToken] = useState(0);

  // Cùng cách như trang danh sách: suy ra trạng thái đang tải bằng cách so khóa,
  // không đặt state trong effect
  const [loaded, setLoaded] = useState<{ key: string; data: SessionItem } | null>(
    null,
  );
  const [failed, setFailed] = useState<{ key: string; error: ApiError } | null>(
    null,
  );

  const key = `${sessionId}|${reloadToken}`;
  const session = loaded?.data ?? null;
  const error = failed?.key === key ? failed.error : null;
  const loading = loaded?.key !== key && !error;

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const data = await api.sessionDetail(sessionId);
        if (!cancelled) setLoaded({ key, data });
      } catch (err) {
        if (!cancelled) setFailed({ key, error: err as ApiError });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key, sessionId]);

  const reloadQuietly = useCallback(async () => {
    try {
      const data = await api.sessionDetail(sessionId);
      setLoaded({ key, data });
    } catch {
      // Giữ nguyên dữ liệu cũ
    }
  }, [sessionId, key]);

  const { actions, dialogs, flash } = useSessionActions(reloadQuietly);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
        <p className="text-sm text-gray-500">Đang tải buổi hẹn…</p>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Alert tone="error" title="Không mở được buổi hẹn">
          {error?.message ?? 'Không tìm thấy buổi hẹn này.'}
        </Alert>
        <ButtonLink href="/me/sessions" variant="outline" className="mt-6">
          <ArrowLeft className="size-4" aria-hidden />
          Về danh sách lịch hẹn
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-8">
      <Link
        href="/me/sessions"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-neu-600 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Lịch hẹn của tôi
      </Link>

      <h1 className="mt-2 mb-5 text-2xl font-semibold text-gray-900">
        Chi tiết buổi hẹn
      </h1>

      {flash && (
        <Alert tone="success" className="mb-4">
          {flash}
        </Alert>
      )}

      <SessionCard session={session} {...actions} />

      <Button
        variant="ghost"
        size="sm"
        className="mt-4"
        onClick={() => setReloadToken((t) => t + 1)}
      >
        <RefreshCw className="size-4" aria-hidden />
        Tải lại
      </Button>

      {dialogs}
    </div>
  );
}
