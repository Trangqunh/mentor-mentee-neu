'use client';

import { Loader2 } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useAuth } from './auth-context';

/**
 * Bọc các trang yêu cầu đăng nhập.
 *
 * Chưa đăng nhập thì chuyển sang /login kèm tham số `next`, để sau khi đăng
 * nhập người dùng quay lại đúng trang đang muốn xem.
 *
 * Đây là lớp bảo vệ về trải nghiệm, không phải về bảo mật — dữ liệu thật vẫn
 * do backend bảo vệ bằng JwtAuthGuard. Chặn ở frontend chỉ để người dùng không
 * thấy một trang trống rồi tự hỏi vì sao.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [loading, user, router, pathname]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
        <p className="text-sm text-gray-500">Đang tải…</p>
      </div>
    );
  }

  return <>{children}</>;
}
