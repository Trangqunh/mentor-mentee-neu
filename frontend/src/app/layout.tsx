import type { Metadata } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { AuthProvider } from '@/features/auth/auth-context';
import './globals.css';

// Be Vietnam Pro hỗ trợ đầy đủ dấu tiếng Việt, khác với nhiều font mặc định
const beVietnam = Be_Vietnam_Pro({
  variable: '--font-be-vietnam',
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'NEU Mentor · Kết nối Mentor – Mentee',
    template: '%s · NEU Mentor',
  },
  description:
    'Nền tảng kết nối Mentor và Mentee dành cho sinh viên Đại học Kinh tế Quốc dân. ' +
    'Tìm người đồng hành về học tập, kỹ năng và định hướng nghề nghiệp.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className={`${beVietnam.variable} h-full`}>
      <body className="flex min-h-full flex-col font-sans">
        <AuthProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </AuthProvider>
      </body>
    </html>
  );
}
