'use client';

import {
  FileCheck2,
  FolderCog,
  MessageSquareWarning,
  ShieldAlert,
  Users,
  UsersRound,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { useAuth } from '@/features/auth/auth-context';

/**
 * 6 màn hình quản trị theo mục 3.6 của docs/01-pham-vi-du-an.md.
 *
 * Màn hình nào đã làm thì có `href` và bấm vào được; còn lại hiện mốc dự kiến.
 */
const SCREENS: {
  code: string;
  icon: typeof Users;
  title: string;
  desc: string;
  planned: string;
  href?: string;
}[] = [
  {
    code: 'A-02',
    icon: Users,
    title: 'Quản lý người dùng',
    desc: 'Tìm kiếm, khóa và mở khóa tài khoản, gửi link đặt lại mật khẩu',
    planned: 'Tuần 3, ngày 4',
    href: '/admin/users',
  },
  {
    code: 'A-03',
    icon: UsersRound,
    title: 'Quản lý Mentor',
    desc: 'Tạm ngưng, kích hoạt lại, thu hồi vai trò Mentor',
    planned: 'Tuần 3, ngày 4',
    href: '/admin/mentors',
  },
  {
    code: 'A-07',
    icon: FolderCog,
    title: 'Quản lý danh mục',
    desc: 'Thêm, sửa, ngưng dùng lĩnh vực, kỹ năng, chuyên ngành',
    planned: 'Tuần 3, ngày 4',
    href: '/admin/catalog',
  },
  {
    code: 'A-04',
    icon: FileCheck2,
    title: 'Duyệt đơn đăng ký Mentor',
    desc: 'Xem bản chụp hồ sơ tại thời điểm gửi đơn, duyệt hoặc từ chối',
    planned: 'Tuần 3, ngày 5',
    href: '/admin/applications',
  },
  {
    code: 'A-05',
    icon: MessageSquareWarning,
    title: 'Quản lý đánh giá',
    desc: 'Ẩn đánh giá không phù hợp, không xóa cứng',
    planned: 'Tuần 3, ngày 5',
    href: '/admin/reviews',
  },
  {
    code: 'A-06',
    icon: ShieldAlert,
    title: 'Theo dõi buổi mentoring',
    desc: 'Xem toàn bộ buổi hẹn, hủy khi có vi phạm',
    planned: 'Tuần 3, ngày 5',
    href: '/admin/sessions',
  },
];

export function AdminHome() {
  const { user } = useAuth();
  const isAdmin = user?.roles.includes('ADMIN') ?? false;

  // Chặn ở đây chỉ để người dùng không thấy trang trống rồi tự hỏi vì sao.
  // Dữ liệu thật vẫn do backend bảo vệ bằng RolesGuard.
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <Alert tone="error" title="Bạn không có quyền vào khu vực này">
          Khu vực quản trị chỉ dành cho Quản trị viên. Tài khoản của bạn đang có
          vai trò: {user?.roles.join(', ')}.
        </Alert>
        <ButtonLink href="/" className="mt-6">
          Về trang chủ
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Badge tone="yellow">Quản trị viên</Badge>
      <h1 className="mt-4 text-2xl font-bold text-gray-900">Khu vực quản trị</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-gray-600">
        Quản trị viên có quyền trên <strong>trạng thái</strong>, không có quyền
        trên <strong>nội dung</strong> do người dùng tạo ra. Nghĩa là khóa được
        tài khoản, ẩn được đánh giá, nhưng không sửa nội dung hồ sơ hay nhận xét
        của ai.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {SCREENS.map((s) => (
          <Card key={s.code} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-neu-50 text-neu-700">
                <s.icon className="size-5" aria-hidden />
              </span>
              <Badge tone={s.href ? 'green' : 'neutral'}>{s.code}</Badge>
            </div>
            <h2 className="mt-3.5 font-semibold text-gray-900">{s.title}</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-gray-600">
              {s.desc}
            </p>

            {s.href ? (
              <ButtonLink href={s.href} size="sm" variant="outline" className="mt-3.5">
                Mở màn hình
              </ButtonLink>
            ) : (
              <p className="mt-3 text-xs text-gray-500">Dự kiến: {s.planned}</p>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
