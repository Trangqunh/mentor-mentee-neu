import type { Metadata } from 'next';
import { ComingSoon } from '@/components/layout/coming-soon';

export const metadata: Metadata = { title: 'Hồ sơ của tôi' };

export default function MyProfilePage() {
  return (
    <ComingSoon
      code="M-03"
      title="Hồ sơ cá nhân"
      description="Cập nhật ảnh đại diện, họ tên, khóa, chuyên ngành, giới thiệu bản thân, kỹ năng, lĩnh vực quan tâm và mục tiêu mentoring. Khóa và chuyên ngành không bắt buộc."
      planned="Tuần 1, ngày 4"
    />
  );
}
