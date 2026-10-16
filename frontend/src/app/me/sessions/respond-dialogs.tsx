'use client';

import { Check, Loader2, X } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, TextInput, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { dayLabel, slotTime } from '@/features/availability/time';
import type { ConfirmSessionInput, SessionItem } from '@/lib/api';

/** BR-44 · Lý do từ chối tối thiểu 10 ký tự */
const REASON_MIN = 10;
const REASON_MAX = 1000;

function When({ session }: { session: SessionItem }) {
  return (
    <>
      Buổi với <strong>{session.party.fullName}</strong> lúc{' '}
      {slotTime(session.startAt)} · {dayLabel(session.startAt.slice(0, 10))}.
    </>
  );
}

/**
 * UC-17 bước 5 · Hộp thoại xác nhận.
 *
 * Ô link họp hoặc địa điểm được điền sẵn giá trị mặc định của Mentor và cho sửa.
 * Mentor đã khai một lần ở trang Lịch nhận hẹn thì phần lớn trường hợp chỉ cần
 * bấm xác nhận, nhưng vẫn sửa được cho buổi lẻ cần link riêng.
 *
 * Giá trị mặc định lấy từ đâu: backend đã gán sẵn vào buổi hẹn khi Mentor bật tự
 * động xác nhận, còn ở đây buổi còn PENDING nên chưa có. Vì vậy ô để trống và
 * backend sẽ tự lấy mặc định nếu Mentor không nhập (BR-47) — không cần gọi thêm
 * một lượt API chỉ để lấy hai chuỗi.
 */
/**
 * Gợi ý cho ô ghi chú Mentor gửi kèm khi xác nhận buổi hẹn.
 *
 * NGUYÊN TẮC CHỌN VÍ DỤ: chỉ gợi ý những việc Mentee làm được BẰNG chính hệ
 * thống này, hoặc không cần hệ thống nào cả.
 *
 * Bản trước ghi "Em gửi trước CV cho anh xem nhé". Câu đó không thực hiện được:
 * hệ thống không có chức năng gửi tệp, và Mentee cũng không thấy email của
 * Mentor nên không có kênh nào để gửi. Một lời nhắc mà người nhận không có cách
 * nào làm theo thì tệ hơn là không gợi ý gì.
 *
 * Ví dụ hiện tại — chuẩn bị sẵn câu hỏi — không cần chức năng nào cả, và đúng
 * là việc hữu ích nhất Mentee có thể làm trước buổi hẹn.
 */
const NOTE_PLACEHOLDER =
  'Ví dụ: Em chuẩn bị trước 2–3 câu muốn hỏi để buổi mình đi vào trọng tâm nhé.';

export function ConfirmDialog({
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
  onSubmit: (input: ConfirmSessionInput) => void;
}) {
  const [meetingUrl, setMeetingUrl] = useState('');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');

  if (!session) return null;
  const isOnline = session.mode === 'ONLINE';

  return (
    <Modal
      open
      title="Xác nhận buổi hẹn"
      description={<When session={session} />}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Để sau
          </Button>
          <Button
            disabled={busy}
            onClick={() =>
              onSubmit({
                meetingUrl: isOnline ? meetingUrl.trim() || null : null,
                location: isOnline ? null : location.trim() || null,
                mentorNote: note.trim() || null,
              })
            }
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Đang xác nhận…
              </>
            ) : (
              <>
                <Check className="size-4" aria-hidden />
                Xác nhận
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {isOnline ? (
          <Field
            label="Link họp"
            hint="Để trống thì hệ thống dùng link mặc định trong hồ sơ Mentor của bạn."
          >
            {({ id, invalid }) => (
              <TextInput
                id={id}
                invalid={invalid}
                type="url"
                inputMode="url"
                value={meetingUrl}
                placeholder="https://meet.google.com/…"
                onChange={(e) => setMeetingUrl(e.target.value)}
              />
            )}
          </Field>
        ) : (
          <Field
            label="Địa điểm gặp"
            hint="Để trống thì hệ thống dùng địa điểm mặc định trong hồ sơ Mentor của bạn."
          >
            {({ id, invalid }) => (
              <TextInput
                id={id}
                invalid={invalid}
                value={location}
                placeholder="Ví dụ: Sảnh nhà A2, Đại học Kinh tế Quốc dân"
                onChange={(e) => setLocation(e.target.value)}
              />
            )}
          </Field>
        )}

        <Field label="Ghi chú gửi kèm cho Mentee" hint="Không bắt buộc">
          {({ id, invalid }) => (
            <Textarea
              id={id}
              invalid={invalid}
              value={note}
              maxLength={REASON_MAX}
              className="min-h-20"
              placeholder={NOTE_PLACEHOLDER}
              onChange={(e) => setNote(e.target.value)}
            />
          )}
        </Field>

        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Modal>
  );
}

/**
 * UC-18 · Hộp thoại từ chối.
 *
 * Lý do là bắt buộc (BR-44) và được gửi kèm trong thông báo cho Mentee. Nhắc
 * điều đó ngay trên hộp thoại để Mentor biết mình đang viết cho ai đọc — khác
 * hẳn với một ô "lý do" mà người dùng tưởng chỉ lưu nội bộ.
 */
export function RejectDialog({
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
  onSubmit: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  if (!session) return null;

  const trimmed = reason.trim();
  const tooShort = trimmed.length < REASON_MIN;

  return (
    <Modal
      open
      title="Không nhận yêu cầu này"
      description={<When session={session} />}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Quay lại
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => {
              setTouched(true);
              if (!tooShort) onSubmit(trimmed);
            }}
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Đang gửi…
              </>
            ) : (
              <>
                <X className="size-4" aria-hidden />
                Gửi từ chối
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Alert tone="info">
          Lý do bạn viết sẽ được gửi cho Mentee. Một câu giải thích ngắn giúp bạn
          ấy hiểu và tìm Mentor phù hợp hơn.
        </Alert>

        <Field
          label="Lý do không nhận"
          required
          error={
            touched && tooShort
              ? `Cần ít nhất ${REASON_MIN} ký tự.`
              : undefined
          }
          hint={
            trimmed.length === 0
              ? `Tối thiểu ${REASON_MIN} ký tự`
              : tooShort
                ? `Cần thêm ${REASON_MIN - trimmed.length} ký tự`
                : `${trimmed.length}/${REASON_MAX} ký tự`
          }
        >
          {({ id, invalid }) => (
            <Textarea
              id={id}
              invalid={invalid}
              value={reason}
              maxLength={REASON_MAX}
              placeholder="Ví dụ: Xin lỗi bạn, giờ này mình có việc gấp không thể tham gia."
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched(true)}
            />
          )}
        </Field>

        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Modal>
  );
}
