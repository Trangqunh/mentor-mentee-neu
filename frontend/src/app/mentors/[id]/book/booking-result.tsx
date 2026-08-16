'use client';

import {
  CalendarDays,
  CheckCircle2,
  Clock,
  ExternalLink,
  Hourglass,
  MapPin,
  Tag,
  Video,
} from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { dayLabel, describeLength, slotTime } from '@/features/availability/time';
import type { BookedSession } from '@/lib/api';

/**
 * Kết quả sau khi gửi yêu cầu (UC-16 bước 16).
 *
 * Hai kết cục khác nhau hẳn nên nói rõ ra, đừng gộp thành một câu "thành công"
 * chung chung: buổi đã CONFIRMED thì Mentee cứ thế đến, còn PENDING thì vẫn phải
 * chờ Mentor đồng ý và có thể bị từ chối (BR-40).
 */
export function BookingResult({ session }: { session: BookedSession }) {
  const confirmed = session.status === 'CONFIRMED';

  return (
    <div className="mx-auto max-w-2xl">
      <Card className="p-6 sm:p-8">
        <div className="flex flex-col items-center text-center">
          {confirmed ? (
            <CheckCircle2 className="size-12 text-green-600" aria-hidden />
          ) : (
            <Hourglass className="size-12 text-accent-500" aria-hidden />
          )}

          <h1 className="mt-4 text-xl font-semibold text-gray-900">
            {confirmed
              ? 'Buổi mentoring đã được xác nhận'
              : 'Đã gửi yêu cầu tới Mentor'}
          </h1>

          <p className="mt-2 max-w-md text-sm leading-relaxed text-gray-600">
            {confirmed
              ? `${session.mentorName} bật tự động xác nhận, nên buổi hẹn của bạn được chốt ngay. Bạn nhớ có mặt đúng giờ nhé.`
              : `${session.mentorName} sẽ nhận được thông báo và phản hồi trong thời gian tới. Bạn sẽ được thông báo ngay khi có kết quả.`}
          </p>
        </div>

        <dl className="mt-6 space-y-3 rounded-lg bg-gray-50 px-4 py-4 text-sm">
          <Row icon={<Tag className="size-4" aria-hidden />} label="Chủ đề">
            {session.topicText}
          </Row>

          <Row
            icon={<CalendarDays className="size-4" aria-hidden />}
            label="Thời gian"
          >
            {slotTime(session.startAt)} – {slotTime(session.endAt)} ·{' '}
            {dayLabel(session.startAt.slice(0, 10))}{' '}
            <span className="text-gray-600">
              ({describeLength(session.durationMinutes)})
            </span>
          </Row>

          <Row
            icon={
              session.mode === 'ONLINE' ? (
                <Video className="size-4" aria-hidden />
              ) : (
                <MapPin className="size-4" aria-hidden />
              )
            }
            label="Hình thức"
          >
            {session.mode === 'ONLINE' ? 'Trực tuyến' : 'Gặp tại trường'}
          </Row>

          {session.meetingUrl && (
            <Row
              icon={<Video className="size-4" aria-hidden />}
              label="Link họp"
            >
              <a
                href={session.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-neu-600 hover:underline"
              >
                Mở link họp
                <ExternalLink className="size-3.5" aria-hidden />
              </a>
            </Row>
          )}

          {session.location && (
            <Row icon={<MapPin className="size-4" aria-hidden />} label="Địa điểm">
              {session.location}
            </Row>
          )}

          {session.respondBy && (
            <Row
              icon={<Clock className="size-4" aria-hidden />}
              label="Mentor cần phản hồi trước"
            >
              {slotTime(session.respondBy)} ·{' '}
              {dayLabel(session.respondBy.slice(0, 10))}
            </Row>
          )}
        </dl>

        {!confirmed && (
          <Alert tone="info" className="mt-4">
            Nếu Mentor không phản hồi kịp, yêu cầu sẽ tự hết hạn và bạn được
            thông báo để chọn giờ khác.
          </Alert>
        )}

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <ButtonLink href={`/mentors/${session.mentorId}`} variant="outline" fullWidth>
            Xem lại hồ sơ Mentor
          </ButtonLink>
          <ButtonLink href="/mentors" fullWidth>
            Tìm Mentor khác
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}

function Row({
  icon,
  label,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 shrink-0 text-gray-400">{icon}</span>
      <div className="min-w-0">
        <dt className="text-gray-500">{label}</dt>
        <dd className="font-medium break-words text-gray-900">{children}</dd>
      </div>
    </div>
  );
}
