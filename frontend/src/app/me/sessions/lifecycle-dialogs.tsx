'use client';

import { CheckCheck, Loader2, Trash2, UserX } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { dayLabel, slotTime } from '@/features/availability/time';
import type { SessionItem } from '@/lib/api';

/** BR-49, BR-54 · Lý do hủy sớm và lý do vắng mặt đều tối thiểu 10 ký tự */
const REASON_MIN = 10;

/**
 * BR-48b · Hủy muộn cần giải thích dài hơn.
 *
 * Lấy đúng con số backend kiểm, nên không có cảnh nút bấm được rồi server từ
 * chối — cùng cách đã làm với ADMIN_REASON_MIN và NEED_MIN.
 */
const LATE_REASON_MIN = 30;

const REASON_MAX = 1000;

function When({ session }: { session: SessionItem }) {
  return (
    <>
      Buổi với <strong>{session.party.fullName}</strong> lúc{' '}
      {slotTime(session.startAt)} · {dayLabel(session.startAt.slice(0, 10))}.
    </>
  );
}

/** Ô nhập lý do dùng chung cho hủy và vắng mặt */
function ReasonField({
  label,
  placeholder,
  value,
  touched,
  min = REASON_MIN,
  onChange,
  onBlur,
}: {
  label: string;
  placeholder: string;
  value: string;
  touched: boolean;
  /** Ngưỡng đổi theo loại hủy (BR-48b), mặc định là ngưỡng thường */
  min?: number;
  onChange: (v: string) => void;
  onBlur: () => void;
}) {
  const trimmed = value.trim();
  const tooShort = trimmed.length < min;

  return (
    <Field
      label={label}
      required
      error={touched && tooShort ? `Cần ít nhất ${min} ký tự.` : undefined}
      hint={
        trimmed.length === 0
          ? `Tối thiểu ${min} ký tự`
          : tooShort
            ? `Cần thêm ${min - trimmed.length} ký tự`
            : `${trimmed.length}/${REASON_MAX} ký tự`
      }
    >
      {({ id, invalid }) => (
        <Textarea
          id={id}
          invalid={invalid}
          value={value}
          maxLength={REASON_MAX}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
        />
      )}
    </Field>
  );
}

/**
 * UC-22 · Hộp thoại hủy buổi hẹn.
 *
 * Nói thẳng ba điều trước khi người dùng bấm: bên còn lại sẽ được thông báo,
 * thao tác không hoàn tác được, và muốn đổi giờ thì hủy rồi đặt lại (BR-56).
 * Điều thứ ba quan trọng vì "đổi giờ" là nhu cầu tự nhiên mà hệ thống không có,
 * nên phải chỉ đường thay vì để người dùng đi tìm.
 *
 * MỘT HỘP THOẠI, HAI MỨC ĐỘ (BR-48, BR-48b). Hủy muộn không phải một chức năng
 * khác nên không tách hộp thoại riêng — chỉ đổi cảnh báo, ngưỡng độ dài lý do
 * và chữ trên nút. Người dùng vẫn đang làm cùng một việc, chỉ là ở thời điểm
 * mà việc đó gây thiệt hại thật cho bên kia, nên phải nói rõ điều đó ra.
 *
 * Cố ý KHÔNG chặn. Chặn nút Hủy lúc này không làm buổi hẹn diễn ra được, nó chỉ
 * khiến bên còn lại không được báo trước — xem phần lập luận ở `cancelKind`
 * trong backend/src/sessions/session-rules.ts.
 */
export function CancelDialog({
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

  const isLate = session.cancelKind === 'LATE';
  const min = isLate ? LATE_REASON_MIN : REASON_MIN;
  const trimmed = reason.trim();

  return (
    <Modal
      open
      title={isLate ? 'Hủy buổi hẹn sát giờ' : 'Hủy buổi hẹn'}
      description={<When session={session} />}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Không hủy nữa
          </Button>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => {
              setTouched(true);
              if (trimmed.length >= min) onSubmit(trimmed);
            }}
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Đang hủy…
              </>
            ) : (
              <>
                <Trash2 className="size-4" aria-hidden />
                {isLate ? 'Vẫn hủy buổi hẹn' : 'Hủy buổi hẹn'}
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {isLate ? (
          <Alert tone="warning" title="Còn dưới 24 giờ trước giờ hẹn">
            {session.party.fullName} gần như không còn thời gian sắp xếp việc
            khác, và khung giờ này cũng khó có người đặt lại kịp. Lượt hủy sẽ
            được ghi nhận là <strong>hủy sát giờ</strong> trong lịch sử của bạn.
            Hủy muộn nhiều lần trong 30 ngày sẽ sinh cảnh báo cho Quản trị viên.
          </Alert>
        ) : (
          <Alert tone="warning" title="Không hoàn tác được">
            {session.party.fullName} sẽ nhận được thông báo kèm lý do bạn viết.
            Khung giờ này sẽ mở lại cho người khác đặt ngay.
          </Alert>
        )}

        <ReasonField
          label={isLate ? 'Chuyện gì đã xảy ra' : 'Lý do hủy'}
          min={min}
          placeholder={
            isLate
              ? 'Ví dụ: Mình vừa có việc gia đình đột xuất phải về quê ngay tối nay, thành thật xin lỗi bạn vì báo quá gấp.'
              : 'Ví dụ: Mình có việc gia đình đột xuất, xin lỗi bạn.'
          }
          value={reason}
          touched={touched}
          onChange={setReason}
          onBlur={() => setTouched(true)}
        />

        <p className="text-xs leading-relaxed text-gray-500">
          {isLate ? (
            <>
              Báo sớm vẫn tốt hơn không báo. Nếu bạn không hủy mà cũng không đến,
              bên còn lại sẽ chờ mà không biết chuyện gì.
            </>
          ) : (
            <>
              Muốn đổi sang giờ khác? Hệ thống không đổi giờ trực tiếp được. Bạn
              hủy buổi này rồi đặt lại giờ mới nhé.
            </>
          )}
        </p>

        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Modal>
  );
}

/**
 * UC-23 · Hộp thoại đánh dấu buổi đã hoàn thành.
 *
 * Ô ghi chú ở đây là ghi chú RIÊNG của mentor (BR-63) — khác hẳn ô ghi chú lúc
 * xác nhận, cái đó gửi cho mentee. Hai ô dễ lẫn nên phải nói rõ ngay trên nhãn.
 */
export function CompleteDialog({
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
  onSubmit: (privateNote: string | null) => void;
}) {
  const [note, setNote] = useState('');

  if (!session) return null;

  return (
    <Modal
      open
      title="Đánh dấu buổi đã hoàn thành"
      description={<When session={session} />}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Để sau
          </Button>
          <Button disabled={busy} onClick={() => onSubmit(note.trim() || null)}>
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Đang ghi nhận…
              </>
            ) : (
              <>
                <CheckCheck className="size-4" aria-hidden />
                Đã hoàn thành
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Alert tone="info">
          Buổi này sẽ được tính vào số buổi hoàn thành của cả hai bên, và{' '}
          {session.party.fullName} sẽ được nhắc viết đánh giá cho bạn.
        </Alert>

        <Field
          label="Ghi chú riêng của bạn"
          hint="Không bắt buộc. Chỉ bạn và Quản trị viên xem được — Mentee KHÔNG thấy nội dung này."
        >
          {({ id, invalid }) => (
            <Textarea
              id={id}
              invalid={invalid}
              value={note}
              maxLength={REASON_MAX}
              className="min-h-20"
              placeholder="Ví dụ: Mentee chuẩn bị khá tốt, cần luyện thêm phần trả lời tình huống."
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
 * UC-23 · Hộp thoại đánh dấu vắng mặt (BR-54).
 *
 * Hậu quả nặng hơn "hoàn thành" nên nói rõ: buổi không được tính, và mentee
 * không đánh giá được. Cũng nhắc rằng chỉ làm được trong 48 giờ.
 */
export function NoShowDialog({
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

  return (
    <Modal
      open
      title="Đánh dấu Mentee vắng mặt"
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
              if (trimmed.length >= REASON_MIN) onSubmit(trimmed);
            }}
          >
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Đang ghi nhận…
              </>
            ) : (
              <>
                <UserX className="size-4" aria-hidden />
                Ghi nhận vắng mặt
              </>
            )}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Alert tone="warning" title="Cân nhắc trước khi ghi nhận">
          Buổi này sẽ không được tính vào số buổi hoàn thành của hai bên, và
          Mentee không đánh giá được buổi này. Nếu buổi vẫn diễn ra dù có sự cố
          nhỏ, bạn nên chọn &ldquo;Đã hoàn thành&rdquo; thay vì mục này.
        </Alert>

        <ReasonField
          label="Chuyện gì đã xảy ra"
          placeholder="Ví dụ: Mình đã chờ 20 phút trong phòng họp nhưng bạn ấy không vào."
          value={reason}
          touched={touched}
          onChange={setReason}
          onBlur={() => setTouched(true)}
        />

        {error && <Alert tone="error">{error}</Alert>}
      </div>
    </Modal>
  );
}
