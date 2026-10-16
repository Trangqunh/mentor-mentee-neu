import { Clock, MessageSquare, Star, Video } from 'lucide-react';
import Link from 'next/link';
import { Avatar } from '@/components/ui/avatar';
import { Badge, Card } from '@/components/ui/card';
import {
  ACCEPTED_MODE_LABELS,
  MENTOR_TYPE_LABELS,
} from '@/features/mentors/labels';
import type { MentorCard as MentorCardData } from '@/lib/api';

export function MentorCard({ mentor }: { mentor: MentorCardData }) {
  // API chỉ trả tối đa 3 lĩnh vực nhưng fieldCount là tổng thật, nên phần dư
  // tính từ fieldCount mới đúng. Dùng max 0 để phòng dữ liệu cũ thiếu fieldCount.
  const hiddenFieldCount = Math.max(0, mentor.fieldCount - mentor.fields.length);

  return (
    <Card className="flex h-full flex-col p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start gap-3.5">
        <Avatar src={mentor.avatarUrl} name={mentor.fullName} size="lg" />

        <div className="min-w-0 flex-1">
          <Link
            href={`/mentors/${mentor.id}`}
            className="font-semibold text-gray-900 hover:text-neu-700 hover:underline"
          >
            {mentor.fullName}
          </Link>

          {mentor.headline && (
            <p className="mt-0.5 line-clamp-2 text-sm text-gray-600">
              {mentor.headline}
            </p>
          )}

          <div className="mt-1.5 flex items-center gap-1.5 text-sm">
            {mentor.ratingAvg !== null ? (
              <>
                <Star
                  className="size-4 fill-accent-500 text-accent-500"
                  aria-hidden
                />
                <span className="font-medium text-gray-900">
                  {mentor.ratingAvg.toFixed(1)}
                </span>
                <span className="text-gray-500">
                  · {mentor.ratingCount} đánh giá
                </span>
              </>
            ) : (
              <span className="text-gray-500">
                {mentor.ratingCount > 0
                  ? `${mentor.ratingCount} đánh giá · chưa đủ để công bố điểm`
                  : 'Chưa có đánh giá'}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-1.5">
        <Badge tone="blue">{MENTOR_TYPE_LABELS[mentor.mentorType]}</Badge>
        {mentor.fields.map((f) => (
          <Badge key={f.id}>{f.name}</Badge>
        ))}
        {hiddenFieldCount > 0 && (
          <Badge>
            +{hiddenFieldCount}
            <span className="sr-only"> lĩnh vực khác</span>
          </Badge>
        )}
      </div>

      <dl className="mt-4 space-y-1.5 text-sm text-gray-600">
        <div className="flex items-center gap-2">
          <Clock className="size-4 shrink-0 text-gray-400" aria-hidden />
          <dt className="sr-only">Thời lượng mỗi buổi</dt>
          <dd>{mentor.sessionDurationMinutes} phút mỗi buổi</dd>
        </div>
        <div className="flex items-center gap-2">
          <Video className="size-4 shrink-0 text-gray-400" aria-hidden />
          <dt className="sr-only">Hình thức</dt>
          <dd>{ACCEPTED_MODE_LABELS[mentor.acceptedMode]}</dd>
        </div>
        <div className="flex items-center gap-2">
          <MessageSquare className="size-4 shrink-0 text-gray-400" aria-hidden />
          <dt className="sr-only">Chủ đề và số buổi</dt>
          <dd>
            {mentor.topicCount} chủ đề · {mentor.completedSessionCount} buổi đã
            hoàn thành
          </dd>
        </div>
      </dl>

      <Link
        href={`/mentors/${mentor.id}`}
        className="mt-4 inline-flex h-10 items-center justify-center rounded-lg border border-neu-200 bg-white text-sm font-medium text-neu-700 transition-colors hover:border-neu-300 hover:bg-neu-50"
      >
        Xem hồ sơ
      </Link>
    </Card>
  );
}
