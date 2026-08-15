import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { AvailabilityForm } from './availability-form';

export const metadata: Metadata = { title: 'Lịch nhận hẹn' };

export default function MentorAvailabilityPage() {
  return (
    <RequireAuth>
      <AvailabilityForm />
    </RequireAuth>
  );
}
