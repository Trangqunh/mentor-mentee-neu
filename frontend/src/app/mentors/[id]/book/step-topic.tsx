'use client';

import { Check, PenLine } from 'lucide-react';
import { Field, TextInput } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import type { MentorDetail } from '@/lib/api';

/** BR-38 · Độ dài tên chủ đề Mentee tự nhập */
export const TOPIC_TEXT_MAX = 200;

/** Giá trị đại diện lựa chọn "Chủ đề khác" trong danh sách */
export const OTHER_TOPIC = 'OTHER';

/**
 * Bước 1 · Chọn chủ đề (UC-16 bước 2).
 *
 * Danh sách chủ đề do Mentor tự khai ở M-04. Luôn có thêm lựa chọn "Chủ đề
 * khác" để Mentee nêu nhu cầu không nằm trong danh sách — bỏ nó đi thì những
 * nhu cầu hơi lệch khỏi danh sách sẽ không đặt được (BR-38).
 */
export function StepTopic({
  topics,
  selected,
  topicText,
  error,
  onSelect,
  onTopicTextChange,
}: {
  topics: MentorDetail['topics'];
  /** Mã chủ đề, hoặc OTHER, hoặc null khi chưa chọn */
  selected: string | null;
  topicText: string;
  error?: string;
  onSelect: (value: string) => void;
  onTopicTextChange: (value: string) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">
          Bạn muốn trao đổi về điều gì?
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Chọn một chủ đề Mentor nhận hỗ trợ, hoặc tự nêu nhu cầu của bạn.
        </p>
      </div>

      <ul className="space-y-2.5" role="radiogroup" aria-label="Chủ đề mentoring">
        {topics.map((topic) => {
          const active = selected === topic.id;
          return (
            <li key={topic.id}>
              <button
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelect(topic.id)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-lg border px-4 py-3.5 text-left transition-colors',
                  active
                    ? 'border-neu-600 bg-neu-50 ring-1 ring-neu-600'
                    : 'border-gray-200 bg-white hover:border-neu-300 hover:bg-neu-50/50',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border',
                    active
                      ? 'border-neu-600 bg-neu-600 text-white'
                      : 'border-gray-300 bg-white',
                  )}
                  aria-hidden
                >
                  {active && <Check className="size-3.5" strokeWidth={3} />}
                </span>

                <span className="min-w-0">
                  <span className="block font-medium text-gray-900">
                    {topic.title}
                  </span>
                  {topic.description && (
                    <span className="mt-0.5 block text-sm leading-relaxed text-gray-600">
                      {topic.description}
                    </span>
                  )}
                  {topic.field && (
                    <span className="mt-1.5 inline-flex rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-neu-700 ring-1 ring-neu-100">
                      {topic.field.name}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}

        <li>
          <button
            type="button"
            role="radio"
            aria-checked={selected === OTHER_TOPIC}
            onClick={() => onSelect(OTHER_TOPIC)}
            className={cn(
              'flex w-full items-center gap-3 rounded-lg border border-dashed px-4 py-3.5 text-left transition-colors',
              selected === OTHER_TOPIC
                ? 'border-neu-600 bg-neu-50 ring-1 ring-neu-600'
                : 'border-gray-300 bg-white hover:border-neu-300 hover:bg-neu-50/50',
            )}
          >
            <PenLine className="size-4.5 shrink-0 text-gray-400" aria-hidden />
            <span className="font-medium text-gray-900">Chủ đề khác</span>
          </button>
        </li>
      </ul>

      {selected === OTHER_TOPIC && (
        <Field
          label="Chủ đề bạn muốn trao đổi"
          required
          error={error}
          hint={`Còn ${TOPIC_TEXT_MAX - topicText.length} ký tự`}
        >
          {({ id, invalid }) => (
            <TextInput
              id={id}
              invalid={invalid}
              value={topicText}
              maxLength={TOPIC_TEXT_MAX}
              placeholder="Ví dụ: Chuẩn bị phỏng vấn thực tập ngân hàng"
              onChange={(e) => onTopicTextChange(e.target.value)}
            />
          )}
        </Field>
      )}

      {error && selected !== OTHER_TOPIC && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
