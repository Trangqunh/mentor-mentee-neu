import type { Metadata } from 'next';
import { ComingSoon } from '@/components/layout/coming-soon';

export const metadata: Metadata = { title: 'Cách hoạt động' };

export default function HowItWorksPage() {
  return (
    <ComingSoon
      code="Trang tĩnh"
      title="Cách hoạt động"
      description="Hướng dẫn chi tiết luồng đặt lịch 3 bước, quy định hủy lịch, cách đánh giá Mentor và điều kiện đăng ký trở thành Mentor."
      planned="Tuần 4, khi hoàn thiện nội dung"
    />
  );
}
