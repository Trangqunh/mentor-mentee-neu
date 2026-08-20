import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { ApplicationsReview } from './applications-review';

export const metadata: Metadata = { title: 'Duyệt đơn đăng ký Mentor' };

export default function AdminApplicationsPage() {
  return (
    <RequireAuth>
      <ApplicationsReview />
    </RequireAuth>
  );
}
