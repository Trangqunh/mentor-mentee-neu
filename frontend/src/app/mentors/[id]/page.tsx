import type { Metadata } from 'next';
import { MentorDetailView } from './mentor-detail-view';

export const metadata: Metadata = { title: 'Hồ sơ Mentor' };

export default async function MentorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <MentorDetailView mentorId={id} />;
}
