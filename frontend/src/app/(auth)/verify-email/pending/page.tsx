import type { Metadata } from 'next';
import { PendingView } from './pending-view';

export const metadata: Metadata = { title: 'Kiểm tra hộp thư' };

export default function VerifyEmailPendingPage() {
  return <PendingView />;
}
