'use client';

import { CalendarDays, MapPin, Tag, Video } from 'lucide-react';
import { Field, Textarea } from '@/components/ui/field';
import { dayLabel, describeLength, slotTime } from '@/features/availability/time';
import type { SessionMode } from '@/lib/api';

/** BR-39 · Mục tiêu và Nội dung cần hỗ trợ, mỗi phần 20–1000 ký tự */
export const NEED_MIN = 20;
export const NEED_MAX = 1000;

export interface NeedsDraft {
  goal: string;
  supportContent: string;
  menteeMessage: string;
}

/**
 * Bước 3 · Mô tả nhu cầu (UC-16 bước 9–11).
 *
 * Mục tiêu và Nội dung cần hỗ trợ là phần quan trọng nhất của cả luồng: đây là
 * thứ Mentor đọc để quyết định nhận hay không. Vì vậy có mức tối thiểu 20 ký tự
 * (BR-39) — để tránh những yêu cầu chỉ ghi "em cần tư vấn" mà Mentor không biết
 * đầu vào là gì.
 */
export function StepDetails({
  summary,
  draft,
  errors,
  onChange,
}: {
  summary: {
    mentorName: string;
    topicText: string;
    startAt: string;
    durationMinutes: number;
    mode: SessionMode;
    location: string | null;
  };
  draft: NeedsDraft;
  errors: Partial<Record<keyof NeedsDraft, string>>;
  onChange: (patch: Partial<NeedsDraft>) => void;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">
          Mô tả nhu cầu của bạn
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Viết càng rõ thì Mentor càng dễ chuẩn bị đúng thứ bạn cần.
        </p>
      </div>

      {/* --- Xem lại lựa chọn ở hai bước trước ---------------------------- */}
      <dl className="space-y-2.5 rounded-lg bg-gray-50 px-4 py-3.5 text-sm">
        <div className="flex gap-2.5">
          <Tag className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
          <div className="min-w-0">
            <dt className="text-gray-500">Chủ đề</dt>
            <dd className="font-medium text-gray-900">{summary.topicText}</dd>
          </div>
        </div>

        <div className="flex gap-2.5">
          <CalendarDays
            className="mt-0.5 size-4 shrink-0 text-gray-400"
            aria-hidden
          />
          <div>
            <dt className="text-gray-500">Thời gian</dt>
            <dd className="font-medium text-gray-900">
              {slotTime(summary.startAt)} · {dayLabel(summary.startAt.slice(0, 10))}{' '}
              <span className="font-normal text-gray-600">
                ({describeLength(summary.durationMinutes)})
              </span>
            </dd>
          </div>
        </div>

        <div className="flex gap-2.5">
          {summary.mode === 'ONLINE' ? (
            <Video className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
          ) : (
            <MapPin className="mt-0.5 size-4 shrink-0 text-gray-400" aria-hidden />
          )}
          <div>
            <dt className="text-gray-500">Hình thức</dt>
            <dd className="font-medium text-gray-900">
              {summary.mode === 'ONLINE'
                ? 'Trực tuyến'
                : `Gặp tại trường${summary.location ? ` · ${summary.location}` : ''}`}
            </dd>
          </div>
        </div>
      </dl>

      {/* --- BR-39 ------------------------------------------------------- */}
      <Field
        label="Bạn muốn đạt được điều gì sau buổi này?"
        required
        error={errors.goal}
        hint={counterHint(draft.goal)}
      >
        {({ id, invalid }) => (
          <Textarea
            id={id}
            invalid={invalid}
            value={draft.goal}
            maxLength={NEED_MAX}
            placeholder="Ví dụ: Mình muốn biết cách trả lời câu hỏi về điểm yếu bản thân sao cho thật mà vẫn thuyết phục."
            onChange={(e) => onChange({ goal: e.target.value })}
          />
        )}
      </Field>

      <Field
        label="Tình hình hiện tại của bạn"
        required
        error={errors.supportContent}
        hint={counterHint(draft.supportContent)}
      >
        {({ id, invalid }) => (
          <Textarea
            id={id}
            invalid={invalid}
            value={draft.supportContent}
            maxLength={NEED_MAX}
            placeholder="Ví dụ: Mình đã qua vòng CV ở hai ngân hàng nhưng chưa từng đi phỏng vấn trực tiếp bao giờ."
            onChange={(e) => onChange({ supportContent: e.target.value })}
          />
        )}
      </Field>

      <Field
        label="Lời nhắn cho Mentor"
        error={errors.menteeMessage}
        hint="Không bắt buộc"
      >
        {({ id, invalid }) => (
          <Textarea
            id={id}
            invalid={invalid}
            value={draft.menteeMessage}
            maxLength={NEED_MAX}
            className="min-h-20"
            placeholder="Điều gì khác bạn muốn Mentor biết trước buổi hẹn?"
            onChange={(e) => onChange({ menteeMessage: e.target.value })}
          />
        )}
      </Field>
    </div>
  );
}

/** Nhắc còn thiếu bao nhiêu ký tự, thay vì chỉ báo lỗi sau khi bấm gửi */
function counterHint(value: string): string {
  const length = value.trim().length;
  if (length === 0) return `Tối thiểu ${NEED_MIN} ký tự`;
  if (length < NEED_MIN) return `Cần thêm ${NEED_MIN - length} ký tự`;
  return `${length}/${NEED_MAX} ký tự`;
}
