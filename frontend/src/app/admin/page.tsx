import { AdminHome } from './admin-home';

// Tiêu đề lấy mặc định từ `app/admin/layout.tsx` ("Khu vực quản trị"), và yêu
// cầu đăng nhập cùng phép kiểm vai trò cũng nằm ở đó.
export default function AdminPage() {
  return <AdminHome />;
}
