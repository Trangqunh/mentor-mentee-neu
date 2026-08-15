import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MentorSearch } from './mentor-search';

export const metadata: Metadata = {
  title: 'Tìm Mentor',
  description:
    'Tìm Mentor theo lĩnh vực, kỹ năng, chuyên ngành và loại mentor. ' +
    'Sinh viên, cựu sinh viên, giảng viên và người đi làm.',
};

export default function MentorsPage() {
  return (
    <Suspense
      fallback={
        <p className="mx-auto max-w-6xl px-4 py-10 text-sm text-gray-500">
          Đang tải…
        </p>
      }
    >
      <MentorSearch />
    </Suspense>
  );
}
