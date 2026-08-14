import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { AdminHome } from './admin-home';

export const metadata: Metadata = { title: 'Khu vực quản trị' };

export default function AdminPage() {
  return (
    <RequireAuth>
      <AdminHome />
    </RequireAuth>
  );
}
