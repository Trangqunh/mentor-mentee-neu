'use client';

import {
  ArrowLeft,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarX,
  Clock,
  GraduationCap,
  Loader2,
  MapPin,
  Video,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { useAuth } from '@/features/auth/auth-context';
import {
  ACCEPTED_MODE_LABELS,
  EXPERIENCE_TYPE_LABELS,
  MENTOR_TYPE_LABELS,
  formatPeriod,
} from '@/features/mentors/labels';
import { api, ApiError, type MentorDetail } from '@/lib/api';
import { RatingBreakdown, ReviewList, Stars } from './review-list';

type Tab = 'profile' | 'reviews';

export function MentorDetailView({ mentorId }: { mentorId: string }) {
  const { user } = useAuth();
  const [mentor, setMentor] = useState<MentorDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('profile');

  useEffect(() => {
    void (async () => {
      try {
        setMentor(await api.mentorDetail(mentorId));
      } catch (e) {
        setError(
          e instanceof ApiError ? e.message : 'Không tải được hồ sơ Mentor.',
        );
      }
    })();
  }, [mentorId]);

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <Alert tone="error" title="Không tìm thấy Mentor">
          {error} Có thể Mentor này chưa được duyệt hoặc đang tạm ngưng nhận
          lịch.
        </Alert>
        <ButtonLink href="/mentors" variant="outline" className="mt-6">
          <ArrowLeft className="size-4" aria-hidden />
          Về danh sách Mentor
        </ButtonLink>
      </div>
    );
  }

  if (!mentor) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
      </div>
    );
  }

  const isSelf = user?.id === mentor.id;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <Link
        href="/mentors"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-neu-600 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Danh sách Mentor
      </Link>

      {/* ===== Thẻ đầu trang ===== */}
      <Card className="mt-4 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar src={mentor.avatarUrl} name={mentor.fullName} size="xl" />

          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold text-gray-900">
              {mentor.fullName}
            </h1>
            {mentor.headline && (
              <p className="mt-1 text-[15px] text-gray-600">{mentor.headline}</p>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              {mentor.ratingAvg !== null ? (
                <span className="flex items-center gap-2">
                  <Stars value={Math.round(mentor.ratingAvg)} />
                  <span className="font-semibold text-gray-900">
                    {mentor.ratingAvg.toFixed(1)}
                  </span>
                  <span className="text-gray-500">
                    · {mentor.ratingCount} đánh giá
                  </span>
                </span>
              ) : (
                <span className="text-gray-500">
                  {mentor.ratingCount > 0
                    ? `${mentor.ratingCount} đánh giá · chưa đủ 3 đánh giá để công bố điểm`
                    : 'Chưa có đánh giá'}
                </span>
              )}

              <span className="flex items-center gap-1.5 text-gray-600">
                <CalendarCheck className="size-4 text-gray-400" aria-hidden />
                {mentor.completedSessionCount} buổi đã hoàn thành
              </span>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-1.5">
              <Badge tone="blue">{MENTOR_TYPE_LABELS[mentor.mentorType]}</Badge>
              {mentor.yearsExperience > 0 && (
                <Badge>{mentor.yearsExperience} năm kinh nghiệm</Badge>
              )}
              {mentor.major && <Badge>{mentor.major.name}</Badge>}
              {mentor.cohortYear && <Badge>Khóa {mentor.cohortYear}</Badge>}
            </div>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_18rem]">
        {/* ===== Nội dung chính ===== */}
        <div>
          {/* Thanh chuyển tab */}
          <div
            className="flex gap-1 border-b border-gray-200"
            role="tablist"
            aria-label="Nội dung hồ sơ"
          >
            {(
              [
                { key: 'profile', label: 'Hồ sơ' },
                { key: 'reviews', label: `Đánh giá (${mentor.ratingCount})` },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={tab === t.key}
                onClick={() => setTab(t.key)}
                className={
                  tab === t.key
                    ? '-mb-px border-b-2 border-neu-600 px-4 py-2.5 text-sm font-semibold text-neu-700'
                    : '-mb-px border-b-2 border-transparent px-4 py-2.5 text-sm font-medium text-gray-500 hover:text-gray-800'
                }
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'profile' ? (
            <div className="mt-6 space-y-6">
              {mentor.bio && (
                <Card className="p-6">
                  <h2 className="font-semibold text-gray-900">
                    Giới thiệu bản thân
                  </h2>
                  <p className="mt-3 leading-relaxed whitespace-pre-line text-gray-700">
                    {mentor.bio}
                  </p>
                </Card>
              )}

              {/* Chủ đề có thể hỗ trợ — phần Mentee quan tâm nhất */}
              {mentor.topics.length > 0 && (
                <Card className="p-6">
                  <h2 className="font-semibold text-gray-900">
                    Nội dung Mentor có thể hỗ trợ
                  </h2>
                  <ul className="mt-4 space-y-3.5">
                    {mentor.topics.map((t, i) => (
                      <li key={t.id} className="flex gap-3.5">
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-neu-50 text-sm font-semibold text-neu-700">
                          {i + 1}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-gray-900">{t.title}</p>
                            {t.field && <Badge tone="blue">{t.field.name}</Badge>}
                          </div>
                          {t.description && (
                            <p className="mt-1 text-sm leading-relaxed text-gray-600">
                              {t.description}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {mentor.experiences.length > 0 && (
                <Card className="p-6">
                  <h2 className="font-semibold text-gray-900">Kinh nghiệm</h2>
                  <ul className="mt-4 space-y-4">
                    {mentor.experiences.map((e, i) => (
                      <li key={i} className="flex gap-3.5">
                        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-neu-50 text-neu-700">
                          {e.type === 'EDUCATION' ? (
                            <GraduationCap className="size-4.5" aria-hidden />
                          ) : (
                            <BriefcaseBusiness className="size-4.5" aria-hidden />
                          )}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-medium text-gray-900">{e.title}</p>
                            <Badge>{EXPERIENCE_TYPE_LABELS[e.type]}</Badge>
                          </div>
                          <p className="text-sm text-gray-700">{e.organization}</p>
                          <p className="mt-0.5 text-xs text-gray-500">
                            {formatPeriod(e.startDate, e.endDate)}
                          </p>
                          {e.description && (
                            <p className="mt-1.5 text-sm leading-relaxed text-gray-600">
                              {e.description}
                            </p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              <Card className="p-6">
                <h2 className="font-semibold text-gray-900">Lĩnh vực và kỹ năng</h2>
                <p className="mt-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">
                  Lĩnh vực mentoring
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {mentor.fields.map((f) => (
                    <Badge key={f.id} tone="blue">
                      {f.name}
                    </Badge>
                  ))}
                </div>
                <p className="mt-4 text-xs font-semibold tracking-wide text-gray-500 uppercase">
                  Kỹ năng
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {mentor.skills.map((s) => (
                    <Badge key={s.id}>{s.name}</Badge>
                  ))}
                </div>
              </Card>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {mentor.ratingCount > 0 && (
                <Card className="p-6">
                  <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                    <div className="text-center sm:w-32">
                      <p className="text-4xl font-bold text-gray-900">
                        {mentor.ratingAvg !== null
                          ? mentor.ratingAvg.toFixed(1)
                          : '—'}
                      </p>
                      <div className="mt-1.5 flex justify-center">
                        <Stars
                          value={Math.round(mentor.ratingAvg ?? 0)}
                          size="lg"
                        />
                      </div>
                      <p className="mt-1.5 text-sm text-gray-500">
                        {mentor.ratingCount} đánh giá
                      </p>
                    </div>
                    <div className="flex-1">
                      <RatingBreakdown
                        breakdown={mentor.ratingBreakdown}
                        total={mentor.ratingCount}
                      />
                    </div>
                  </div>

                  {mentor.ratingAvg === null && (
                    <p className="mt-5 text-sm text-gray-500">
                      Điểm trung bình chỉ được công bố khi Mentor có từ 3 đánh
                      giá trở lên.
                    </p>
                  )}
                </Card>
              )}

              <Card className="p-6">
                <h2 className="font-semibold text-gray-900">
                  Đánh giá từ Mentee
                </h2>
                <div className="mt-5">
                  <ReviewList
                    mentorId={mentor.id}
                    initial={mentor.recentReviews}
                    total={mentor.ratingCount}
                  />
                </div>
              </Card>
            </div>
          )}
        </div>

        {/* ===== Khung đặt lịch ===== */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <Card className="p-5">
            <h2 className="font-semibold text-gray-900">Đặt lịch mentoring</h2>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex gap-2.5">
                <Clock className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
                <div>
                  <dt className="text-gray-500">Thời lượng</dt>
                  <dd className="font-medium text-gray-900">
                    {mentor.sessionDurationMinutes} phút mỗi buổi
                  </dd>
                </div>
              </div>

              <div className="flex gap-2.5">
                <Video className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
                <div>
                  <dt className="text-gray-500">Hình thức</dt>
                  <dd className="font-medium text-gray-900">
                    {ACCEPTED_MODE_LABELS[mentor.acceptedMode]}
                  </dd>
                </div>
              </div>

              {mentor.defaultLocation && (
                <div className="flex gap-2.5">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
                  <div>
                    <dt className="text-gray-500">Địa điểm</dt>
                    <dd className="font-medium text-gray-900">
                      {mentor.defaultLocation}
                    </dd>
                  </div>
                </div>
              )}

              {mentor.autoConfirm && (
                <div className="flex gap-2.5">
                  <Zap className="mt-0.5 size-4 shrink-0 text-accent-500" aria-hidden />
                  <div>
                    <dt className="text-gray-500">Xác nhận</dt>
                    <dd className="font-medium text-gray-900">
                      Tự động, không phải chờ duyệt
                    </dd>
                  </div>
                </div>
              )}
            </dl>

            <div className="mt-5 border-t border-gray-100 pt-5">
              {isSelf ? (
                <Alert tone="info">Đây là hồ sơ Mentor của chính bạn.</Alert>
              ) : !mentor.hasAvailability ? (
                <Alert tone="warning" title="Chưa mở lịch">
                  <span className="flex items-start gap-1.5">
                    <CalendarX className="mt-0.5 size-4 shrink-0" aria-hidden />
                    Mentor này chưa khai khung giờ rảnh nên chưa nhận lịch hẹn.
                  </span>
                </Alert>
              ) : (
                <>
                  <ButtonLink
                    href={
                      user
                        ? `/mentors/${mentor.id}/book`
                        : `/login?next=/mentors/${mentor.id}/book`
                    }
                    fullWidth
                    size="lg"
                  >
                    Đặt lịch mentoring
                  </ButtonLink>

                  <p className="mt-2.5 text-xs leading-relaxed text-gray-500">
                    {mentor.autoConfirm
                      ? 'Mentor này tự động xác nhận, buổi hẹn được chốt ngay sau khi bạn gửi.'
                      : 'Bạn chọn chủ đề, giờ hẹn và mô tả nhu cầu trong 3 bước. Mentor sẽ xác nhận sau.'}
                  </p>

                  {!user && (
                    <p className="mt-2 text-xs text-gray-500">
                      Bạn cần đăng nhập để đặt lịch — bấm nút trên, xong sẽ quay
                      lại đúng đây.
                    </p>
                  )}
                  {user && !user.emailVerified && (
                    <p className="mt-2 text-xs text-accent-600">
                      Bạn cần xác thực email trước khi đặt lịch (BR-33).
                    </p>
                  )}
                </>
              )}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
