'use client';

import {
  ArrowLeft,
  CalendarCheck,
  GraduationCap,
  Loader2,
  Mail,
  Target,
  UserRound,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { formatDate } from '@/features/mentors/labels';
import { ApiError, api, type MenteeProfileForViewer } from '@/lib/api';

/**
 * Hồ sơ một Mentee (UC-06b, BR-13b).
 *
 * KHÔNG phải trang công khai, khác hẳn hồ sơ Mentor. Chỉ Mentor đã có buổi hẹn
 * với người này, hoặc Quản trị viên, mới mở được — backend là bên quyết định,
 * trang này chỉ hiển thị lại thông báo nếu bị từ chối.
 *
 * Nội dung đổi theo tư cách người xem (`viewerRelation`): đường quay lại khác
 * nhau, và ghi chú ở cuối trang nói rõ phạm vi dữ liệu tương ứng.
 */
export function MenteeProfileView({ menteeId }: { menteeId: string }) {
  // Cùng mẫu đã dùng ở các trang khác: lưu kèm khóa của lượt tải rồi suy ra
  // trạng thái đang tải trong lúc render, thay vì đặt state trong effect
  const [loaded, setLoaded] = useState<{
    key: string;
    data: MenteeProfileForViewer;
  } | null>(null);
  const [failed, setFailed] = useState<{ key: string; error: ApiError } | null>(
    null,
  );

  const key = menteeId;
  const profile = loaded?.data ?? null;
  const error = failed?.key === key ? failed.error : null;
  const loading = loaded?.key !== key && !error;

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const data = await api.menteeProfile(menteeId);
        if (!cancelled) setLoaded({ key, data });
      } catch (err) {
        if (!cancelled) setFailed({ key, error: err as ApiError });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key, menteeId]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
        <p className="text-sm text-gray-500">Đang tải hồ sơ…</p>
      </div>
    );
  }

  if (error || !profile) {
    const forbidden = error?.status === 403;

    return (
      <div className="mx-auto max-w-xl py-10">
        <Alert
          tone="error"
          title={forbidden ? 'Bạn không xem được hồ sơ này' : 'Không mở được hồ sơ'}
        >
          {error?.message ?? 'Không tìm thấy người dùng này.'}
        </Alert>

        {forbidden && (
          <p className="mt-4 text-sm leading-relaxed text-gray-600">
            Hồ sơ Mentee không công khai. Bạn chỉ xem được hồ sơ của Mentee đã
            đặt lịch với bạn.
          </p>
        )}

        <ButtonLink href="/me/sessions" variant="outline" className="mt-6">
          <ArrowLeft className="size-4" aria-hidden />
          Về lịch hẹn của tôi
        </ButtonLink>
      </div>
    );
  }

  const asAdmin = profile.viewerRelation === 'ADMIN';
  const backHref = asAdmin ? '/admin/users' : '/me/sessions';
  const backLabel = asAdmin ? 'Quản lý người dùng' : 'Lịch hẹn của tôi';

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:py-8">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-neu-600 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {backLabel}
      </Link>

      {/* --- Đầu trang -------------------------------------------------- */}
      <Card className="mt-3 p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <Avatar src={profile.avatarUrl} name={profile.fullName} size="lg" />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h1 className="text-xl font-semibold text-gray-900">
                {profile.fullName}
              </h1>
              <Badge tone="neutral">Mentee</Badge>
              {asAdmin && <Badge tone="yellow">Chế độ chỉ đọc</Badge>}
            </div>

            {(profile.cohortYear || profile.major) && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-600">
                <GraduationCap className="size-4 shrink-0" aria-hidden />
                {[
                  profile.cohortYear && `Khóa ${profile.cohortYear}`,
                  profile.major?.name,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            )}

            {/* BR-13b · Email để hai bên liên lạc trực tiếp khi có việc gấp.
                Dùng mailto để bấm là mở được trình gửi thư luôn. */}
            <p className="mt-1 flex items-center gap-1.5 text-sm">
              <Mail className="size-4 shrink-0 text-gray-400" aria-hidden />
              <a
                href={`mailto:${profile.email}`}
                className="text-neu-600 hover:underline"
              >
                {profile.email}
              </a>
            </p>

            <p className="mt-2 text-xs text-gray-500">
              Tham gia {formatDate(profile.joinedAt)} ·{' '}
              {profile.completedSessionCount} buổi mentoring đã hoàn thành
              {!asAdmin && profile.sessionCountWithViewer > 0 && (
                <>
                  {' · '}
                  <span className="font-medium text-gray-700">
                    {profile.sessionCountWithViewer} buổi với bạn
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
      </Card>

      {/* --- Giới thiệu và mục tiêu ------------------------------------- */}
      <div className="mt-4 space-y-4">
        <Section
          icon={<UserRound className="size-4" aria-hidden />}
          title="Giới thiệu bản thân"
          empty="Mentee chưa viết phần giới thiệu."
          value={profile.bio}
        />

        <Section
          icon={<Target className="size-4" aria-hidden />}
          title="Mục tiêu mentoring"
          empty="Mentee chưa nêu mục tiêu mentoring."
          value={profile.goals}
        />

        <ChipSection
          title="Lĩnh vực quan tâm"
          empty="Mentee chưa chọn lĩnh vực quan tâm."
          items={profile.interests}
        />

        <ChipSection
          title="Kỹ năng"
          empty="Mentee chưa khai kỹ năng."
          items={profile.skills}
        />
      </div>

      {/* --- Ghi chú về phạm vi dữ liệu --------------------------------- */}
      <p className="mt-5 flex items-start gap-1.5 text-xs leading-relaxed text-gray-500">
        <CalendarCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          {asAdmin ? (
            <>
              Quản trị viên chỉ xem nội dung hồ sơ, không sửa được. Mục tiêu và
              nhu cầu của từng buổi hẹn xem ở màn hình Theo dõi buổi mentoring.
            </>
          ) : (
            <>
              Bạn xem được hồ sơ này vì đã có buổi hẹn với Mentee. Mục tiêu và
              nội dung cần hỗ trợ của từng buổi nằm trên chính thẻ buổi hẹn đó,
              không phải ở đây.
            </>
          )}
        </span>
      </p>
    </div>
  );
}

/** Một khối văn bản dài, có trạng thái rỗng nói rõ là chưa khai */
function Section({
  icon,
  title,
  value,
  empty,
}: {
  icon: React.ReactNode;
  title: string;
  value: string | null;
  empty: string;
}) {
  return (
    <Card className="p-5">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
        <span className="text-gray-400">{icon}</span>
        {title}
      </h2>
      {value ? (
        <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-gray-700">
          {value}
        </p>
      ) : (
        <p className="mt-2 text-sm text-gray-400">{empty}</p>
      )}
    </Card>
  );
}

/** Danh sách lĩnh vực hoặc kỹ năng dạng chip */
function ChipSection({
  title,
  items,
  empty,
}: {
  title: string;
  items: { id: string; name: string }[];
  empty: string;
}) {
  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold text-gray-900">{title}</h2>
      {items.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item.id}>
              <Badge tone="blue">{item.name}</Badge>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-gray-400">{empty}</p>
      )}
    </Card>
  );
}
