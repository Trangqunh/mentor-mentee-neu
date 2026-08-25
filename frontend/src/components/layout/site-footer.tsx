import Link from 'next/link';
import { GraduationCap } from 'lucide-react';

/**
 * Chỉ liệt kê những trang thật sự có.
 *
 * Bản trước có thêm cột "Thông tin" với ba liên kết `/about`, `/terms`,
 * `/privacy` — cả ba đều dẫn tới trang không tồn tại. Đã bỏ thay vì viết ba trang
 * thủ tục: đây là đề tài khóa luận phi lợi nhuận, không có điều khoản thương mại
 * nào để nêu, viết ra chỉ để lấp liên kết thì thành nội dung rỗng.
 */
const COLUMNS = [
  {
    title: 'Dành cho Mentee',
    links: [
      { href: '/mentors', label: 'Tìm Mentor' },
      { href: '/#cach-hoat-dong', label: 'Cách hoạt động' },
      { href: '/me/sessions', label: 'Lịch hẹn của tôi' },
      { href: '/me/notifications', label: 'Thông báo' },
    ],
  },
  {
    title: 'Dành cho Mentor',
    links: [
      { href: '/become-mentor', label: 'Đăng ký làm Mentor' },
      { href: '/mentor/profile', label: 'Hồ sơ Mentor' },
      { href: '/mentor/availability', label: 'Thiết lập lịch nhận hẹn' },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-gray-200 bg-gray-50">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-lg bg-neu-600 text-white">
                <GraduationCap className="size-5" aria-hidden />
              </span>
              <span className="text-[15px] font-bold text-neu-800">
                NEU Mentor
              </span>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-gray-600">
              Nền tảng kết nối Mentor và Mentee dành cho sinh viên Đại học Kinh tế
              Quốc dân. Miễn phí, phi lợi nhuận, do sinh viên xây dựng.
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-sm font-semibold text-gray-900">{col.title}</p>
              <ul className="mt-3 space-y-2">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-gray-600 hover:text-neu-600 hover:underline"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 border-t border-gray-200 pt-6 text-xs text-gray-500">
          <p>
            Khóa luận tốt nghiệp · Đề tài 11236222 · Đại học Kinh tế Quốc dân ·{' '}
            {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </footer>
  );
}
