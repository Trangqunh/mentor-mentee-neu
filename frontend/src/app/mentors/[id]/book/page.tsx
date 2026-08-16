import type { Metadata } from 'next';
import { RequireAuth } from '@/features/auth/require-auth';
import { BookingWizard } from './booking-wizard';

export const metadata: Metadata = { title: 'Đặt lịch mentoring' };

export default async function BookingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <RequireAuth>
      <BookingWizard mentorId={id} />
    </RequireAuth>
  );
}
