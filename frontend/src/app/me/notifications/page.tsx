import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { NotificationsView } from './notifications-view';

export const metadata: Metadata = { title: 'Thông báo' };

export default function NotificationsPage() {
  return (
    <RequireAuth>
      <NotificationsView />
    </RequireAuth>
  );
}
