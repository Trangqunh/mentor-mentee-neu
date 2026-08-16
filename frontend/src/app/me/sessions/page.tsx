import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { SessionsView } from './sessions-view';

export const metadata: Metadata = { title: 'Lịch hẹn của tôi' };

export default function MySessionsPage() {
  return (
    <RequireAuth>
      <SessionsView />
    </RequireAuth>
  );
}
