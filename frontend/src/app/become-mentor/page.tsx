import { ArrowRight, Check } from 'lucide-react';
import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Trở thành Mentor' };

/** 7 điều kiện của BR-14 */
const REQUIREMENTS = [
  'Chọn loại mentor: sinh viên, cựu sinh viên, giảng viên, người đi làm hoặc đối tác doanh nghiệp',
  'Có tiêu đề nghề nghiệp',
  'Giới thiệu bản thân từ 100 ký tự trở lên',
  'Có ít nhất 1 kinh nghiệm học tập, làm việc hoặc thực tập',
  'Chọn ít nhất 1 lĩnh vực mentoring',
  'Chọn ít nhất 1 kỹ năng',
  'Khai ít nhất 1 chủ đề có thể hỗ trợ',
];

const STEPS = [
  {
    n: 1,
    title: 'Khai hồ sơ Mentor',
    desc: 'Điền thông tin, kinh nghiệm và các chủ đề bạn có thể hỗ trợ. Hệ thống tự kiểm tra đủ điều kiện chưa.',
    ready: true,
  },
  {
    n: 2,
    title: 'Gửi đơn đăng ký',
    desc: 'Khi hồ sơ đủ 7 điều kiện, bạn gửi đơn kèm lý do muốn trở thành Mentor.',
    ready: false,
  },
  {
    n: 3,
    title: 'Quản trị viên xét đơn',
    desc: 'Được duyệt thì hồ sơ của bạn xuất hiện trong tìm kiếm và bắt đầu nhận yêu cầu mentoring.',
    ready: false,
  },
];

export default function BecomeMentorPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <Badge tone="blue">Mô hình hai chiều</Badge>
      <h1 className="mt-4 text-3xl font-bold text-gray-900">
        Trở thành Mentor
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-gray-600">
        Hôm nay bạn là Mentee được anh chị khóa trên hỗ trợ. Khi đã có kinh
        nghiệm, bạn đăng ký làm Mentor để hỗ trợ lại các bạn khóa sau. Sinh viên,
        cựu sinh viên, giảng viên và người đi làm đều tham gia được.
      </p>

      <Card className="mt-8 p-6">
        <h2 className="font-semibold text-gray-900">Ba bước</h2>
        <ol className="mt-4 space-y-4">
          {STEPS.map((step) => (
            <li key={step.n} className="flex gap-3.5">
              <span
                className={
                  step.ready
                    ? 'grid size-8 shrink-0 place-items-center rounded-full bg-neu-600 text-sm font-bold text-white'
                    : 'grid size-8 shrink-0 place-items-center rounded-full bg-gray-100 text-sm font-bold text-gray-500'
                }
              >
                {step.n}
              </span>
              <div>
                <p className="font-medium text-gray-900">
                  {step.title}
                  {!step.ready && (
                    <span className="ml-2 text-xs font-normal text-gray-500">
                      (dự kiến tuần 3)
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-gray-600">
                  {step.desc}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="mt-6 p-6">
        <h2 className="font-semibold text-gray-900">
          Điều kiện gửi đơn
          <span className="ml-2 text-sm font-normal text-gray-500">BR-14</span>
        </h2>
        <ul className="mt-4 space-y-2.5">
          {REQUIREMENTS.map((item) => (
            <li key={item} className="flex gap-2.5 text-sm text-gray-700">
              <Check
                className="mt-0.5 size-4 shrink-0 text-neu-600"
                aria-hidden
              />
              {item}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-gray-600">
          Trang hồ sơ Mentor có sẵn danh sách này, tự tick từng dòng khi bạn hoàn
          thành.
        </p>
      </Card>

      <div className="mt-8">
        <ButtonLink href="/mentor/profile" size="lg">
          Bắt đầu khai hồ sơ Mentor
          <ArrowRight className="size-4.5" aria-hidden />
        </ButtonLink>
      </div>
    </div>
  );
}
