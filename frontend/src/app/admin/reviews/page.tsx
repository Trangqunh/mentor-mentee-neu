import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { AdminReviewsView } from './reviews-view';

export const metadata: Metadata = { title: 'Quản lý đánh giá' };

export default function AdminReviewsPage() {
  return (
    <RequireAuth>
      <AdminReviewsView />
    </RequireAuth>
  );
}
