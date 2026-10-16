'use client';

import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import type { ReactNode } from 'react';

/**
 * Chặn người không phải Quản trị viên cho CẢ khu vực quản trị.
 *
 * Trước đây phép kiểm này bị khai lại ở bảy chỗ: `AdminShell` dùng chung cho năm
 * màn hình, cộng hai bản viết tay ở trang `/admin` và màn hình duyệt đơn. Bảy bản
 * sao của cùng một phép kiểm là bảy cơ hội để một màn hình mới quên mất nó.
 *
 * Đây là lớp bảo vệ về TRẢI NGHIỆM, không phải bảo mật: nó chỉ để người dùng
 * không thấy một trang trống rồi tự hỏi vì sao. Dữ liệu thật do `RolesGuard` ở
 * backend bảo vệ, và mọi endpoint `/admin/*` đều mang `@Roles('ADMIN')`.
 *
 * Việc kiểm "đã đăng nhập chưa" là của `RequireAuth` ở lớp ngoài, nên đến đây
 * thì `user` chắc chắn đã có.
 */
export function AdminGuard({ children }: { children: ReactNode }) {
  const { user } = useAuth();

  if (!user?.roles.includes('ADMIN')) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <Alert tone="error" title="Bạn không có quyền vào khu vực này">
          Khu vực quản trị chỉ dành cho Quản trị viên. Tài khoản của bạn đang có
          vai trò: {user?.roles.join(', ')}.
        </Alert>
        <ButtonLink href="/" className="mt-6">
          Về trang chủ
        </ButtonLink>
      </div>
    );
  }

  return <>{children}</>;
}
