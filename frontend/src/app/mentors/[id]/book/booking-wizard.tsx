'use client';

import { ArrowLeft, ArrowRight, Loader2, Send } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import {
  ApiError,
  api,
  type BookedSession,
  type BookingCalendar,
  type MentorDetail,
  type SessionMode,
  type SlotHold,
} from '@/lib/api';
import { BookingResult } from './booking-result';
import { HoldTimer } from './hold-timer';
import { StepDetails, NEED_MIN, type NeedsDraft } from './step-details';
import { StepSlot } from './step-slot';
import { OTHER_TOPIC, StepTopic } from './step-topic';

const STEPS = ['Chủ đề', 'Giờ hẹn', 'Nhu cầu'] as const;

const EMPTY_NEEDS: NeedsDraft = {
  goal: '',
  supportContent: '',
  menteeMessage: '',
};

/**
 * Đặt lịch mentoring — wizard 3 bước (M-09, UC-16).
 *
 * ĐIỂM QUAN TRỌNG NHẤT CỦA MÀN HÌNH NÀY: nội dung Mentee đã nhập không bao giờ
 * bị xóa khi có sự cố. Hết thời gian giữ chỗ, giờ bị người khác lấy trước, hay
 * mạng lỗi — tất cả chỉ đưa người dùng về bước chọn giờ, còn phần mục tiêu và
 * nhu cầu vừa viết vẫn nguyên (ngoại lệ E5, E6 của UC-16). Bắt viết lại vài
 * trăm ký tự chỉ vì chậm mất mười phút là cách nhanh nhất để người dùng bỏ đi.
 *
 * Lượt giữ chỗ chỉ được tạo khi chuyển từ bước 2 sang bước 3, không phải ngay
 * lúc bấm vào giờ. Bấm xem qua vài giờ khác nhau là chuyện bình thường, giữ chỗ
 * ngay từ lúc đó sẽ khóa giờ của người khác một cách vô ích.
 */
export function BookingWizard({ mentorId }: { mentorId: string }) {
  const [mentor, setMentor] = useState<MentorDetail | null>(null);
  const [calendar, setCalendar] = useState<BookingCalendar | null>(null);
  const [loading, setLoading] = useState(true);
  const [fatal, setFatal] = useState<{ message: string; status: number } | null>(
    null,
  );

  const [step, setStep] = useState(1);
  const [topicChoice, setTopicChoice] = useState<string | null>(null);
  const [topicText, setTopicText] = useState('');
  const [startAt, setStartAt] = useState<string | null>(null);
  const [mode, setMode] = useState<SessionMode | null>(null);
  const [needs, setNeeds] = useState<NeedsDraft>(EMPTY_NEEDS);

  const [hold, setHold] = useState<SlotHold | null>(null);
  const [session, setSession] = useState<BookedSession | null>(null);

  const [busy, setBusy] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof NeedsDraft | 'topicText', string>>
  >({});

  // --- Tải dữ liệu --------------------------------------------------------

  const refreshCalendar = useCallback(async () => {
    try {
      const next = await api.bookingCalendar(mentorId);
      setCalendar(next);
      return next;
    } catch {
      // Lịch không tải lại được thì giữ bản cũ, người dùng vẫn bấm gửi được và
      // backend sẽ là bên phán quyết cuối cùng
      return null;
    }
  }, [mentorId]);

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const [detail, cal] = await Promise.all([
          api.mentorDetail(mentorId),
          api.bookingCalendar(mentorId),
        ]);
        if (!alive) return;

        setMentor(detail);
        setCalendar(cal);

        // Mentor chỉ nhận một hình thức thì không hỏi lại (BR-41)
        if (detail.acceptedMode !== 'BOTH') {
          setMode(detail.acceptedMode as SessionMode);
        }

        // Tải lại trang giữa lúc đang đặt: lượt giữ chỗ vẫn còn nên nhận lại,
        // giờ đã chọn được đánh dấu sẵn ở bước 2
        if (cal.hold && cal.hold.mentorId === mentorId) {
          setHold(cal.hold);
          setStartAt(cal.hold.startAt);
        }
      } catch (err) {
        if (!alive) return;
        const e = err as ApiError;
        setFatal({
          message: e.message ?? 'Không tải được thông tin Mentor.',
          status: e.status ?? 0,
        });
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [mentorId]);

  // --- Chủ đề đã chọn -----------------------------------------------------

  const chosenTopicText = useMemo(() => {
    if (topicChoice === OTHER_TOPIC) return topicText.trim();
    return mentor?.topics.find((t) => t.id === topicChoice)?.title ?? '';
  }, [topicChoice, topicText, mentor]);

  // --- Chuyển bước --------------------------------------------------------

  const goToTopic = () => {
    setStepError(null);
    setStep(1);
  };

  const submitTopic = () => {
    setStepError(null);
    setFieldErrors({});

    if (!topicChoice) {
      setStepError('Bạn chọn một chủ đề giúp mình nhé.');
      return;
    }
    if (topicChoice === OTHER_TOPIC && topicText.trim().length === 0) {
      setFieldErrors({ topicText: 'Vui lòng nhập chủ đề bạn muốn trao đổi.' });
      return;
    }

    setStep(2);
  };

  /** Bước 2 → 3: giữ chỗ trước, chỉ khi giữ được mới cho sang bước sau */
  const submitSlot = async () => {
    setStepError(null);
    setNotice(null);

    if (!startAt) {
      setStepError('Bạn chọn một giờ hẹn giúp mình nhé.');
      return;
    }
    if (!mode) {
      setStepError('Bạn chọn hình thức buổi hẹn giúp mình nhé.');
      return;
    }

    setBusy(true);
    try {
      const created = await api.createHold({ mentorId, startAt });
      setHold(created);
      setStep(3);
    } catch (err) {
      const e = err as ApiError;
      setStepError(e.message);

      // Giờ vừa bị người khác lấy hoặc không còn hợp lệ: bỏ chọn và làm mới
      // lịch để Mentee thấy ngay tình trạng thật (ngoại lệ E4)
      setStartAt(null);
      setHold(null);
      await refreshCalendar();
    } finally {
      setBusy(false);
    }
  };

  /** Bước 3 → 2: nhả chỗ ngay cho người khác thay vì để hết 10 phút */
  const backToSlot = async () => {
    setStepError(null);
    setNotice(null);
    setStep(2);
    setHold(null);
    setBusy(true);
    try {
      await api.releaseHold();
    } catch {
      // Nhả chỗ thất bại cũng không sao, lượt giữ chỗ tự hết sau 10 phút
    } finally {
      setBusy(false);
      await refreshCalendar();
    }
  };

  /**
   * Hết 10 phút giữ chỗ (ngoại lệ E5).
   *
   * Đưa về bước chọn giờ nhưng GIỮ NGUYÊN `needs`. Đây là lý do `needs` nằm ở
   * component cha chứ không nằm trong StepDetails.
   */
  const handleExpire = useCallback(() => {
    setHold(null);
    setStartAt(null);
    setStep(2);
    setStepError(null);
    setNotice(
      'Đã hết 10 phút giữ chỗ nên giờ hẹn được mở lại cho người khác. ' +
        'Phần bạn đã viết vẫn được giữ nguyên, bạn chỉ cần chọn lại giờ.',
    );
    void refreshCalendar();
  }, [refreshCalendar]);

  // --- Gửi yêu cầu --------------------------------------------------------

  const submitBooking = async () => {
    setStepError(null);
    setNotice(null);

    const errors: Partial<Record<keyof NeedsDraft, string>> = {};
    if (needs.goal.trim().length < NEED_MIN) {
      errors.goal = `Cần ít nhất ${NEED_MIN} ký tự để Mentor hiểu bạn cần gì.`;
    }
    if (needs.supportContent.trim().length < NEED_MIN) {
      errors.supportContent = `Cần ít nhất ${NEED_MIN} ký tự.`;
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (!startAt || !mode) {
      setStep(2);
      return;
    }

    setBusy(true);
    try {
      const created = await api.createBooking({
        mentorId,
        startAt,
        topicId: topicChoice === OTHER_TOPIC ? null : topicChoice,
        topicText: topicChoice === OTHER_TOPIC ? topicText.trim() : null,
        mode,
        goal: needs.goal.trim(),
        supportContent: needs.supportContent.trim(),
        menteeMessage: needs.menteeMessage.trim() || null,
      });
      setHold(null);
      setSession(created);
    } catch (err) {
      const e = err as ApiError;

      // 409 nghĩa là mất chỗ: hết 10 phút, hoặc người khác vừa đặt xong giờ đó.
      // Cả hai đều phải chọn lại giờ, nhưng nội dung đã viết vẫn giữ (E5, E6).
      if (e.status === 409) {
        setHold(null);
        setStartAt(null);
        setStep(2);
        setNotice(`${e.message} Phần bạn đã viết vẫn được giữ nguyên.`);
        await refreshCalendar();
      } else {
        setStepError(e.message);
        // Hồ sơ Mentor vừa bị tạm ngưng hoặc hết hạn mức: làm mới để hiện đúng
        if (e.status === 400 || e.status === 404) await refreshCalendar();
      }
    } finally {
      setBusy(false);
    }
  };

  // --- Vẽ ------------------------------------------------------------------

  if (session) return <BookingResult session={session} />;

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
        <p className="text-sm text-gray-500">Đang tải lịch của Mentor…</p>
      </div>
    );
  }

  if (fatal || !mentor || !calendar) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Alert tone="error" title="Chưa đặt lịch được">
          {fatal?.message ?? 'Không tải được thông tin Mentor.'}
        </Alert>

        {fatal?.status === 403 && (
          <p className="mt-4 text-sm text-gray-600">
            Nếu bạn chưa xác thực email,{' '}
            <Link
              href="/verify-email/pending"
              className="font-medium text-neu-600 hover:underline"
            >
              bấm vào đây để gửi lại thư xác thực
            </Link>
            .
          </p>
        )}

        <ButtonLink href={`/mentors/${mentorId}`} variant="outline" className="mt-6">
          <ArrowLeft className="size-4" aria-hidden />
          Về hồ sơ Mentor
        </ButtonLink>
      </div>
    );
  }

  const atQuota = calendar.pendingCount >= calendar.pendingLimit;

  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-8">
      {/* --- Đầu trang --------------------------------------------------- */}
      <Link
        href={`/mentors/${mentorId}`}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-neu-600 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {mentor.fullName}
      </Link>

      <h1 className="mt-2 text-2xl font-semibold text-gray-900">
        Đặt lịch mentoring
      </h1>

      {/* --- Thanh bước -------------------------------------------------- */}
      <ol className="mt-6 flex items-center gap-2" aria-label="Các bước đặt lịch">
        {STEPS.map((label, index) => {
          const number = index + 1;
          const done = number < step;
          const current = number === step;

          return (
            <li key={label} className="flex flex-1 items-center gap-2">
              <span
                aria-current={current ? 'step' : undefined}
                className={cn(
                  'grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold',
                  current && 'bg-neu-600 text-white',
                  done && 'bg-neu-100 text-neu-700',
                  !current && !done && 'bg-gray-100 text-gray-400',
                )}
              >
                {number}
              </span>
              <span
                className={cn(
                  'truncate text-sm',
                  current ? 'font-medium text-gray-900' : 'text-gray-500',
                )}
              >
                {label}
              </span>
              {number < STEPS.length && (
                <span className="h-px flex-1 bg-gray-200" aria-hidden />
              )}
            </li>
          );
        })}
      </ol>

      {/* --- Cảnh báo chung ---------------------------------------------- */}
      <div className="mt-5 space-y-3">
        {atQuota && (
          <Alert tone="warning" title="Bạn đang có nhiều yêu cầu chờ">
            Hiện có {calendar.pendingCount} yêu cầu chờ Mentor xác nhận, mức tối
            đa là {calendar.pendingLimit}. Hãy chờ phản hồi hoặc tự hủy bớt trước
            khi đặt thêm.
          </Alert>
        )}

        {notice && <Alert tone="warning">{notice}</Alert>}

        {/* `key` theo expiresAt: giữ chỗ mới thì đồng hồ được dựng lại từ đầu */}
        {hold && step === 3 && (
          <HoldTimer key={hold.expiresAt} hold={hold} onExpire={handleExpire} />
        )}
      </div>

      {/* --- Nội dung từng bước ------------------------------------------ */}
      <Card className="mt-4 p-5 sm:p-6">
        {step === 1 && (
          <StepTopic
            topics={mentor.topics}
            selected={topicChoice}
            topicText={topicText}
            error={fieldErrors.topicText ?? stepError ?? undefined}
            onSelect={(value) => {
              setTopicChoice(value);
              setStepError(null);
            }}
            onTopicTextChange={setTopicText}
          />
        )}

        {step === 2 && (
          <StepSlot
            days={calendar.days}
            durationMinutes={mentor.sessionDurationMinutes}
            acceptedMode={mentor.acceptedMode}
            defaultLocation={mentor.defaultLocation}
            selectedStartAt={startAt}
            mode={mode}
            error={stepError ?? undefined}
            onSelectSlot={(value) => {
              setStartAt(value);
              setStepError(null);
            }}
            onSelectMode={(value) => {
              setMode(value);
              setStepError(null);
            }}
          />
        )}

        {step === 3 && startAt && mode && (
          <>
            <StepDetails
              summary={{
                mentorName: mentor.fullName,
                topicText: chosenTopicText,
                startAt,
                durationMinutes: mentor.sessionDurationMinutes,
                mode,
                location: mode === 'OFFLINE' ? mentor.defaultLocation : null,
              }}
              draft={needs}
              errors={fieldErrors}
              onChange={(patch) => setNeeds((prev) => ({ ...prev, ...patch }))}
            />

            {stepError && (
              <Alert tone="error" className="mt-5">
                {stepError}
              </Alert>
            )}

            {!mentor.autoConfirm && (
              <p className="mt-4 text-xs leading-relaxed text-gray-500">
                Mentor sẽ xem yêu cầu rồi xác nhận hoặc từ chối. Buổi hẹn chỉ
                chắc chắn sau khi Mentor đồng ý.
              </p>
            )}
          </>
        )}
      </Card>

      {/* --- Điều hướng -------------------------------------------------- */}
      <div className="mt-5 flex items-center justify-between gap-3">
        {step === 1 ? (
          <ButtonLink href={`/mentors/${mentorId}`} variant="ghost">
            Thoát
          </ButtonLink>
        ) : (
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => (step === 3 ? void backToSlot() : goToTopic())}
          >
            <ArrowLeft className="size-4" aria-hidden />
            Quay lại
          </Button>
        )}

        {step === 1 && (
          <Button onClick={submitTopic}>
            Tiếp tục
            <ArrowRight className="size-4" aria-hidden />
          </Button>
        )}

        {step === 2 && (
          <Button disabled={busy || !startAt} onClick={() => void submitSlot()}>
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Đang giữ chỗ…
              </>
            ) : (
              <>
                Tiếp tục
                <ArrowRight className="size-4" aria-hidden />
              </>
            )}
          </Button>
        )}

        {step === 3 && (
          <Button disabled={busy} onClick={() => void submitBooking()}>
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Đang gửi…
              </>
            ) : (
              <>
                <Send className="size-4" aria-hidden />
                Gửi yêu cầu
              </>
            )}
          </Button>
        )}
      </div>

      {step === 2 && (
        <p className="mt-3 text-xs text-gray-500">
          Sang bước sau, giờ bạn chọn sẽ được giữ riêng 10 phút để bạn kịp mô tả
          nhu cầu.
        </p>
      )}
    </div>
  );
}
