'use client';

import {
  ArrowRight,
  Check,
  CircleCheck,
  Clock,
  Loader2,
  Send,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { Field, Textarea } from '@/components/ui/field';
import { useAuth } from '@/features/auth/auth-context';
import { formatDate } from '@/features/mentors/labels';
import { cn, formatDateTime } from '@/lib/utils';
import {
  ApiError,
  api,
  type MentorApplicationEligibility,
  type MyApplicationState,
} from '@/lib/api';

/** Lý do đăng ký */
const MOTIVATION_MIN = 50;
const MOTIVATION_MAX = 2000;

/**
 * Bảy điều kiện của BR-14, kèm liên kết dẫn thẳng tới phần cần bổ sung.
 *
 * Liên kết là phần quan trọng của UC-26 bước 3: chỉ nói "thiếu kinh nghiệm" thì
 * người dùng phải tự đi tìm khai ở đâu.
 */
const REQUIREMENTS: {
  key: keyof Omit<MentorApplicationEligibility, 'isComplete'>;
  label: string;
  hint: string;
}[] = [
  {
    key: 'hasMentorType',
    label: 'Chọn loại Mentor',
    hint: 'Sinh viên, cựu sinh viên, giảng viên, người đi làm hoặc đối tác doanh nghiệp',
  },
  {
    key: 'hasHeadline',
    label: 'Có tiêu đề nghề nghiệp',
    hint: 'Dòng Mentee thấy đầu tiên ở kết quả tìm kiếm',
  },
  {
    key: 'hasBio',
    label: 'Giới thiệu bản thân từ 100 ký tự',
    hint: 'Kể về hành trình của bạn, không cần dài dòng',
  },
  {
    key: 'hasExperience',
    label: 'Có ít nhất 1 kinh nghiệm',
    hint: 'Học tập, làm việc hoặc thực tập',
  },
  { key: 'hasField', label: 'Chọn ít nhất 1 lĩnh vực mentoring', hint: '' },
  { key: 'hasSkill', label: 'Chọn ít nhất 1 kỹ năng', hint: '' },
  {
    key: 'hasTopic',
    label: 'Khai ít nhất 1 chủ đề có thể hỗ trợ',
    hint: 'Chủ đề đang bật, tối đa 10 chủ đề',
  },
];

/**
 * UC-26 · Đăng ký làm Mentor.
 *
 * Trang này có ba dạng nội dung tùy tình trạng người xem: khách chưa đăng nhập
 * thấy phần giới thiệu, người dùng thấy checklist trực tiếp trên hồ sơ của mình,
 * còn người đã là Mentor thì chức năng đăng ký bị ẩn hoàn toàn (BR-69).
 */
export function BecomeMentorView() {
  const { user, loading: authLoading, refreshUser } = useAuth();

  const [reloadToken, setReloadToken] = useState(0);
  const [loaded, setLoaded] = useState<{
    key: string;
    data: MyApplicationState;
  } | null>(null);
  const [motivation, setMotivation] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const key = `${user?.id ?? 'guest'}|${reloadToken}`;
  const state = loaded?.key === key ? loaded.data : null;

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    void (async () => {
      try {
        const data = await api.myApplicationState();
        if (!cancelled) setLoaded({ key, data });
      } catch {
        // Không tải được thì trang vẫn dùng được như trang giới thiệu
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key, user]);

  const submit = useCallback(async () => {
    setTouched(true);
    const trimmed = motivation.trim();
    if (trimmed.length < MOTIVATION_MIN) return;

    setBusy(true);
    setError(null);
    try {
      await api.submitApplication(trimmed);
      setSent(true);
      setMotivation('');
      // Vai trò chưa đổi, nhưng nạp lại để chắc chắn trạng thái đồng bộ
      await refreshUser();
      setReloadToken((t) => t + 1);
    } catch (err) {
      setError((err as ApiError).message);
      setReloadToken((t) => t + 1);
    } finally {
      setBusy(false);
    }
  }, [motivation, refreshUser]);

  const latest = state?.latest ?? null;
  const trimmed = motivation.trim();

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <Badge tone="blue">Mô hình hai chiều</Badge>
      <h1 className="mt-4 text-3xl font-bold text-gray-900">Trở thành Mentor</h1>
      <p className="mt-3 text-[15px] leading-relaxed text-gray-600">
        Hôm nay bạn là Mentee được anh chị khóa trên hỗ trợ. Khi đã có kinh
        nghiệm, bạn đăng ký làm Mentor để hỗ trợ lại các bạn khóa sau. Sinh viên,
        cựu sinh viên, giảng viên và người đi làm đều tham gia được.
      </p>

      {/* --- Khách chưa đăng nhập ---------------------------------------- */}
      {!authLoading && !user && (
        <Alert tone="info" className="mt-6">
          Bạn cần{' '}
          <Link
            href="/login?next=/become-mentor"
            className="font-medium underline"
          >
            đăng nhập
          </Link>{' '}
          để xem hồ sơ của mình đã đủ điều kiện chưa.
        </Alert>
      )}

      {/* --- BR-69 · Đã là Mentor thì ẩn chức năng đăng ký --------------- */}
      {state?.isMentor && (
        <Card className="mt-6 p-6">
          <div className="flex gap-3">
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-green-600" aria-hidden />
            <div>
              <p className="font-semibold text-gray-900">Bạn đã là Mentor</p>
              <p className="mt-1 text-sm leading-relaxed text-gray-600">
                Hồ sơ Mentor của bạn đang hoạt động. Nhớ khai lịch nhận hẹn để
                Mentee đặt lịch được với bạn.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <ButtonLink href="/mentor/availability" size="sm">
                  Lịch nhận hẹn
                </ButtonLink>
                <ButtonLink href="/mentor/profile" size="sm" variant="outline">
                  Hồ sơ Mentor
                </ButtonLink>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* --- Đơn gần nhất ------------------------------------------------ */}
      {latest && !state?.isMentor && (
        <Card className="mt-6 p-6">
          <div className="flex flex-wrap items-center gap-2">
            {latest.status === 'PENDING' ? (
              <>
                <Clock className="size-5 text-accent-500" aria-hidden />
                <span className="font-semibold text-gray-900">
                  Đơn đang được xem xét
                </span>
                <Badge tone="yellow">Chờ xét</Badge>
              </>
            ) : (
              <>
                <X className="size-5 text-red-600" aria-hidden />
                <span className="font-semibold text-gray-900">
                  Đơn chưa được duyệt
                </span>
                <Badge tone="red">Bị từ chối</Badge>
              </>
            )}
          </div>

          <p className="mt-2 text-sm text-gray-600">
            Gửi ngày {formatDate(latest.submittedAt)}
            {latest.reviewedAt && ` · Đã xét ngày ${formatDate(latest.reviewedAt)}`}
          </p>

          {latest.rejectReason && (
            <p className="mt-3 rounded-lg bg-gray-50 px-3.5 py-2.5 text-sm text-gray-700">
              <span className="font-medium">Lý do: </span>
              {latest.rejectReason}
            </p>
          )}

          {/* Hiện cả GIỜ, không chỉ ngày. Quy định là 24 giờ (BR-67), nên bị
              từ chối lúc 20:00 thì được nộp lại 20:00 hôm sau — chỉ hiện ngày
              sẽ làm người dùng thử lúc 8 giờ sáng rồi bị chặn mà không hiểu. */}
          {latest.canReapplyAt && (
            <p className="mt-3 text-sm text-gray-600">
              Bạn được nộp lại sau{' '}
              <strong>{formatDateTime(latest.canReapplyAt)}</strong>. Trong lúc
              chờ, bạn bổ sung hồ sơ theo đúng góp ý ở trên nhé.
            </p>
          )}

          {latest.status === 'PENDING' && (
            <p className="mt-3 text-sm text-gray-600">
              Bạn sẽ được thông báo ngay khi Quản trị viên xét xong. Trong lúc
              này bạn vẫn sửa hồ sơ được, nhưng Quản trị viên xét theo bản đã gửi.
            </p>
          )}
        </Card>
      )}

      {sent && (
        <Alert tone="success" className="mt-6" title="Đã gửi đơn">
          Quản trị viên sẽ xem xét và bạn được thông báo khi có kết quả.
        </Alert>
      )}

      {/* --- Checklist BR-14 -------------------------------------------- */}
      {state && !state.isMentor && (
        <Card className="mt-6 p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-semibold text-gray-900">Điều kiện gửi đơn</h2>
            <span className="text-sm text-gray-600">
              {REQUIREMENTS.filter((r) => state.eligibility[r.key]).length}/
              {REQUIREMENTS.length} điều kiện
            </span>
          </div>

          <ul className="mt-4 space-y-3">
            {REQUIREMENTS.map((item) => {
              const done = state.eligibility[item.key];
              return (
                <li key={item.key} className="flex gap-3">
                  <span
                    className={cn(
                      'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full',
                      done
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-100 text-gray-400',
                    )}
                    aria-hidden
                  >
                    {done ? (
                      <Check className="size-3.5" strokeWidth={3} />
                    ) : (
                      <X className="size-3.5" strokeWidth={3} />
                    )}
                  </span>

                  <div className="min-w-0">
                    <p
                      className={cn(
                        'text-sm',
                        done ? 'text-gray-500 line-through' : 'font-medium text-gray-900',
                      )}
                    >
                      {item.label}
                      <span className="sr-only">{done ? ' — đã đạt' : ' — chưa đạt'}</span>
                    </p>
                    {!done && item.hint && (
                      <p className="mt-0.5 text-xs text-gray-500">{item.hint}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {!state.eligibility.isComplete && (
            <div className="mt-5 border-t border-gray-100 pt-5">
              <ButtonLink href="/mentor/profile">
                Bổ sung hồ sơ Mentor
                <ArrowRight className="size-4" aria-hidden />
              </ButtonLink>
            </div>
          )}
        </Card>
      )}

      {/* --- Gửi đơn ----------------------------------------------------- */}
      {state?.canApply && (
        <Card className="mt-6 p-6">
          <h2 className="font-semibold text-gray-900">Gửi đơn đăng ký</h2>
          <p className="mt-1 text-sm text-gray-600">
            Hồ sơ của bạn đã đủ điều kiện. Còn một phần nữa để Quản trị viên hiểu
            bạn hơn.
          </p>

          <div className="mt-4">
            <Field
              label="Vì sao bạn muốn trở thành Mentor?"
              required
              error={
                touched && trimmed.length < MOTIVATION_MIN
                  ? `Cần ít nhất ${MOTIVATION_MIN} ký tự.`
                  : undefined
              }
              hint={
                trimmed.length === 0
                  ? `Tối thiểu ${MOTIVATION_MIN} ký tự`
                  : trimmed.length < MOTIVATION_MIN
                    ? `Cần thêm ${MOTIVATION_MIN - trimmed.length} ký tự`
                    : `${trimmed.length}/${MOTIVATION_MAX} ký tự`
              }
            >
              {({ id, invalid }) => (
                <Textarea
                  id={id}
                  invalid={invalid}
                  value={motivation}
                  maxLength={MOTIVATION_MAX}
                  className="min-h-32"
                  placeholder="Ví dụ: Mình từng loay hoay rất lâu khi mới tìm thực tập, và muốn giúp các bạn khóa sau đi nhanh hơn mình ngày xưa."
                  onChange={(e) => setMotivation(e.target.value)}
                  onBlur={() => setTouched(true)}
                />
              )}
            </Field>
          </div>

          {error && (
            <Alert tone="error" className="mt-4">
              {error}
            </Alert>
          )}

          <Button className="mt-5" disabled={busy} onClick={() => void submit()}>
            {busy ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Đang gửi…
              </>
            ) : (
              <>
                <Send className="size-4" aria-hidden />
                Gửi đơn đăng ký
              </>
            )}
          </Button>
        </Card>
      )}

      {/* Lý do chưa gửi được, khi không phải vì thiếu điều kiện hồ sơ */}
      {state &&
        !state.canApply &&
        !state.isMentor &&
        state.eligibility.isComplete &&
        state.blockedReason && (
          <Alert tone="warning" className="mt-6">
            {state.blockedReason}
          </Alert>
        )}

      {user && !state && (
        <div className="mt-6 flex items-center gap-2 text-sm text-gray-500">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Đang kiểm tra hồ sơ của bạn…
        </div>
      )}
    </div>
  );
}
