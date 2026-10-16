import type { Metadata } from 'next';
import { ApplicationsReview } from './applications-review';

export const metadata: Metadata = { title: 'Duyệt đơn đăng ký Mentor' };

// Yêu cầu đăng nhập và kiểm vai trò Quản trị viên nằm ở `app/admin/layout.tsx`.
export default function AdminApplicationsPage() {
  return <ApplicationsReview />;
}
