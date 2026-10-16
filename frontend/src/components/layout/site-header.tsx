'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  CalendarCheck,
  CalendarClock,
  ChevronDown,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  UserRoundCheck,
  X,
} from 'lucide-react';
import { useState, type ComponentType, type ReactNode } from 'react';
import type { ApiUser } from '@/lib/api';
import { useAuth } from '@/features/auth/auth-context';
import { NotificationBell } from '@/features/notifications/notification-bell';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { BrandLogo } from './brand-logo';

/**
 * "Cách hoạt động" neo vào mục ở trang chủ thay vì có trang riêng — xem ghi chú
 * ở `app/page.tsx`. Vì vậy nó không bao giờ được tô sáng là mục đang xem, và điều
 * đó đúng: người dùng vẫn đang ở trang chủ.
 */
const NAV = [
  { href: '/mentors', label: 'Tìm Mentor' },
  { href: '/#cach-hoat-dong', label: 'Cách hoạt động' },
  { href: '/become-mentor', label: 'Trở thành Mentor' },
];

type Role = ApiUser['roles'][number];

const ROLE_LABELS: Record<Role, string> = {
  MENTEE: 'Mentee',
  MENTOR: 'Mentor',
  ADMIN: 'Quản trị viên',
};

const ROLE_STYLES: Record<Role, string> = {
  MENTEE: 'bg-neu-100 text-neu-700',
  MENTOR: 'bg-green-100 text-green-700',
  ADMIN: 'bg-accent-100 text-accent-600',
};

/** Nhãn nhóm trong menu, giúp phân biệt khu vực của từng vai trò */
function MenuSection({ label }: { label: string }) {
  return (
    <p className="px-4 pt-2.5 pb-1 text-[11px] font-semibold tracking-wide text-gray-400 uppercase">
      {label}
    </p>
  );
}

function MenuLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: ComponentType<{ className?: string }>;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-gray-50"
      role="menuitem"
    >
      <Icon className="size-4 text-gray-400" aria-hidden />
      {children}
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // Đóng menu khi chuyển trang. Điều chỉnh ngay trong lúc render thay vì dùng
  // useEffect — đây là mẫu React khuyến nghị cho việc đặt lại state theo props,
  // và tránh một lượt render thừa với menu vẫn còn mở.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobileOpen(false);
    setMenuOpen(false);
  }

  const isMentor = user?.roles.includes('MENTOR') ?? false;
  const isAdmin = user?.roles.includes('ADMIN') ?? false;

  // Viền dưới dùng màu trắng mờ chứ không phải một sắc xanh khác: trước đây viền
  // là `neu-800/20` trên nền `neu-800` nên không nhìn thấy gì, thanh điều hướng
  // và phần bên dưới dính liền thành một khối.
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-neu-800 text-white shadow-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        {/* Thương hiệu */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          {/* Nền thanh điều hướng là xanh đậm nên con dấu cần đĩa trắng phía sau */}
          <BrandLogo size={38} onWhite priority />
          <span className="leading-tight">
            <span className="block text-[15px] font-bold tracking-tight">
              NEU Mentor
            </span>
            <span className="hidden text-[11px] text-neu-100 sm:block">
              Kết nối Mentor – Mentee
            </span>
          </span>
        </Link>

        {/* Điều hướng chính */}
        <nav className="ml-4 hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                pathname.startsWith(item.href)
                  ? 'bg-white/15 text-white'
                  : 'text-neu-100 hover:bg-white/10 hover:text-white',
              )}
            >
              {item.label}
            </Link>
          ))}

          {/* Lối vào khu vực quản trị (M-15).
              Vẫn giữ mục tương ứng trong menu người dùng vì menu đó nhóm theo
              vai (Mentee / Mentor / Quản trị), nhưng đây là nơi Admin dùng nhiều
              nhất nên không nên nằm sâu sau hai lần bấm.

              Thanh điều hướng đổi theo vai không phải ngoại lệ: mục "Trở thành
              Mentor" cũng ẩn với người đã là Mentor (BR-69).

              Có vạch phân cách và icon để không bị đọc lẫn vào ba mục bên trái —
              những mục đó hướng tới sinh viên, còn đây là chuyển sang chế độ
              làm việc khác. */}
          {isAdmin && (
            <>
              {/* Vạch tách rời chứ không phải viền của chính mục: viền trái sẽ
                  dính vào nền tô sáng khi mục đang được xem. */}
              <span className="mx-1 h-5 w-px bg-white/20" aria-hidden />
              <Link
                href="/admin"
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  pathname.startsWith('/admin')
                    ? 'bg-white/15 text-white'
                    : 'text-neu-100 hover:bg-white/10 hover:text-white',
                )}
              >
                <ShieldCheck className="size-4" aria-hidden />
                Quản trị
              </Link>
            </>
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {loading ? (
            <div
              className="h-9 w-24 animate-pulse rounded-md bg-white/15"
              aria-label="Đang tải"
            />
          ) : user ? (
            <>
              {/* Chuông thông báo (M-16, BR-77) — chỉ hiện khi đã đăng nhập */}
              <NotificationBell />

              <div className="relative">
              <button
                onClick={() => setMenuOpen((v) => !v)}
                className="flex items-center gap-2 rounded-lg py-1.5 pr-2 pl-1.5 text-sm hover:bg-white/10"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
              >
                <Avatar
                  src={user.avatarUrl}
                  name={user.fullName}
                  size="sm"
                  className="bg-accent-500 text-neu-900"
                />
                <span className="hidden max-w-32 truncate sm:block">
                  {user.fullName}
                </span>
                <ChevronDown className="size-4 text-neu-100" aria-hidden />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border border-gray-200 bg-white py-1.5 text-gray-800 shadow-lg"
                >
                  {/* Đầu menu: bạn là ai, và đang có những vai trò nào */}
                  <div className="border-b border-gray-100 px-4 pt-1 pb-3">
                    <p className="truncate text-sm font-semibold">
                      {user.fullName}
                    </p>
                    <p className="truncate text-xs text-gray-500">{user.email}</p>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {user.roles.map((role) => (
                        <span
                          key={role}
                          className={cn(
                            'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                            ROLE_STYLES[role],
                          )}
                        >
                          {ROLE_LABELS[role]}
                        </span>
                      ))}
                    </div>

                    {!user.emailVerified && (
                      <p className="mt-2 text-xs font-medium text-accent-600">
                        Chưa xác thực email
                      </p>
                    )}
                  </div>

                  {/* Khu vực Mentee — ai đăng nhập cũng có.
                      Lịch hẹn dùng chung cho cả hai vai nên đặt ở đây, trong
                      trang có công tắc chuyển vai (BR-02). */}
                  <MenuSection label="Mentee" />
                  <MenuLink href="/me/profile" icon={User}>
                    Hồ sơ của tôi
                  </MenuLink>
                  <MenuLink href="/me/sessions" icon={CalendarCheck}>
                    Lịch hẹn của tôi
                  </MenuLink>

                  {/* Khu vực Mentor.
                      Chưa được duyệt làm Mentor thì vẫn vào được trang hồ sơ,
                      vì theo BR-14 phải khai xong hồ sơ mới được gửi đơn. */}
                  <MenuSection
                    label={isMentor ? 'Mentor' : 'Trở thành Mentor'}
                  />
                  <MenuLink href="/mentor/profile" icon={UserRoundCheck}>
                    Hồ sơ Mentor
                    {!isMentor && (
                      <span className="ml-auto text-[11px] text-gray-400">
                        bản nháp
                      </span>
                    )}
                  </MenuLink>
                  <MenuLink href="/mentor/availability" icon={CalendarClock}>
                    Lịch nhận hẹn
                  </MenuLink>

                  {isAdmin && (
                    <>
                      <MenuSection label="Quản trị" />
                      <MenuLink href="/admin" icon={ShieldCheck}>
                        Khu vực quản trị
                      </MenuLink>
                    </>
                  )}

                  <button
                    onClick={() => void logout()}
                    className="mt-1 flex w-full items-center gap-2.5 border-t border-gray-100 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"
                    role="menuitem"
                  >
                    <LogOut className="size-4" aria-hidden />
                    Đăng xuất
                  </button>
                </div>
              )}
              </div>
            </>
          ) : (
            <>
              <ButtonLink
                href="/login"
                size="sm"
                variant="ghost"
                className="text-white hover:bg-white/10"
              >
                Đăng nhập
              </ButtonLink>
              <ButtonLink
                href="/register"
                size="sm"
                className="bg-white text-neu-700 hover:bg-neu-50"
              >
                Đăng ký
              </ButtonLink>
            </>
          )}

          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="grid size-9 place-items-center rounded-md hover:bg-white/10 md:hidden"
            aria-label="Mở menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <X className="size-5" aria-hidden />
            ) : (
              <Menu className="size-5" aria-hidden />
            )}
          </button>
        </div>
      </div>

      {/* Điều hướng trên điện thoại */}
      {mobileOpen && (
        <nav className="border-t border-white/10 bg-neu-800 px-4 pb-3 md:hidden">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="block rounded-md px-3 py-2.5 text-sm font-medium text-neu-100 hover:bg-white/10 hover:text-white"
            >
              {item.label}
            </Link>
          ))}

          {/* Cùng lối vào như bản desktop. Ở đây dùng viền trên thay cho vạch
              dọc vì các mục xếp theo chiều dọc. */}
          {isAdmin && (
            <Link
              href="/admin"
              className={cn(
                'mt-1 flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                'border-t border-white/10 pt-3',
                pathname.startsWith('/admin')
                  ? 'text-white'
                  : 'text-neu-100 hover:bg-white/10 hover:text-white',
              )}
            >
              <ShieldCheck className="size-4" aria-hidden />
              Quản trị
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
