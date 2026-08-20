import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { AdminMentorsView } from './mentors-view';

export const metadata: Metadata = { title: 'Quản lý Mentor' };

export default function AdminMentorsPage() {
  return (
    <RequireAuth>
      <AdminMentorsView />
    </RequireAuth>
  );
}
