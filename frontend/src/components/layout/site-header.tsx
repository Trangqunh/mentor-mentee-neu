'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  GraduationCap,
  LogOut,
  Menu,
  User,
  UserRoundCheck,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/features/auth/auth-context';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';

const NAV = [
  { href: '/mentors', label: 'Tìm Mentor' },
  { href: '/how-it-works', label: 'Cách hoạt động' },
  { href: '/become-mentor', label: 'Trở thành Mentor' },
];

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

  return (
    <header className="sticky top-0 z-40 border-b border-neu-800/20 bg-neu-800 text-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
        {/* Thương hiệu */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <span className="grid size-9 place-items-center rounded-lg bg-white/15">
            <GraduationCap className="size-5" aria-hidden />
          </span>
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
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {loading ? (
            <div
              className="h-9 w-24 animate-pulse rounded-md bg-white/15"
              aria-label="Đang tải"
            />
          ) : user ? (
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
                  <div className="border-b border-gray-100 px-4 pt-1 pb-2.5">
                    <p className="truncate text-sm font-semibold">
                      {user.fullName}
                    </p>
                    <p className="truncate text-xs text-gray-500">{user.email}</p>
                    {!user.emailVerified && (
                      <p className="mt-1.5 text-xs font-medium text-accent-600">
                        Chưa xác thực email
                      </p>
                    )}
                  </div>

                  <Link
                    href="/me/profile"
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-gray-50"
                    role="menuitem"
                  >
                    <User className="size-4 text-gray-400" aria-hidden />
                    Hồ sơ của tôi
                  </Link>

                  {/* Ai cũng vào được: theo BR-14, phải khai xong hồ sơ Mentor
                      mới được gửi đơn xin làm Mentor */}
                  <Link
                    href="/mentor/profile"
                    className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-gray-50"
                    role="menuitem"
                  >
                    <UserRoundCheck className="size-4 text-gray-400" aria-hidden />
                    Hồ sơ Mentor
                  </Link>

                  {user.roles.includes('ADMIN') && (
                    <Link
                      href="/admin"
                      className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-gray-50"
                      role="menuitem"
                    >
                      <GraduationCap className="size-4 text-gray-400" aria-hidden />
                      Khu vực quản trị
                    </Link>
                  )}

                  <button
                    onClick={() => void logout()}
                    className="flex w-full items-center gap-2.5 border-t border-gray-100 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"
                    role="menuitem"
                  >
                    <LogOut className="size-4" aria-hidden />
                    Đăng xuất
                  </button>
                </div>
              )}
            </div>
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
        </nav>
      )}
    </header>
  );
}
