'use client';

import { Bell, CheckCheck, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { NOTIFICATION_META, timeAgo } from '@/features/notifications/labels';
import {
  ApiError,
  api,
  type AppNotification,
  type NotificationList,
} from '@/lib/api';
import { cn, formatDateTime } from '@/lib/utils';

/**
 * UC-32 · Trang thông báo đầy đủ (M-16).
 *
 * Bảng thả xuống ở chuông chỉ hiện 6 thông báo gần nhất, vừa đủ để xử lý việc
 * đang tới. Trang này là chỗ xem lại cả lịch sử, có phân trang 20 mỗi trang
 * (BR-80) và bộ lọc chưa đọc.
 *
 * Cùng cách tải dữ liệu như các màn hình khác trong dự án: lưu kèm khóa của lượt
 * tải rồi **suy ra** trạng thái đang tải, thay vì gọi `setState` trong thân effect.
 */
export function NotificationsView() {
  const router = useRouter();

  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [reloadToken, setReloadToken] = useState(0);

  const [loaded, setLoaded] = useState<{ key: string; data: NotificationList } | null>(
    null,
  );
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  const key = `${String(unreadOnly)}|${page}|${reloadToken}`;
  const data = loaded?.data ?? null;
  const error = failed?.key === key ? failed.message : null;
  const loading = loaded?.key !== key && error === null;

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const result = await api.notifications({
          page,
          unreadOnly: unreadOnly || undefined,
        });
        if (!cancelled) setLoaded({ key, data: result });
      } catch (err) {
        if (!cancelled) setFailed({ key, message: (err as ApiError).message });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key, page, unreadOnly]);

  const reload = useCallback(() => setReloadToken((t) => t + 1), []);

  /** BR-77 · Mở một thông báo thì đánh dấu đã đọc, rồi đi tới nơi nó trỏ */
  const open = async (notification: AppNotification) => {
    try {
      await api.markNotificationRead(notification.id);
    } catch {
      /* không đánh dấu được thì vẫn cho đi tới, đó mới là việc người dùng cần */
    }
    if (notification.linkUrl) {
      router.push(notification.linkUrl);
    } else {
      reload();
    }
  };

  const markAll = async () => {
    setBusy(true);
    try {
      await api.markAllNotificationsRead();
      reload();
    } catch (err) {
      setFailed({ key, message: (err as ApiError).message });
    } finally {
      setBusy(false);
    }
  };

  const changePage = (next: number) => {
    setPage(next);
    // Đọc thông báo cũ thì cuộn lại đầu danh sách, khỏi phải tự kéo lên
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Thông báo</h1>
          <p className="mt-1 text-sm text-gray-600">
            {data
              ? data.unreadCount > 0
                ? `${data.unreadCount} thông báo chưa đọc`
                : 'Bạn đã đọc hết thông báo.'
              : ' '}
          </p>
        </div>

        {(data?.unreadCount ?? 0) > 0 && (
          <Button variant="outline" size="sm" disabled={busy} onClick={() => void markAll()}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <CheckCheck className="size-4" aria-hidden />
            )}
            Đánh dấu tất cả đã đọc
          </Button>
        )}
      </div>

      {/* --- Hai tab lọc ------------------------------------------------- */}
      <div
        className="mt-5 flex gap-1 border-b border-gray-200"
        role="tablist"
        aria-label="Bộ lọc thông báo"
      >
        {[
          { value: false, label: 'Tất cả' },
          { value: true, label: 'Chưa đọc' },
        ].map((tab) => {
          const active = unreadOnly === tab.value;
          return (
            <button
              key={tab.label}
              role="tab"
              aria-selected={active}
              onClick={() => {
                setUnreadOnly(tab.value);
                setPage(1);
              }}
              className={cn(
                '-mb-px flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors',
                active
                  ? 'border-neu-600 text-neu-700'
                  : 'border-transparent text-gray-500 hover:text-gray-800',
              )}
            >
              {tab.label}
              {tab.value && (data?.unreadCount ?? 0) > 0 && (
                <span className="rounded-full bg-accent-100 px-1.5 py-0.5 text-[11px] font-semibold text-accent-600">
                  {data?.unreadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-5 space-y-4">
        {error && <Alert tone="error">{error}</Alert>}

        {loading ? (
          <div className="flex flex-col items-center gap-3 py-16">
            <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
            <p className="text-sm text-gray-500">Đang tải…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <Card className="px-6 py-14 text-center">
            <Bell className="mx-auto size-9 text-gray-300" aria-hidden />
            <p className="mt-3 text-sm text-gray-600">
              {unreadOnly
                ? 'Không còn thông báo nào chưa đọc.'
                : 'Bạn chưa có thông báo nào. Khi có yêu cầu mentoring, lịch hẹn được xác nhận hay buổi hẹn hoàn thành, thông báo sẽ hiện ở đây.'}
            </p>
          </Card>
        ) : (
          <>
            <Card className="divide-y divide-gray-100 overflow-hidden">
              {data.items.map((item) => {
                const meta = NOTIFICATION_META[item.type];
                return (
                  <button
                    key={item.id}
                    onClick={() => void open(item)}
                    className={cn(
                      'flex w-full gap-3 px-4 py-3.5 text-left hover:bg-gray-50',
                      !item.isRead && 'bg-neu-50/60',
                    )}
                  >
                    <span
                      className={cn(
                        'mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg',
                        meta.box,
                      )}
                    >
                      <meta.icon className="size-4.5" aria-hidden />
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-start gap-2">
                        <span
                          className={cn(
                            'flex-1 text-[15px]',
                            item.isRead
                              ? 'text-gray-800'
                              : 'font-semibold text-gray-900',
                          )}
                        >
                          {item.title}
                        </span>
                        {!item.isRead && (
                          <span
                            className="mt-2 size-2 shrink-0 rounded-full bg-accent-500"
                            aria-label="Chưa đọc"
                          />
                        )}
                      </span>

                      {item.body && (
                        <span className="mt-1 block text-sm leading-relaxed text-gray-600">
                          {item.body}
                        </span>
                      )}

                      <span className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-400">
                        <span className="font-medium text-gray-500">
                          {meta.label}
                        </span>
                        <span aria-hidden>·</span>
                        <span title={formatDateTime(item.createdAt)}>
                          {timeAgo(item.createdAt)}
                        </span>
                      </span>
                    </span>
                  </button>
                );
              })}
            </Card>

            {data.totalPages > 1 ? (
              <div className="flex items-center justify-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page <= 1}
                  onClick={() => changePage(data.page - 1)}
                >
                  <ChevronLeft className="size-4" aria-hidden />
                  Mới hơn
                </Button>
                <span className="text-xs text-gray-500">
                  Trang {data.page}/{data.totalPages} · {data.total} thông báo
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page >= data.totalPages}
                  onClick={() => changePage(data.page + 1)}
                >
                  Cũ hơn
                  <ChevronRight className="size-4" aria-hidden />
                </Button>
              </div>
            ) : (
              <p className="text-center text-xs text-gray-500">
                Tổng {data.total} thông báo
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
