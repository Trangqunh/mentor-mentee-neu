import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { AdminCatalogView } from './catalog-view';

export const metadata: Metadata = { title: 'Quản lý danh mục' };

export default function AdminCatalogPage() {
  return (
    <RequireAuth>
      <AdminCatalogView />
    </RequireAuth>
  );
}
