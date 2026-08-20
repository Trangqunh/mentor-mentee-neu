import type { Metadata } from 'next';
import { BecomeMentorView } from './become-mentor-view';

export const metadata: Metadata = { title: 'Trở thành Mentor' };

export default function BecomeMentorPage() {
  return <BecomeMentorView />;
}
