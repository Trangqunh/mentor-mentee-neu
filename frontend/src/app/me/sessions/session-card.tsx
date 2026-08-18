'use client';

import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  ExternalLink,
  GraduationCap,
  Lock,
  MapPin,
  MessageSquare,
  Pencil,
  Star,
  Target,
  Trash2,
  UserX,
  Video,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { StarDisplay } from '@/components/ui/star-rating';
import { dayLabel, describeLength, slotTime } from '@/features/availability/time';
import {
  SESSION_STATUS_LABELS,
  SESSION_STATUS_TONES,
  cancelledByLabel,
  isUrgent,
  timeLeft,
} from '@/features/sessions/labels';
import { cn } from '@/lib/utils';
import type { SessionItem } from '@/lib/api';

/**
 * Một buổi hẹn trong danh sách.
 *
 * Thẻ này phục vụ cả hai vai nên nội dung đổi theo `viewerRole`: Mentor cần đọc
 * mục tiêu và nhu cầu của Mentee để quyết định nhận hay không (UC-17 bước 2),
 * còn Mentee chủ yếu cần biết buổi đến đâu rồi và vào đâu để gặp.
 *
 * Phần mục tiêu và nhu cầu đặt trong khối gập lại được: với Mentor ở tab cần
 * phản hồi thì mở sẵn, còn ở các tab khác thì gập cho danh sách dễ đọc.
 */
export interface SessionCardActions {
  onConfirm?: (session: SessionItem) => void;
  onReject?: (session: SessionItem) => void;
  onCancel?: (session: SessionItem) => void;
  onComplete?: (session: SessionItem) => void;
  onNoShow?: (session: SessionItem) => void;
  onReview?: (session: SessionItem) => void;
}

export function SessionCard({
  session,
  onConfirm,
  onReject,
  onCancel,
  onComplete,
  onNoShow,
  onReview,
}: { session: SessionItem } & SessionCardActions) {
  const asMentor = session.viewerRole === 'MENTOR';
  const [open, setOpen] = useState(asMentor && session.canRespond);

  const date = session.startAt.slice(0, 10);
  const isOnline = session.mode === 'ONLINE';

  return (
    <Card className="p-4 sm:p-5">
      {/* --- Đầu thẻ: bên còn lại và trạng thái ------------------------- */}
      <div className="flex items-start gap-3">
        <Avatar
          src={session.party.avatarUrl}
          name={session.party.fullName}
          size="md"
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {asMentor ? (
              <span className="font-semibold text-gray-900">
                {session.party.fullName}
              </span>
            ) : (
              <Link
                href={`/mentors/${session.party.id}`}
                className="font-semibold text-gray-900 hover:text-neu-700 hover:underline"
              >
                {session.party.fullName}
              </Link>
            )}

            <Badge tone={SESSION_STATUS_TONES[session.status]}>
              {SESSION_STATUS_LABELS[session.status]}
            </Badge>

            {session.autoConfirmed && (
              <Badge tone="neutral">Tự động xác nhận</Badge>
            )}
          </div>

          {/* Mentor xem thì cần biết Mentee là sinh viên khóa nào, ngành gì */}
          {asMentor && (session.party.cohortYear || session.party.majorName) && (
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-gray-500">
              <GraduationCap className="size-3.5" aria-hidden />
              {[
                session.party.cohortYear && `Khóa ${session.party.cohortYear}`,
                session.party.majorName,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}

          {!asMentor && session.party.headline && (
            <p className="mt-0.5 truncate text-xs text-gray-500">
              {session.party.headline}
            </p>
          )}

          <p className="mt-1.5 font-medium text-gray-900">{session.topicText}</p>
        </div>
      </div>

      {/* --- Thời gian và hình thức -------------------------------------- */}
      <dl className="mt-3.5 grid gap-2 text-sm sm:grid-cols-2">
        <div className="flex gap-2">
          <CalendarDays className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
          <div>
            <dt className="sr-only">Thời gian</dt>
            <dd className="text-gray-900">
              {slotTime(session.startAt)} – {slotTime(session.endAt)}
              <span className="text-gray-500">
                {' · '}
                {dayLabel(date)}
              </span>
            </dd>
            <dd className="text-xs text-gray-500">
              {describeLength(session.durationMinutes)}
            </dd>
          </div>
        </div>

        <div className="flex gap-2">
          {isOnline ? (
            <Video className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
          ) : (
            <MapPin className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
          )}
          <div className="min-w-0">
            <dt className="sr-only">Hình thức</dt>
            <dd className="text-gray-900">
              {isOnline ? 'Trực tuyến' : 'Gặp tại trường'}
            </dd>

            {session.meetingUrl && (
              <dd>
                <a
                  href={session.meetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-neu-600 hover:underline"
                >
                  Mở link họp
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              </dd>
            )}
            {session.location && (
              <dd className="text-xs break-words text-gray-600">
                {session.location}
              </dd>
            )}
          </div>
        </div>
      </dl>

      {/* --- BR-45 · Mốc phải phản hồi trước ---------------------------- */}
      {session.status === 'PENDING' && session.respondBy && (
        <p
          className={cn(
            'mt-3 flex items-center gap-2 rounded-lg px-3 py-2 text-sm',
            isUrgent(session.respondBy)
              ? 'bg-red-50 text-red-700'
              : 'bg-accent-50 text-accent-600',
          )}
        >
          <Clock className="size-4 shrink-0" aria-hidden />
          {asMentor ? 'Cần phản hồi trước khi hết hạn' : 'Mentor cần phản hồi'}:{' '}
          <strong>{timeLeft(session.respondBy)}</strong>
        </p>
      )}

      {/* --- Nội dung yêu cầu (UC-17 bước 2) ---------------------------- */}
      <div className="mt-3 border-t border-gray-100 pt-3">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full items-center gap-1.5 text-sm font-medium text-neu-700 hover:underline"
        >
          <ChevronDown
            className={cn('size-4 transition-transform', open && 'rotate-180')}
            aria-hidden
          />
          {open ? 'Ẩn nội dung yêu cầu' : 'Xem nội dung yêu cầu'}
        </button>

        {open && (
          <dl className="mt-3 space-y-3 text-sm">
            <div className="flex gap-2.5">
              <Target className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
              <div>
                <dt className="text-gray-500">
                  {asMentor ? 'Mentee muốn đạt được' : 'Mục tiêu của bạn'}
                </dt>
                <dd className="whitespace-pre-line text-gray-900">
                  {session.goal}
                </dd>
              </div>
            </div>

            <div className="flex gap-2.5">
              <MessageSquare
                className="mt-0.5 size-4 shrink-0 text-gray-400"
                aria-hidden
              />
              <div>
                <dt className="text-gray-500">Tình hình hiện tại</dt>
                <dd className="whitespace-pre-line text-gray-900">
                  {session.supportContent}
                </dd>
              </div>
            </div>

            {session.menteeMessage && (
              <div className="flex gap-2.5">
                <MessageSquare
                  className="mt-0.5 size-4 shrink-0 text-gray-400"
                  aria-hidden
                />
                <div>
                  <dt className="text-gray-500">Lời nhắn</dt>
                  <dd className="whitespace-pre-line text-gray-900">
                    {session.menteeMessage}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        )}
      </div>

      {/* --- Ghi chú, lý do từ chối, lý do hủy --------------------------- */}
      {session.mentorNote && (
        <p className="mt-3 rounded-lg bg-neu-50 px-3.5 py-2.5 text-sm text-neu-800">
          <span className="font-medium">Ghi chú của Mentor: </span>
          {session.mentorNote}
        </p>
      )}

      {session.rejectReason && (
        <p className="mt-3 flex gap-2 rounded-lg bg-gray-50 px-3.5 py-2.5 text-sm text-gray-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
          <span>
            <span className="font-medium">Lý do không nhận: </span>
            {session.rejectReason}
          </span>
        </p>
      )}

      {session.cancelReason && (
        <p className="mt-3 flex gap-2 rounded-lg bg-gray-50 px-3.5 py-2.5 text-sm text-gray-700">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
          <span>
            <span className="font-medium">
              {cancelledByLabel(session.cancelledByRole, session.viewerRole)}:{' '}
            </span>
            {session.cancelReason}
          </span>
        </p>
      )}

      {session.noShowReason && (
        <p className="mt-3 flex gap-2 rounded-lg bg-gray-50 px-3.5 py-2.5 text-sm text-gray-700">
          <UserX className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
          <span>
            <span className="font-medium">Ghi nhận vắng mặt: </span>
            {session.noShowReason}
          </span>
        </p>
      )}

      {/* Ghi chú riêng chỉ hiện với Mentor của buổi đó (BR-63) */}
      {session.mentorPrivateNote && (
        <p className="mt-3 flex gap-2 rounded-lg bg-accent-50 px-3.5 py-2.5 text-sm text-accent-600">
          <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <span className="font-medium">Ghi chú riêng của bạn: </span>
            {session.mentorPrivateNote}
            <span className="mt-0.5 block text-xs">Mentee không thấy nội dung này.</span>
          </span>
        </p>
      )}

      {/* --- Mentor chốt kết quả buổi đã diễn ra (BR-52, BR-53, BR-54) -- */}
      {session.canComplete && session.autoCompleteAt && (
        <p className="mt-3 flex items-center gap-2 rounded-lg bg-neu-50 px-3.5 py-2 text-sm text-neu-800">
          <Clock className="size-4 shrink-0" aria-hidden />
          Chưa chốt thì hệ thống tự ghi nhận hoàn thành{' '}
          <strong>{timeLeft(session.autoCompleteAt)}</strong>
        </p>
      )}

      {/* --- Đánh giá của Mentee (M-13) ---------------------------------- */}
      {session.review && (
        <div className="mt-3 rounded-lg bg-gray-50 px-3.5 py-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <StarDisplay rating={session.review.rating} />
            <span className="text-sm font-medium text-gray-800">
              {asMentor ? 'Mentee đã đánh giá' : 'Đánh giá của bạn'}
            </span>

            {/* BR-61 · Chủ đánh giá vẫn thấy đánh giá của mình kèm nhãn đã bị ẩn */}
            {session.review.isHidden && (
              <Badge tone="red">Đã bị ẩn bởi quản trị viên</Badge>
            )}
          </div>

          {session.review.comment && (
            <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-gray-700">
              {session.review.comment}
            </p>
          )}

          {/* BR-60 · Sửa được trong 24 giờ kể từ khi gửi */}
          {session.review.canEdit && onReview && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => onReview(session)}>
                <Pencil className="size-3.5" aria-hidden />
                Sửa đánh giá
              </Button>
              <span className="text-xs text-gray-500">
                còn {timeLeft(session.review.editableUntil).replace('còn ', '')} để sửa
              </span>
            </div>
          )}
        </div>
      )}

      {/* --- Hành động ---------------------------------------------------- */}
      {(session.canRespond ||
        session.canComplete ||
        session.canCancel ||
        session.canReview) && (
        <div className="mt-4 flex flex-col gap-2.5 border-t border-gray-100 pt-4 sm:flex-row sm:flex-wrap">
          {/* BR-43 · Mentor phản hồi yêu cầu đang chờ */}
          {session.canRespond && onConfirm && (
            <Button onClick={() => onConfirm(session)} className="sm:flex-1">
              <Check className="size-4" aria-hidden />
              Xác nhận buổi hẹn
            </Button>
          )}
          {session.canRespond && onReject && (
            <Button
              variant="outline"
              onClick={() => onReject(session)}
              className="sm:flex-1"
            >
              <X className="size-4" aria-hidden />
              Không nhận
            </Button>
          )}

          {/* BR-52 · Mentor chốt kết quả buổi đã diễn ra */}
          {session.canComplete && onComplete && (
            <Button onClick={() => onComplete(session)} className="sm:flex-1">
              <CheckCheck className="size-4" aria-hidden />
              Đã hoàn thành
            </Button>
          )}
          {session.canMarkNoShow && onNoShow && (
            <Button
              variant="outline"
              onClick={() => onNoShow(session)}
              className="sm:flex-1"
            >
              <UserX className="size-4" aria-hidden />
              Mentee vắng mặt
            </Button>
          )}

          {/* BR-57 · Mentee đánh giá buổi đã hoàn thành */}
          {session.canReview && onReview && (
            <Button onClick={() => onReview(session)} className="sm:flex-1">
              <Star className="size-4" aria-hidden />
              Đánh giá Mentor
            </Button>
          )}

          {/* BR-48 · Hủy buổi, cả hai bên đều được */}
          {session.canCancel && onCancel && (
            <Button
              variant="ghost"
              onClick={() => onCancel(session)}
              className="text-red-600 hover:bg-red-50 sm:flex-1"
            >
              <Trash2 className="size-4" aria-hidden />
              Hủy buổi hẹn
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
