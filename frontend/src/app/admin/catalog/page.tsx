import type { Metadata } from 'next';
import { AdminCatalogView } from './catalog-view';

export const metadata: Metadata = { title: 'Quản lý danh mục' };

// Yêu cầu đăng nhập và kiểm vai trò Quản trị viên nằm ở `app/admin/layout.tsx`.
export default function AdminCatalogPage() {
  return <AdminCatalogView />;
}
