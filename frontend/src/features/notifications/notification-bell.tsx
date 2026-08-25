'use client';

import { Bell, CheckCheck, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { api, type AppNotification } from '@/lib/api';
import { cn } from '@/lib/utils';
import { NOTIFICATION_META, badgeText, timeAgo } from './labels';

/** Số thông báo hiện trong bảng thả xuống. Xem đủ thì sang trang riêng */
const PANEL_SIZE = 6;

/** Nhịp làm mới con số ở chuông, tính bằng mili giây */
const POLL_MS = 60_000;

/**
 * Chuông thông báo ở đầu trang (M-16, BR-77).
 *
 * Con số chưa đọc được làm mới ở ba thời điểm: khi mở trang, mỗi khi chuyển trang,
 * và mỗi 60 giây. Nhịp 60 giây là để lúc demo với hai cửa sổ (một Mentor, một
 * Mentee) thì bên nhận thấy chuông nhảy số mà không phải bấm gì. Đề tài không
 * dùng WebSocket: một lượt gọi đếm mỗi phút là đủ cho quy mô này, mà không phải
 * dựng thêm một tầng kết nối phải tự lo việc kết nối lại khi mạng chập.
 *
 * Lỗi khi đếm bị bỏ qua im lặng có chủ đích — chuông là chức năng phụ, không nên
 * để nó bày lỗi đỏ lên đầu mọi trang khi mạng chập một nhịp.
 */
export function NotificationBell() {
  const { user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [unreadCount, setUnreadCount] = useState(0);
  const [panel, setPanel] = useState<{
    key: string;
    items: AppNotification[];
  } | null>(null);
  const [busy, setBusy] = useState(false);

  // Đóng bảng khi chuyển trang. Điều chỉnh ngay trong lúc render, cùng mẫu đã
  // dùng cho menu người dùng ở site-header.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const count = async () => {
      try {
        const result = await api.unreadNotificationCount();
        if (!cancelled) setUnreadCount(result.unreadCount);
      } catch {
        /* chuông là chức năng phụ, lỗi mạng thì để im */
      }
    };

    void count();
    const timer = setInterval(() => void count(), POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [user, pathname, nonce]);

  const panelKey = `${String(open)}|${nonce}`;
  const loading = open && panel?.key !== panelKey;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    void (async () => {
      try {
        const result = await api.notifications({});
        if (cancelled) return;
        setPanel({ key: panelKey, items: result.items.slice(0, PANEL_SIZE) });
        setUnreadCount(result.unreadCount);
      } catch {
        if (!cancelled) setPanel({ key: panelKey, items: [] });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, panelKey]);

  if (!user) return null;

  /** BR-77 · Mở một thông báo thì đánh dấu đã đọc, rồi đi tới nơi nó trỏ */
  const openNotification = async (notification: AppNotification) => {
    setOpen(false);
    try {
      const result = await api.markNotificationRead(notification.id);
      setUnreadCount(result.unreadCount);
    } catch {
      /* không đánh dấu được thì vẫn cho đi tới, đó mới là việc người dùng cần */
    }
    setNonce((n) => n + 1);
    if (notification.linkUrl) router.push(notification.linkUrl);
  };

  const markAll = async () => {
    setBusy(true);
    try {
      const result = await api.markAllNotificationsRead();
      setUnreadCount(result.unreadCount);
      setNonce((n) => n + 1);
    } catch {
      /* im lặng, người dùng bấm lại được */
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative grid size-9 place-items-center rounded-lg text-neu-100 hover:bg-white/10 hover:text-white"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={
          unreadCount > 0
            ? `Thông báo, ${unreadCount} chưa đọc`
            : 'Thông báo, không có thông báo mới'
        }
      >
        <Bell className="size-5" aria-hidden />
        {unreadCount > 0 && (
          <span
            className="absolute -top-0.5 -right-0.5 grid min-w-4.5 place-items-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-neu-900"
            aria-hidden
          >
            {badgeText(unreadCount)}
          </span>
        )}
      </button>

      {open && (
        <>
          {/* Bấm ra ngoài để đóng. Nút trong suốt phủ toàn trang, nằm dưới bảng */}
          <button
            type="button"
            className="fixed inset-0 z-10 cursor-default"
            aria-label="Đóng bảng thông báo"
            onClick={() => setOpen(false)}
          />

          <div
            role="menu"
            className="absolute right-0 z-20 mt-2 w-[21rem] overflow-hidden rounded-xl border border-gray-200 bg-white text-gray-800 shadow-lg"
          >
            <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
              <p className="text-sm font-semibold">
                Thông báo
                {unreadCount > 0 && (
                  <span className="ml-1.5 font-normal text-gray-500">
                    {unreadCount} chưa đọc
                  </span>
                )}
              </p>

              {unreadCount > 0 && (
                <button
                  onClick={() => void markAll()}
                  disabled={busy}
                  className="inline-flex items-center gap-1 text-xs font-medium text-neu-600 hover:underline disabled:opacity-55"
                >
                  {busy ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  ) : (
                    <CheckCheck className="size-3.5" aria-hidden />
                  )}
                  Đánh dấu tất cả đã đọc
                </button>
              )}
            </div>

            {loading ? (
              <div className="flex justify-center py-10">
                <Loader2 className="size-5 animate-spin text-neu-600" aria-hidden />
              </div>
            ) : !panel || panel.items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-gray-500">
                Bạn chưa có thông báo nào.
              </p>
            ) : (
              <ul className="max-h-96 divide-y divide-gray-100 overflow-y-auto">
                {panel.items.map((item) => {
                  const meta = NOTIFICATION_META[item.type];
                  return (
                    <li key={item.id}>
                      <button
                        role="menuitem"
                        onClick={() => void openNotification(item)}
                        className={cn(
                          'flex w-full gap-3 px-4 py-3 text-left hover:bg-gray-50',
                          !item.isRead && 'bg-neu-50/60',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg',
                            meta.box,
                          )}
                        >
                          <meta.icon className="size-4" aria-hidden />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="flex items-start gap-1.5">
                            <span
                              className={cn(
                                'flex-1 text-sm',
                                item.isRead ? 'text-gray-700' : 'font-semibold text-gray-900',
                              )}
                            >
                              {item.title}
                            </span>
                            {!item.isRead && (
                              <span
                                className="mt-1.5 size-2 shrink-0 rounded-full bg-accent-500"
                                aria-label="Chưa đọc"
                              />
                            )}
                          </span>

                          {item.body && (
                            <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-gray-600">
                              {item.body}
                            </span>
                          )}
                          <span className="mt-1 block text-[11px] text-gray-400">
                            {timeAgo(item.createdAt)}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            <Link
              href="/me/notifications"
              className="block border-t border-gray-100 px-4 py-2.5 text-center text-sm font-medium text-neu-600 hover:bg-gray-50"
              role="menuitem"
            >
              Xem tất cả thông báo
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
