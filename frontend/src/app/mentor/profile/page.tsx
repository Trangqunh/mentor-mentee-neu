import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { MentorProfileForm } from './mentor-profile-form';

export const metadata: Metadata = { title: 'Hồ sơ Mentor' };

export default function MentorProfilePage() {
  return (
    <RequireAuth>
      <MentorProfileForm />
    </RequireAuth>
  );
}
