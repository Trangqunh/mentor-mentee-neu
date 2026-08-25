import Link from 'next/link';
import { GraduationCap } from 'lucide-react';
import type { ReactNode } from 'react';

/**
 * Khung chung cho các trang xác thực: đăng nhập, đăng ký, quên mật khẩu…
 * Chia hai cột trên màn hình lớn, một cột trên điện thoại.
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-[calc(100vh-4rem)] lg:grid-cols-2">
      {/* Cột nội dung */}
      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md">{children}</div>
      </div>

      {/* Cột giới thiệu — ẩn trên điện thoại để không chiếm chỗ */}
      <aside className="hidden bg-gradient-to-br from-neu-800 to-neu-600 lg:flex lg:flex-col lg:justify-center lg:px-14">
        <span className="grid size-12 place-items-center rounded-xl bg-white/15 text-white">
          <GraduationCap className="size-6" aria-hidden />
        </span>

        <h2 className="mt-6 text-2xl font-bold text-white">
          Học từ người đi trước, dẫn đường cho người đi sau
        </h2>
        <p className="mt-3 max-w-sm leading-relaxed text-neu-100">
          Hôm nay bạn là Mentee được anh chị khóa trên hỗ trợ. Mai này, khi đã có
          kinh nghiệm, bạn đăng ký làm Mentor để hỗ trợ lại các bạn khóa sau.
        </p>

        <ul className="mt-8 space-y-3.5 text-sm text-neu-100">
          {[
            'Miễn phí hoàn toàn, không giới hạn số buổi',
            'Mentor là sinh viên, cựu sinh viên, giảng viên, người đi làm',
            'Chọn giờ từ lịch trống thật của Mentor',
            'Gặp trực tuyến hoặc trực tiếp trong khuôn viên trường',
          ].map((item) => (
            <li key={item} className="flex gap-2.5">
              <span
                className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-400"
                aria-hidden
              />
              {item}
            </li>
          ))}
        </ul>

        <p className="mt-10 text-xs text-neu-200">
          <Link href="/" className="underline hover:text-white">
            Về trang chủ
          </Link>
        </p>
      </aside>
    </div>
  );
}
