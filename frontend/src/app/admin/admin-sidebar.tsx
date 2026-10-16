'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ADMIN_NAV, ADMIN_NAV_ITEMS } from '@/features/admin/admin-nav';
import { cn } from '@/lib/utils';

/**
 * Cột danh mục của khu vực quản trị.
 *
 * Thay cho cách cũ: trang `/admin` là một lưới thẻ, bấm vào một thẻ là đi hẳn
 * sang màn hình đó, và muốn sang màn hình khác thì phải bấm "Khu vực quản trị"
 * để quay về lưới rồi chọn lại. Mỗi lần đổi màn hình mất hai lần bấm, và trong
 * suốt lúc làm việc người dùng không thấy mình đang ở đâu trong bảy màn hình.
 *
 * MÀN HÌNH HẸP: cột biến thành một dải cuộn ngang đặt trên phần nội dung. Chọn
 * cách này thay vì ngăn kéo trượt ra vì nó không cần state, không cần bẫy tiêu
 * điểm, không cần xử lý phím Esc — và quan trọng hơn: cả bảy mục vẫn hiện ra,
 * người dùng không phải mở gì mới biết có những màn hình nào.
 */
export function AdminSidebar() {
  const pathname = usePathname();

  // `/admin` là tiền tố của sáu đường dẫn còn lại nên phải so khớp chính xác,
  // không dùng startsWith — nếu không thì Bảng điều khiển sáng ở mọi màn hình.
  const isActive = (href: string) =>
    href === '/admin' ? pathname === '/admin' : pathname.startsWith(href);

  return (
    <>
      {/* --- Cột dọc, từ lg trở lên --- */}
      <nav
        className="hidden w-56 shrink-0 lg:block"
        aria-label="Màn hình quản trị"
      >
        <div className="sticky top-20 space-y-5">
          {ADMIN_NAV.map((group, index) => (
            <div key={group.label ?? `group-${index}`}>
              {group.label && (
                <p className="px-3 pb-1.5 text-[11px] font-semibold tracking-wide text-gray-400 uppercase">
                  {group.label}
                </p>
              )}

              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'flex items-start gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors',
                          active
                            ? 'bg-neu-50 font-semibold text-neu-700'
                            : 'text-gray-700 hover:bg-gray-50 hover:text-neu-700',
                        )}
                      >
                        <item.icon
                          className={cn(
                            'mt-0.5 size-4 shrink-0',
                            active ? 'text-neu-600' : 'text-gray-400',
                          )}
                          aria-hidden
                        />
                        <span className="min-w-0 leading-snug">
                          {item.title}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      {/* --- Dải cuộn ngang, dưới lg --- */}
      <nav
        className="-mx-4 mb-6 overflow-x-auto border-b border-gray-200 px-4 lg:hidden"
        aria-label="Màn hình quản trị"
      >
        <ul className="flex w-max gap-1 pb-2">
          {ADMIN_NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm whitespace-nowrap transition-colors',
                    active
                      ? 'bg-neu-50 font-semibold text-neu-700'
                      : 'text-gray-600 hover:bg-gray-50',
                  )}
                >
                  <item.icon
                    className={cn(
                      'size-4',
                      active ? 'text-neu-600' : 'text-gray-400',
                    )}
                    aria-hidden
                  />
                  {item.title}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
