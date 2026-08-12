import type { Metadata } from 'next';
import { ComingSoon } from '@/components/layout/coming-soon';

export const metadata: Metadata = { title: 'Tìm Mentor' };

export default function MentorsPage() {
  return (
    <ComingSoon
      code="M-06 · M-07"
      title="Tìm kiếm Mentor"
      description="Danh sách Mentor kèm bộ lọc theo lĩnh vực, kỹ năng, chuyên ngành, loại mentor, số năm kinh nghiệm và điểm đánh giá. Bấm vào một Mentor để xem hồ sơ chi tiết và đánh giá."
      planned="Tuần 1, ngày 6–7"
    />
  );
}
