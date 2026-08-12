import type { Metadata } from 'next';
import { ComingSoon } from '@/components/layout/coming-soon';

export const metadata: Metadata = { title: 'Trở thành Mentor' };

export default function BecomeMentorPage() {
  return (
    <ComingSoon
      code="M-14"
      title="Đăng ký trở thành Mentor"
      description="Danh sách điều kiện dạng checklist tự kiểm tra hồ sơ của bạn, sau đó gửi đơn để quản trị viên xét. Đây là nghiệp vụ đặc trưng của đề tài: người hôm nay là Mentee có thể trở thành Mentor."
      planned="Tuần 3, ngày 3"
    />
  );
}
