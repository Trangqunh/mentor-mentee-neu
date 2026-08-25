import {
  BriefcaseBusiness,
  CalendarCheck,
  GraduationCap,
  Handshake,
  Search,
  Star,
  UserRoundCheck,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { ButtonLink } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';

/** 5 nhóm Mentor của hệ thống (QĐ-07) */
const MENTOR_TYPES = [
  {
    icon: Users,
    label: 'Sinh viên NEU',
    desc: 'Anh chị khóa trên chia sẻ kinh nghiệm học tập và thi cử',
  },
  {
    icon: GraduationCap,
    label: 'Cựu sinh viên',
    desc: 'Người đã tốt nghiệp, hiểu rõ chặng đường từ trường ra đi làm',
  },
  {
    icon: UserRoundCheck,
    label: 'Giảng viên',
    desc: 'Định hướng học thuật, nghiên cứu khoa học, học bổng',
  },
  {
    icon: BriefcaseBusiness,
    label: 'Người đi làm',
    desc: 'Kinh nghiệm thực tế trong ngành, lộ trình phát triển nghề',
  },
  {
    icon: Handshake,
    label: 'Đối tác doanh nghiệp',
    desc: 'Doanh nghiệp hợp tác với trường, cơ hội thực tập và tuyển dụng',
  },
];

/**
 * Luồng đặt lịch — wizard 3 bước (M-09).
 *
 * Mỗi bước kèm một dòng nêu thẳng con số quy định. Đây là chỗ duy nhất người dùng
 * đọc được các mốc đó TRƯỚC khi bắt tay vào làm — các hộp thoại trong luồng đặt
 * lịch và hủy lịch cũng nói, nhưng lúc đó đã muộn để cân nhắc.
 */
const STEPS = [
  {
    n: 1,
    title: 'Tìm Mentor phù hợp',
    desc: 'Lọc theo lĩnh vực, kỹ năng, chuyên ngành, loại mentor và điểm đánh giá.',
    note: 'Mentor có từ 3 đánh giá trở lên mới hiện điểm trung bình.',
  },
  {
    n: 2,
    title: 'Chọn chủ đề và giờ hẹn',
    desc: 'Xem lịch trống thật của Mentor, chọn khung giờ và hình thức gặp.',
    note: 'Đặt trước giờ hẹn ít nhất 12 giờ, xem lịch xa tối đa 4 tuần. Mentor có 72 giờ để phản hồi.',
  },
  {
    n: 3,
    title: 'Trao đổi và đánh giá',
    desc: 'Gặp trực tuyến hoặc tại trường, sau buổi hẹn thì đánh giá Mentor.',
    note: 'Cần hủy thì báo trước 24 giờ. Đánh giá được gửi trong 14 ngày sau buổi hẹn.',
  },
];

const FIELDS = [
  'Định hướng nghề nghiệp',
  'Tài chính - Ngân hàng',
  'Kế toán - Kiểm toán',
  'Marketing',
  'Nhân sự',
  'Phân tích dữ liệu',
  'Business Analyst',
  'Logistics - Chuỗi cung ứng',
  'Khởi nghiệp',
  'CV và phỏng vấn',
  'Học bổng và du học',
  'Tìm kiếm thực tập',
];

export default function HomePage() {
  return (
    <>
      {/* ================= Phần mở đầu ================= */}
      <section className="bg-gradient-to-b from-neu-800 to-neu-700 text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 md:grid-cols-2 md:items-center md:py-24">
          <div>
            <Badge tone="yellow" className="bg-accent-500/20 text-accent-100">
              Đại học Kinh tế Quốc dân
            </Badge>

            <h1 className="mt-4 text-3xl leading-tight font-bold tracking-tight md:text-[42px]">
              Tìm người đồng hành cho
              <span className="text-accent-400"> chặng đường phía trước</span>
            </h1>

            <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-neu-100 md:text-base">
              Kết nối với sinh viên khóa trên, cựu sinh viên, giảng viên và người
              đi làm để được hỗ trợ về học tập, kỹ năng và định hướng nghề nghiệp.
              Hoàn toàn miễn phí.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <ButtonLink
                href="/mentors"
                size="lg"
                className="bg-white text-neu-700 hover:bg-neu-50"
              >
                <Search className="size-4.5" aria-hidden />
                Tìm Mentor ngay
              </ButtonLink>
              <ButtonLink
                href="/become-mentor"
                size="lg"
                variant="outline"
                className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:border-white"
              >
                Trở thành Mentor
              </ButtonLink>
            </div>

            <p className="mt-6 text-sm text-neu-200">
              Hôm nay bạn là Mentee. Mai này bạn có thể là Mentor.
            </p>
          </div>

          {/* Thẻ mentor minh họa */}
          <div className="relative hidden md:block">
            <div className="absolute -top-6 -left-6 size-32 rounded-full bg-accent-500/20 blur-2xl" />
            <Card className="relative p-6">
              <div className="flex items-start gap-4">
                <div className="grid size-14 shrink-0 place-items-center rounded-full bg-neu-100 text-lg font-bold text-neu-700">
                  NA
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-gray-900">Nguyễn Văn A</p>
                  <p className="text-sm text-gray-600">
                    Business Analyst tại VPBank
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <Star
                      className="size-4 fill-accent-500 text-accent-500"
                      aria-hidden
                    />
                    <span className="text-sm font-medium text-gray-900">4.9</span>
                    <span className="text-sm text-gray-500">· 43 đánh giá</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                <Badge tone="blue">Cựu sinh viên</Badge>
                <Badge>Business Analyst</Badge>
                <Badge>SQL</Badge>
              </div>

              <div className="mt-5 space-y-2 border-t border-gray-100 pt-4">
                <p className="text-xs font-semibold tracking-wide text-gray-500 uppercase">
                  Lịch trống gần nhất
                </p>
                <div className="flex flex-wrap gap-2">
                  {['Thứ 3 · 19:00', 'Thứ 3 · 20:00', 'Thứ 5 · 19:00'].map((s) => (
                    <span
                      key={s}
                      className="rounded-lg border border-neu-200 bg-neu-50 px-2.5 py-1.5 text-xs font-medium text-neu-700"
                    >
                      {s}
                    </span>
                  ))}
                </div>
                <p className="pt-1 text-xs text-gray-500">
                  Buổi 45 phút · Trực tuyến hoặc gặp tại trường
                </p>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* ================= Cách hoạt động =================
          Mục điều hướng "Cách hoạt động" ở đầu trang và ở chân trang đều neo vào
          đây. Cố ý không làm một trang riêng: nội dung sẽ trùng với mục này, mà
          hai chỗ nói cùng một chuyện thì sớm muộn lệch nhau. */}
      <section id="cach-hoat-dong" className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-center text-2xl font-bold text-gray-900 md:text-3xl">
          Ba bước để có buổi mentoring
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-[15px] text-gray-600">
          Không cần chờ đợi qua nhiều bước trung gian. Chọn giờ có sẵn trong lịch
          của Mentor và gửi yêu cầu ngay.
        </p>

        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {STEPS.map((step) => (
            <li key={step.n}>
              <Card className="h-full p-6">
                <span className="grid size-10 place-items-center rounded-full bg-neu-600 text-[15px] font-bold text-white">
                  {step.n}
                </span>
                <h3 className="mt-4 font-semibold text-gray-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-gray-600">
                  {step.desc}
                </p>
                <p className="mt-3 border-t border-gray-100 pt-3 text-xs leading-relaxed text-gray-500">
                  {step.note}
                </p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* ================= 5 nhóm Mentor ================= */}
      <section className="bg-neu-50/60 py-16">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-2xl font-bold text-gray-900 md:text-3xl">
            Năm nhóm Mentor
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-center text-[15px] text-gray-600">
            Mỗi nhóm mang một góc nhìn khác nhau. Bạn chọn theo đúng thứ mình đang
            cần.
          </p>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MENTOR_TYPES.map((type) => (
              <Card key={type.label} className="p-5">
                <span className="grid size-10 place-items-center rounded-lg bg-neu-100 text-neu-700">
                  <type.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-3.5 font-semibold text-gray-900">
                  {type.label}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-gray-600">
                  {type.desc}
                </p>
              </Card>
            ))}

            <Card className="flex flex-col justify-center border-dashed bg-white/60 p-5">
              <p className="text-sm leading-relaxed text-gray-600">
                Bạn có kinh nghiệm muốn chia sẻ?
              </p>
              <ButtonLink
                href="/become-mentor"
                size="sm"
                variant="secondary"
                className="mt-3 self-start"
              >
                Đăng ký làm Mentor
              </ButtonLink>
            </Card>
          </div>
        </div>
      </section>

      {/* ================= Lĩnh vực ================= */}
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-2xl font-bold text-gray-900 md:text-3xl">
          Lĩnh vực mentoring
        </h2>
        <p className="mt-3 text-[15px] text-gray-600">
          Chọn một lĩnh vực để xem danh sách Mentor.
        </p>

        <div className="mt-6 flex flex-wrap gap-2.5">
          {FIELDS.map((field) => (
            <Link
              key={field}
              href={`/mentors?q=${encodeURIComponent(field)}`}
              className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm text-gray-700 transition-colors hover:border-neu-300 hover:bg-neu-50 hover:text-neu-700"
            >
              {field}
            </Link>
          ))}
        </div>
      </section>

      {/* ================= Kêu gọi hành động ================= */}
      <section className="border-y border-neu-100 bg-neu-50">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-4 py-14 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-neu-600 text-white">
            <CalendarCheck className="size-6" aria-hidden />
          </span>
          <h2 className="text-2xl font-bold text-gray-900 md:text-3xl">
            Bắt đầu buổi mentoring đầu tiên
          </h2>
          <p className="max-w-lg text-[15px] text-gray-600">
            Tạo tài khoản trong một phút, hoàn thiện hồ sơ, rồi chọn Mentor phù
            hợp với mục tiêu của bạn.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href="/register" size="lg">
              Tạo tài khoản miễn phí
            </ButtonLink>
            <ButtonLink href="/mentors" size="lg" variant="outline">
              Xem danh sách Mentor
            </ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}
