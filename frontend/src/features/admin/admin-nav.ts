import {
  FileCheck2,
  FolderCog,
  LayoutDashboard,
  MessageSquareWarning,
  ShieldAlert,
  Users,
  UsersRound,
} from 'lucide-react';
import type { ComponentType } from 'react';

/**
 * Bảy màn hình quản trị của M-15, theo mục 3.6 của docs/01-pham-vi-du-an.md.
 *
 * Khai một lần ở đây vì cột danh mục bên trái dùng nó ở hai dạng: cột dọc trên
 * màn hình rộng và dải cuộn ngang trên màn hình hẹp. Trước đây danh sách này
 * nằm trong trang `/admin` dưới dạng lưới thẻ, nên mỗi lần thêm hay đổi tên một
 * màn hình là phải sửa ở hai chỗ.
 *
 * XẾP THEO NHÓM, KHÔNG THEO TẦN SUẤT DÙNG: lưới thẻ cũ xếp theo mức độ dùng
 * thường xuyên, hợp với một trang mở đầu mà người dùng chỉ ghé qua rồi đi. Cột
 * danh mục thì luôn hiện và người dùng tra nó nhiều lần trong một buổi làm việc,
 * nên thứ tự ổn định và đoán được quan trọng hơn — nhóm theo chủ đề cũng giữ
 * được mã A-xx tăng dần, không nhảy cóc.
 */
/**
 * Mã A-xx của từng màn hình (theo mục 3.6 của tài liệu phạm vi) KHÔNG nằm ở đây
 * và không hiện trên giao diện: đó là mã để tra chéo khi viết báo cáo, với Quản
 * trị viên thì nó chỉ là chữ lạ chiếm chỗ. Mã vẫn còn trong chú thích đầu mỗi
 * tệp màn hình, nơi người đọc code cần tới nó.
 */
export interface AdminNavItem {
  title: string;
  href: string;
  icon: ComponentType<{ className?: string }>;
}

export interface AdminNavGroup {
  /** `null` cho nhóm đầu: bảng điều khiển đứng một mình, không cần nhãn nhóm */
  label: string | null;
  items: AdminNavItem[];
}

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    label: null,
    items: [
      {
        title: 'Bảng điều khiển',
        href: '/admin',
        icon: LayoutDashboard,
      },
    ],
  },
  {
    label: 'Người dùng và Mentor',
    items: [
      {
        title: 'Quản lý người dùng',
        href: '/admin/users',
        icon: Users,
      },
      {
        title: 'Quản lý Mentor',
        href: '/admin/mentors',
        icon: UsersRound,
      },
      {
        title: 'Duyệt đơn đăng ký Mentor',
        href: '/admin/applications',
        icon: FileCheck2,
      },
    ],
  },
  {
    label: 'Hoạt động và nội dung',
    items: [
      {
        title: 'Quản lý đánh giá',
        href: '/admin/reviews',
        icon: MessageSquareWarning,
      },
      {
        title: 'Theo dõi buổi mentoring',
        href: '/admin/sessions',
        icon: ShieldAlert,
      },
    ],
  },
  {
    label: 'Hệ thống',
    items: [
      {
        title: 'Quản lý danh mục',
        href: '/admin/catalog',
        icon: FolderCog,
      },
    ],
  },
];

/**
 * Danh sách phẳng, bỏ nhóm. Dải cuộn ngang trên màn hình hẹp dùng bản này: ở đó
 * các mục xếp thành một hàng nên nhãn nhóm không có chỗ đặt.
 */
export const ADMIN_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV.flatMap(
  (group) => group.items,
);
