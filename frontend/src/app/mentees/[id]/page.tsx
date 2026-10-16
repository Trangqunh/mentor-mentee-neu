import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { MenteeProfileView } from './mentee-profile-view';

export const metadata: Metadata = { title: 'Hồ sơ Mentee' };

export default async function MenteeProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <RequireAuth>
      <MenteeProfileView menteeId={id} />
    </RequireAuth>
  );
}
