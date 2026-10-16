import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingBlock } from '@/features/admin/admin-ui';
import { AdminSessionsView } from './sessions-view';

export const metadata: Metadata = { title: 'Theo dõi buổi mentoring' };

export default function AdminSessionsPage() {
  return (
    // useSearchParams cần ranh giới Suspense khi dựng trang tĩnh. Bộ lọc ban
    // đầu đến từ A-01, ví dụ ?status=PENDING
    <Suspense fallback={<LoadingBlock />}>
      <AdminSessionsView />
    </Suspense>
  );
}
