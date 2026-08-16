'use client';

import { CalendarX2, Loader2, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/features/auth/auth-context';
import {
  TAB_ORDER,
  emptyTabHint,
  tabLabel,
} from '@/features/sessions/labels';
import { cn } from '@/lib/utils';
import {
  ApiError,
  api,
  type ConfirmSessionInput,
  type SessionItem,
  type SessionList,
  type SessionTab,
  type SessionViewRole,
} from '@/lib/api';
import { ConfirmDialog, RejectDialog } from './respond-dialogs';
import { SessionCard } from './session-card';

/**
 * Lịch hẹn của tôi (M-11, UC-21).
 *
 * MỘT TRANG CHO CẢ HAI VAI. Một người có thể vừa là Mentee vừa là Mentor
 * (BR-02), nên thay vì dựng hai trang gần giống nhau, trang này có công tắc
 * chuyển vai. Backend nhận `role` và trả về dữ liệu tương ứng, kể cả số lượng
 * ở từng tab.
 *
 * Công tắc chỉ hiện với người có vai Mentor. Người chỉ là Mentee thì không cần
 * thấy một lựa chọn không dùng được.
 */
export function SessionsView() {
  const { user } = useAuth();
  const isMentor = user?.roles.includes('MENTOR') ?? false;

  const [role, setRole] = useState<SessionViewRole>('MENTEE');
  const [tab, setTab] = useState<SessionTab>('PENDING');
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);
  const [flash, setFlash] = useState<string | null>(null);

  // Lưu kèm khóa của lượt yêu cầu đã lấy được dữ liệu. Nhờ vậy biết đang tải
  // hay không bằng cách so sánh trong lúc render, thay vì đặt state trong
  // useEffect — cùng cách đã dùng ở trang tìm Mentor.
  const [loaded, setLoaded] = useState<{ key: string; data: SessionList } | null>(
    null,
  );
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(
    null,
  );

  // Hộp thoại đang mở, kèm buổi hẹn liên quan
  const [confirming, setConfirming] = useState<SessionItem | null>(null);
  const [rejecting, setRejecting] = useState<SessionItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const key = `${role}|${tab}|${page}|${reloadToken}`;
  const data = loaded?.data ?? null;
  const error = failed?.key === key ? failed.message : null;
  const loading = loaded?.key !== key && !error;

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const result = await api.mySessions({ role, tab, page });
        if (!cancelled) setLoaded({ key, data: result });
      } catch (err) {
        if (!cancelled) {
          setFailed({ key, message: (err as ApiError).message });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key, role, tab, page]);

  /**
   * Lấy lại dữ liệu mà không hiện lại trạng thái đang tải.
   *
   * Dùng sau khi Mentor xác nhận hoặc từ chối: danh sách cần đổi ngay nhưng
   * nháy một vòng "Đang tải…" ở giữa làm người dùng mất mạch.
   */
  const reloadQuietly = useCallback(async () => {
    try {
      const result = await api.mySessions({ role, tab, page });
      setLoaded({ key, data: result });
    } catch {
      // Giữ nguyên dữ liệu cũ: thà hơi cũ còn hơn màn hình trống
    }
  }, [role, tab, page, key]);

  const switchRole = (next: SessionViewRole) => {
    setRole(next);
    setTab('PENDING');
    setPage(1);
    setFlash(null);
  };

  const switchTab = (next: SessionTab) => {
    setTab(next);
    setPage(1);
    setFlash(null);
  };

  // --- Hai hành động của Mentor -------------------------------------------

  const confirmSession = async (input: ConfirmSessionInput) => {
    if (!confirming) return;
    setBusy(true);
    setDialogError(null);
    try {
      await api.confirmSession(confirming.id, input);
      setConfirming(null);
      setFlash(
        `Đã xác nhận buổi với ${confirming.party.fullName}. Buổi hẹn đã chuyển sang tab Sắp tới.`,
      );
      await reloadQuietly();
    } catch (err) {
      const e = err as ApiError;
      setDialogError(e.message);

      // 409 nghĩa là yêu cầu vừa đổi trạng thái: mentee hủy, hoặc vừa hết hạn.
      // Làm mới danh sách để Mentor thấy tình trạng thật thay vì bấm lại vô ích
      // (ngoại lệ E1, E2 của UC-17).
      if (e.status === 409) {
        setConfirming(null);
        await reloadQuietly();
      }
    } finally {
      setBusy(false);
    }
  };

  const rejectSession = async (reason: string) => {
    if (!rejecting) return;
    setBusy(true);
    setDialogError(null);
    try {
      await api.rejectSession(rejecting.id, reason);
      setRejecting(null);
      setFlash(`Đã gửi phản hồi cho ${rejecting.party.fullName}.`);
      await reloadQuietly();
    } catch (err) {
      const e = err as ApiError;
      setDialogError(e.message);
      if (e.status === 409) {
        setRejecting(null);
        await reloadQuietly();
      }
    } finally {
      setBusy(false);
    }
  };

  // --- Vẽ ------------------------------------------------------------------

  const counts = data?.counts;
  const countOf = (t: SessionTab) =>
    counts
      ? t === 'PENDING'
        ? counts.pending
        : t === 'UPCOMING'
          ? counts.upcoming
          : t === 'TO_REVIEW'
            ? counts.toReview
            : counts.past
      : 0;

  return (
    <div className="mx-auto max-w-3xl py-6 sm:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            Lịch hẹn của tôi
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {role === 'MENTOR'
              ? 'Các yêu cầu và buổi mentoring bạn nhận với vai Mentor.'
              : 'Các buổi mentoring bạn đã đặt với vai Mentee.'}
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setReloadToken((t) => t + 1)}
          disabled={loading}
        >
          <RefreshCw className={cn('size-4', loading && 'animate-spin')} aria-hidden />
          Làm mới
        </Button>
      </div>

      {/* --- Chuyển vai (BR-02) ------------------------------------------ */}
      {isMentor && (
        <div
          className="mt-5 inline-flex rounded-lg border border-gray-200 bg-gray-50 p-1"
          role="tablist"
          aria-label="Xem với vai"
        >
          {(['MENTEE', 'MENTOR'] as const).map((r) => (
            <button
              key={r}
              role="tab"
              aria-selected={role === r}
              onClick={() => switchRole(r)}
              className={cn(
                'rounded-md px-4 py-1.5 text-sm font-medium transition-colors',
                role === r
                  ? 'bg-white text-neu-700 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900',
              )}
            >
              {r === 'MENTEE' ? 'Tôi là Mentee' : 'Tôi là Mentor'}
            </button>
          ))}
        </div>
      )}

      {/* --- 4 tab ------------------------------------------------------- */}
      <div
        className="mt-5 flex gap-1 overflow-x-auto border-b border-gray-200"
        role="tablist"
        aria-label="Trạng thái buổi hẹn"
      >
        {TAB_ORDER.map((t) => {
          const active = tab === t;
          const n = countOf(t);

          return (
            <button
              key={t}
              role="tab"
              aria-selected={active}
              onClick={() => switchTab(t)}
              className={cn(
                '-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors',
                active
                  ? 'border-neu-600 text-neu-700'
                  : 'border-transparent text-gray-500 hover:text-gray-800',
              )}
            >
              {tabLabel(t, role)}
              {n > 0 && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[11px] font-semibold',
                    active ? 'bg-neu-100 text-neu-700' : 'bg-gray-100 text-gray-600',
                  )}
                >
                  {n}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* --- Nội dung ---------------------------------------------------- */}
      <div className="mt-5 space-y-4">
        {flash && <Alert tone="success">{flash}</Alert>}
        {error && <Alert tone="error">{error}</Alert>}

        {loading ? (
          <div className="flex flex-col items-center gap-3 py-16">
            <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
            <p className="text-sm text-gray-500">Đang tải…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <Card className="px-6 py-14 text-center">
            <CalendarX2 className="mx-auto size-9 text-gray-300" aria-hidden />
            <p className="mt-3 text-sm text-gray-600">
              {emptyTabHint(tab, role)}
            </p>
            {role === 'MENTEE' && (tab === 'PENDING' || tab === 'UPCOMING') && (
              <ButtonLink href="/mentors" variant="outline" className="mt-5">
                Tìm Mentor để đặt lịch
              </ButtonLink>
            )}
          </Card>
        ) : (
          <>
            {data.items.map((session) => (
              <SessionCard
                key={session.id}
                session={session}
                onConfirm={setConfirming}
                onReject={setRejecting}
              />
            ))}

            {data.totalPages > 1 && (
              <nav
                className="flex items-center justify-center gap-3 pt-2"
                aria-label="Phân trang"
              >
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Trang trước
                </Button>
                <span className="text-sm text-gray-600">
                  Trang {data.page} / {data.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Trang sau
                </Button>
              </nav>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        // `key` theo mã buổi hẹn: mở hộp thoại cho buổi khác thì các ô nhập được
        // dựng lại từ đầu, không còn giữ nội dung của buổi trước
        key={`confirm-${confirming?.id ?? 'none'}`}
        session={confirming}
        busy={busy}
        error={dialogError}
        onClose={() => {
          setConfirming(null);
          setDialogError(null);
        }}
        onSubmit={(input) => void confirmSession(input)}
      />

      <RejectDialog
        key={`reject-${rejecting?.id ?? 'none'}`}
        session={rejecting}
        busy={busy}
        error={dialogError}
        onClose={() => {
          setRejecting(null);
          setDialogError(null);
        }}
        onSubmit={(reason) => void rejectSession(reason)}
      />
    </div>
  );
}
