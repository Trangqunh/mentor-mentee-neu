import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingBlock } from '@/features/admin/admin-ui';
import { AdminReviewsView } from './reviews-view';

export const metadata: Metadata = { title: 'Quản lý đánh giá' };

export default function AdminReviewsPage() {
  return (
    // useSearchParams cần ranh giới Suspense khi dựng trang tĩnh. Bộ lọc ban
    // đầu đến từ A-01, ví dụ ?hidden=hidden
    <Suspense fallback={<LoadingBlock />}>
      <AdminReviewsView />
    </Suspense>
  );
}
