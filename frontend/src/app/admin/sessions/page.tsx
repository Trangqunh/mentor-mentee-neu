import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { AdminSessionsView } from './sessions-view';

export const metadata: Metadata = { title: 'Theo dõi buổi mentoring' };

export default function AdminSessionsPage() {
  return (
    <RequireAuth>
      <AdminSessionsView />
    </RequireAuth>
  );
}
