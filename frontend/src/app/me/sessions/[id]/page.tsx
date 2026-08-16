import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { SessionDetailView } from './session-detail-view';

export const metadata: Metadata = { title: 'Chi tiết buổi hẹn' };

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <RequireAuth>
      <SessionDetailView sessionId={id} />
    </RequireAuth>
  );
}
