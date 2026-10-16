import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { RequireAuth } from '@/features/auth/require-auth';
import { AdminGuard } from './admin-guard';
import { AdminSidebar } from './admin-sidebar';

export const metadata: Metadata = {
  // Mỗi trang con tự đặt `title` riêng, mục này chỉ là hậu tố chung
  title: { default: 'Khu vực quản trị', template: '%s · Quản trị' },
};

/**
 * Khung chung của khu vực quản trị (M-15).
 *
 * Gom ba thứ mà trước đây bảy trang con mỗi trang tự lo: yêu cầu đăng nhập, kiểm
 * vai trò Quản trị viên, và khung trang. Nhờ vậy một màn hình quản trị mới chỉ
 * cần viết phần nội dung của nó.
 *
 * Thứ tự hai lớp bọc có ý nghĩa: `RequireAuth` chạy trước để người CHƯA ĐĂNG NHẬP
 * được chuyển sang trang đăng nhập kèm đường về, còn `AdminGuard` chỉ dành cho
 * người đã đăng nhập mà KHÔNG có quyền — hai tình huống khác nhau cần hai cách
 * xử lý khác nhau. Đảo lại thì khách chưa đăng nhập sẽ nhận câu "bạn không có
 * quyền" thay vì được mời đăng nhập.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth>
      <AdminGuard>
        <div className="mx-auto max-w-6xl px-4 py-8 lg:py-10">
          {/* Xếp dọc trên màn hình hẹp: ở đó `AdminSidebar` dựng một dải cuộn
              ngang thay cho cột, và dải đó phải nằm TRÊN phần nội dung chứ không
              nằm cạnh. Từ lg mới chuyển thành hai cột. */}
          <div className="flex flex-col lg:flex-row lg:gap-8">
            <AdminSidebar />
            {/* `min-w-0` là bắt buộc: thiếu nó thì một bảng hoặc một chuỗi dài
                trong phần nội dung sẽ đẩy giãn cột flex và cột danh mục bị bóp
                lại */}
            <div className="min-w-0 flex-1">{children}</div>
          </div>
        </div>
      </AdminGuard>
    </RequireAuth>
  );
}
