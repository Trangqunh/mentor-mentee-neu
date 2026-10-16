import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingBlock } from '@/features/admin/admin-ui';
import { AdminMentorsView } from './mentors-view';

export const metadata: Metadata = { title: 'Quản lý Mentor' };

export default function AdminMentorsPage() {
  return (
    // useSearchParams cần ranh giới Suspense khi dựng trang tĩnh. Bộ lọc ban
    // đầu đến từ A-01, ví dụ ?status=SUSPENDED
    <Suspense fallback={<LoadingBlock />}>
      <AdminMentorsView />
    </Suspense>
  );
}
