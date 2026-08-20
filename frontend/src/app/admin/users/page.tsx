import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { AdminUsersView } from './users-view';

export const metadata: Metadata = { title: 'Quản lý người dùng' };

export default function AdminUsersPage() {
  return (
    <RequireAuth>
      <AdminUsersView />
    </RequireAuth>
  );
}
