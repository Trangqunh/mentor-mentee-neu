'use client';

import { Loader2, Send } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { StarRating } from '@/components/ui/star-rating';
import { timeLeft } from '@/features/sessions/labels';
import type { SaveReviewInput, SessionItem } from '@/lib/api';

/** BR-59 · Nhận xét không bắt buộc, tối đa 1000 ký tự */
const COMMENT_MAX = 1000;

/**
 * UC-24 · Hộp thoại đánh giá Mentor.
 *
 * Một hộp thoại cho cả hai việc gửi mới và sửa, vì form giống nhau hoàn toàn.
 * Khác nhau chỉ ở tiêu đề và ở chỗ có điền sẵn giá trị cũ hay không, nên tách
 * thành hai component thì chỉ nhân đôi mã mà không rõ ràng hơn.
 *
 * Số sao là bắt buộc (BR-59), nhận xét thì không. Cố ý không bắt viết nhận xét:
 * bắt buộc thì người dùng sẽ gõ "ok" cho xong, mà một chữ "ok" không giúp gì cho
 * Mentor lẫn những Mentee đọc sau.
 */
export function ReviewDialog({
  session,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  session: SessionItem | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (input: SaveReviewInput) => void;
}) {
  const existing = session?.review ?? null;
  const isEditing = existing !== null;

  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [touched, setTouched] = useState(false);

  if (!session) return null;

  const missingRating = rating === 0;

  return (
    <Modal
      open
      title={isEditing ? 'Sửa đánh giá' : `Đánh giá ${session.party.fullName}`}
      description={
        isEditing ? (
          <>
            Bạn còn <strong>{timeLeft(existing.editableUntil)}</strong> để sửa
            đánh giá này.
          </>
        ) : (
          <>Buổi về &ldquo;{session.topicText}&rdquo; đã hoàn thành.</>
        )
      }
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Để sau
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              setTouched(true);
              if (!missingRating) {
                onSubmit({ rating, comment: comment.trim() || null });
              }
            }}
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Đang gửi…
              </>
            ) : (
              <>
                <Send className="size-4" aria-hidden />
                {isEditing ? 'Lưu thay đổi' : 'Gửi đánh giá'}
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-gray-800">
            Buổi mentoring này hữu ích với bạn ở mức nào?
            <span className="ml-0.5 text-red-600" aria-hidden>
              *
            </span>
          </p>

          <StarRating value={rating} onChange={setRating} disabled={busy} />

          {touched && missingRating && (
            <p role="alert" className="text-xs text-red-600">
              Bạn chọn số sao giúp mình nhé.
            </p>
          )}
        </div>

        <Field
          label="Nhận xét"
          hint={
            comment.trim().length === 0
              ? 'Không bắt buộc. Một vài câu cụ thể giúp Mentee khác chọn đúng Mentor.'
              : `${comment.trim().length}/${COMMENT_MAX} ký tự`
          }
        >
          {({ id, invalid }) => (
            <Textarea
              id={id}
              invalid={invalid}
              value={comment}
              maxLength={COMMENT_MAX}
              placeholder="Ví dụ: Chị tư vấn rất rõ ràng, mình biết chính xác phải làm gì tiếp theo."
              onChange={(e) => setComment(e.target.value)}
            />
          )}
        </Field>

        {!isEditing && (
          <p className="text-xs leading-relaxed text-gray-500">
            Đánh giá sẽ hiện công khai trên hồ sơ Mentor kèm tên bạn. Bạn sửa được
            trong 24 giờ đầu.
          </p>
        )}

        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Modal>
  );
}
