'use client';

import {
  ArrowRight,
  CalendarClock,
  CircleCheck,
  MessageSquareWarning,
  TriangleAlert,
  Users,
  UsersRound,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge, Card } from '@/components/ui/card';
import { LoadingBlock } from '@/features/admin/admin-ui';
import { useAdminData } from '@/features/admin/use-admin-data';
import { SESSION_STATUS_LABELS } from '@/features/sessions/labels';
import { api, type AdminDashboard, type MentorStatus } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

/** Nhãn trạng thái hồ sơ Mentor theo máy trạng thái ở mục 5.3 */
const MENTOR_STATUS_LABELS: Record<MentorStatus, string> = {
  DRAFT: 'Đang khai hồ sơ',
  PENDING: 'Chờ xét đơn',
  ACTIVE: 'Đang hoạt động',
  SUSPENDED: 'Tạm ngưng',
  REVOKED: 'Đã thu hồi',
};

/** Thứ tự hiện các trạng thái buổi hẹn, theo vòng đời ở mục 5.1 */
const SESSION_STATUS_ORDER = [
  'PENDING',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
  'EXPIRED',
  'NO_SHOW',
] as const;

/**
 * A-01 · Bảng điều khiển quản trị (M-15).
 *
 * Màn hình này ban đầu nằm ở nhóm SHOULD (S-01) và bị hoãn, rồi được làm bù vì
 * năm màn hình còn lại đều là nơi XỬ LÝ việc, không màn hình nào cho biết CÓ
 * việc. Quản trị viên muốn biết có đơn nào đang chờ xét thì phải mở từng màn
 * hình ra xem.
 *
 * Trang chia ba phần, theo thứ tự việc cần làm trước, số liệu sau:
 *
 *   1. Việc đang chờ xử lý — mỗi con số dẫn tới màn hình ĐÃ LỌC SẴN.
 *   2. Cảnh báo hủy muộn (BR-51). Quy tắc này đã cài đúng từ trước nhưng chỉ
 *      hiện thành một cái cờ trên từng dòng của A-02, nên trên thực tế Quản trị
 *      viên chỉ thấy nếu tình cờ lật đúng tới trang có người đó.
 *   3. Tình hình chung.
 *
 * Theo QĐ-12 thì màn hình này CHỈ ĐỌC (BR-74c) — không có nút hành động nào, mọi
 * thứ đều dẫn sang màn hình chuyên trách.
 *
 * Lối vào sáu màn hình kia KHÔNG còn ở đây: trước bản 1.20 trang này có một lưới
 * sáu thẻ, nay việc đó thuộc cột danh mục bên trái của `app/admin/layout.tsx` và
 * cột đó hiện ở mọi màn hình chứ không riêng trang này.
 */
export function AdminHome() {
  const load = useCallback(() => api.adminDashboard(), []);
  const { data, loading, error } = useAdminData(load);

  return (
    <div>
      <h1 className="text-2xl font-semibold text-gray-900">Bảng điều khiển</h1>
      <p className="mt-1 text-sm text-gray-600">
        Việc đang chờ xử lý và tình hình chung của hệ thống.
      </p>

      {/* Backend lỗi thì chỉ mất phần số liệu: cột danh mục bên trái không phụ
          thuộc vào lượt gọi này, nên sáu màn hình kia vẫn vào được bình thường.
          Vì vậy dùng tone cảnh báo chứ không phải lỗi. */}
      {error ? (
        <Alert tone="warning" className="mt-6" title="Không tải được số liệu">
          {error} Các màn hình quản trị ở cột bên trái vẫn vào được bình thường.
        </Alert>
      ) : loading || !data ? (
        <LoadingBlock />
      ) : (
        <DashboardBody data={data} />
      )}
    </div>
  );
}

function DashboardBody({ data }: { data: AdminDashboard }) {
  const pending = data.todo.filter((item) => item.count > 0);

  return (
    <>
      {/* --- Việc đang chờ xử lý --- */}
      <section className="mt-8">
        <h2 className="font-semibold text-gray-900">Việc đang chờ xử lý</h2>

        {pending.length === 0 ? (
          // Trạng thái "không có việc" phải nói rõ thành câu, không để khối
          // trống. Khối trống không phân biệt được với lỗi tải dữ liệu.
          <Alert tone="success" className="mt-3">
            <span className="flex items-center gap-2">
              <CircleCheck className="size-4" aria-hidden />
              Không có việc nào đang chờ. Không có đơn chờ xét, không có buổi
              chờ xác nhận, không có tài khoản bị khóa hay đánh giá bị ẩn.
            </span>
          </Alert>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {pending.map((item) => (
              <Link
                key={item.key}
                href={item.href}
                className="group flex items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm transition-colors hover:border-neu-300 hover:bg-neu-50/40"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-gray-900">
                    {item.label}
                  </span>
                  {item.oldestAt && (
                    <span className="mt-0.5 block text-xs text-gray-500">
                      Cũ nhất từ {formatDateTime(item.oldestAt)}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="text-2xl font-bold text-neu-700">
                    {item.count}
                  </span>
                  <ArrowRight
                    className="size-4 text-gray-400 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* --- BR-51 · Cảnh báo hủy muộn --- */}
      {data.lateCancelWarnings.length > 0 && (
        <section className="mt-8">
          <h2 className="flex items-center gap-2 font-semibold text-gray-900">
            <TriangleAlert className="size-4.5 text-accent-500" aria-hidden />
            Cảnh báo hủy muộn
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-gray-600">
            Những người đã hủy muộn từ {data.lateCancelThreshold} lần trở lên
            trong {data.lateCancelWindowDays} ngày gần nhất. Hệ thống{' '}
            <strong>không tự xử phạt</strong> — đây là danh sách để bạn xem xét.
            Hủy sớm không tính vào đây vì đó là việc bình thường của sắp xếp
            lịch.
          </p>

          <ul className="mt-3 divide-y divide-gray-100 overflow-hidden rounded-lg border border-accent-100 bg-accent-50/40">
            {data.lateCancelWarnings.map((w) => (
              <li
                key={w.userId}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <span className="min-w-0">
                  {/* Người hủy muộn có thể là Mentee hoặc Mentor, nhưng đường
                      dẫn này dùng được cho cả hai: BR-13b cho Admin xem hồ sơ
                      của bất kỳ ai, và trang đó trả về rỗng một cách êm khi
                      người đó chưa khai hồ sơ Mentee. Có email để liên hệ. */}
                  <Link
                    href={`/mentees/${w.userId}`}
                    className="text-sm font-medium text-neu-700 hover:underline"
                  >
                    {w.fullName}
                  </Link>
                  <span className="block text-xs text-gray-500">
                    Lần gần nhất {formatDateTime(w.lastCancelledAt)}
                  </span>
                </span>
                <Badge tone="yellow">{w.lateCancelCount} lượt hủy muộn</Badge>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* --- Tình hình chung --- */}
      <section className="mt-8">
        <h2 className="font-semibold text-gray-900">Tình hình chung</h2>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <StatCard
            icon={Users}
            title="Người dùng"
            main={data.users.total}
            mainHint="tài khoản"
            rows={[
              ['Đang hoạt động', data.users.active],
              ['Đang bị khóa', data.users.locked],
              ['Mới trong 7 ngày', data.users.newLast7Days],
              // Một người có thể vừa là Mentee vừa là Mentor, nên hai số này
              // cộng lại lớn hơn tổng tài khoản — đó không phải lỗi
              ['Có vai trò Mentor', data.users.byRole.MENTOR ?? 0],
              ['Có vai trò Mentee', data.users.byRole.MENTEE ?? 0],
            ]}
          />

          <StatCard
            icon={UsersRound}
            title="Hồ sơ Mentor"
            main={data.mentors.byStatus.ACTIVE ?? 0}
            mainHint="đang hoạt động"
            rows={(
              Object.keys(MENTOR_STATUS_LABELS) as MentorStatus[]
            ).map((status) => [
              MENTOR_STATUS_LABELS[status],
              data.mentors.byStatus[status] ?? 0,
            ])}
          />

          <StatCard
            icon={CalendarClock}
            title="Buổi mentoring"
            main={data.sessions.upcomingNext7Days}
            mainHint="sắp diễn ra trong 7 ngày"
            rows={[
              ['Hoàn thành trong 30 ngày', data.sessions.completedLast30Days],
              ...SESSION_STATUS_ORDER.map(
                (status) =>
                  [
                    SESSION_STATUS_LABELS[status],
                    data.sessions.byStatus[status] ?? 0,
                  ] as [string, number],
              ),
            ]}
          />

          <StatCard
            icon={MessageSquareWarning}
            title="Đánh giá"
            main={data.reviews.total}
            mainHint="đánh giá"
            rows={[
              ['Đang hiện công khai', data.reviews.visible],
              ['Đang bị ẩn', data.reviews.hidden],
            ]}
          />
        </div>

        <p className="mt-3 text-xs text-gray-500">
          Số liệu tính lúc {formatDateTime(data.generatedAt)}.
        </p>
      </section>
    </>
  );
}

function StatCard({
  icon: Icon,
  title,
  main,
  mainHint,
  rows,
}: {
  icon: typeof Users;
  title: string;
  main: number;
  mainHint: string;
  rows: [string, number][];
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2.5">
        <span className="grid size-8 place-items-center rounded-lg bg-neu-50 text-neu-700">
          <Icon className="size-4" aria-hidden />
        </span>
        <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      </div>

      <p className="mt-3 flex items-baseline gap-1.5">
        <span className="text-3xl font-bold text-gray-900">{main}</span>
        <span className="text-sm text-gray-500">{mainHint}</span>
      </p>

      <dl className="mt-3 space-y-1.5 border-t border-gray-100 pt-3">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 text-sm">
            <dt className="text-gray-600">{label}</dt>
            <dd className="font-medium text-gray-900">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
