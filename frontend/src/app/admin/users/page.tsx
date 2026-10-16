import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingBlock } from '@/features/admin/admin-ui';
import { AdminUsersView } from './users-view';

export const metadata: Metadata = { title: 'Quản lý người dùng' };

// Yêu cầu đăng nhập và kiểm vai trò Quản trị viên nằm ở `app/admin/layout.tsx`,
// dùng chung cho cả bảy màn hình.
export default function AdminUsersPage() {
  return (
    // Màn hình đọc bộ lọc ban đầu từ query string (A-01 dẫn sang kèm
    // ?status=LOCKED), và useSearchParams cần một ranh giới Suspense khi
    // Next.js dựng trang tĩnh — cùng mẫu với trang đăng nhập.
    <Suspense fallback={<LoadingBlock />}>
      <AdminUsersView />
    </Suspense>
  );
}
