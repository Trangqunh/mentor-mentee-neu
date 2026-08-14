import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { ProfileForm } from './profile-form';

export const metadata: Metadata = { title: 'Hồ sơ của tôi' };

export default function MyProfilePage() {
  return (
    <RequireAuth>
      <ProfileForm />
    </RequireAuth>
  );
}
