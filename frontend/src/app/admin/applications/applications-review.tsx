'use client';

import {
  AlertTriangle,
  ArrowLeft,
  Briefcase,
  Check,
  CircleUser,
  ExternalLink,
  FileText,
  Loader2,
  Quote,
  RefreshCw,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Button, ButtonLink } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { Field, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useAuth } from '@/features/auth/auth-context';
import { MENTOR_TYPE_LABELS, formatDate, formatPeriod } from '@/features/mentors/labels';
import { cn } from '@/lib/utils';
import {
  ApiError,
  api,
  type ApplicationForReview,
  type ApplicationList,
  type ApplicationStatus,
  type MentorType,
} from '@/lib/api';

const TABS: { status: ApplicationStatus; label: string }[] = [
  { status: 'PENDING', label: 'Chờ xét' },
  { status: 'APPROVED', label: 'Đã duyệt' },
  { status: 'REJECTED', label: 'Đã từ chối' },
];

/** BR-67 · Lý do từ chối bắt buộc */
const REASON_MIN = 10;
const REASON_MAX = 2000;

/**
 * A-04 · Duyệt đơn đăng ký Mentor (UC-27).
 *
 * Điểm quan trọng nhất của màn hình này là hiển thị **bản chụp hồ sơ tại thời
 * điểm gửi đơn** (BR-66), không phải hồ sơ hiện tại. Nếu người dùng đã sửa hồ sơ
 * sau khi gửi thì có chú thích riêng kèm liên kết xem hồ sơ hiện tại — Admin biết
 * có thay đổi, nhưng vẫn xét trên bản đã gửi.
 *
 * Theo QĐ-12, Admin chỉ có quyền trên trạng thái: duyệt hoặc từ chối, không sửa
 * nội dung hồ sơ của người dùng.
 */
export function ApplicationsReview() {
  const { user } = useAuth();
  const isAdmin = user?.roles.includes('ADMIN') ?? false;

  const [status, setStatus] = useState<ApplicationStatus>('PENDING');
  const [reloadToken, setReloadToken] = useState(0);
  const [loaded, setLoaded] = useState<{ key: string; data: ApplicationList } | null>(
    null,
  );
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(
    null,
  );
  const [flash, setFlash] = useState<string | null>(null);

  const [rejecting, setRejecting] = useState<ApplicationForReview | null>(null);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const key = `${status}|${reloadToken}`;
  const data = loaded?.data ?? null;
  const error = failed?.key === key ? failed.message : null;
  const loading = loaded?.key !== key && !error;

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;

    void (async () => {
      try {
        const result = await api.adminApplications({ status });
        if (!cancelled) setLoaded({ key, data: result });
      } catch (err) {
        if (!cancelled) setFailed({ key, message: (err as ApiError).message });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key, status, isAdmin]);

  const reload = useCallback(() => setReloadToken((t) => t + 1), []);

  const approve = async (application: ApplicationForReview) => {
    setBusyId(application.id);
    setFlash(null);
    try {
      await api.approveApplication(application.id);
      setFlash(
        `Đã duyệt đơn của ${application.fullName}. Người dùng đã có vai trò Mentor và hồ sơ đang hoạt động.`,
      );
      reload();
    } catch (err) {
      setFailed({ key, message: (err as ApiError).message });
      reload();
    } finally {
      setBusyId(null);
    }
  };

  const reject = async () => {
    if (!rejecting) return;
    setTouched(true);
    const trimmed = reason.trim();
    if (trimmed.length < REASON_MIN) return;

    setBusyId(rejecting.id);
    setDialogError(null);
    try {
      await api.rejectApplication(rejecting.id, trimmed);
      setFlash(
        `Đã từ chối đơn của ${rejecting.fullName}. Người dùng được thông báo kèm lý do và mốc nộp lại.`,
      );
      setRejecting(null);
      setReason('');
      setTouched(false);
      reload();
    } catch (err) {
      setDialogError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20">
        <Alert tone="error" title="Bạn không có quyền vào khu vực này">
          Khu vực quản trị chỉ dành cho Quản trị viên.
        </Alert>
        <ButtonLink href="/" className="mt-6">
          Về trang chủ
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-neu-600 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Khu vực quản trị
      </Link>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Badge>A-04</Badge>
          <h1 className="mt-2 text-2xl font-semibold text-gray-900">
            Duyệt đơn đăng ký Mentor
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Xét theo bản chụp hồ sơ tại thời điểm gửi đơn.
          </p>
        </div>

        <Button variant="ghost" size="sm" onClick={reload} disabled={loading}>
          <RefreshCw className={cn('size-4', loading && 'animate-spin')} aria-hidden />
          Làm mới
        </Button>
      </div>

      {/* --- Ba tab theo trạng thái đơn ---------------------------------- */}
      <div
        className="mt-5 flex gap-1 border-b border-gray-200"
        role="tablist"
        aria-label="Trạng thái đơn"
      >
        {TABS.map((tab) => {
          const active = status === tab.status;
          return (
            <button
              key={tab.status}
              role="tab"
              aria-selected={active}
              onClick={() => {
                setStatus(tab.status);
                setFlash(null);
              }}
              className={cn(
                '-mb-px flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors',
                active
                  ? 'border-neu-600 text-neu-700'
                  : 'border-transparent text-gray-500 hover:text-gray-800',
              )}
            >
              {tab.label}
              {tab.status === 'PENDING' && (data?.pendingCount ?? 0) > 0 && (
                <span className="rounded-full bg-accent-100 px-1.5 py-0.5 text-[11px] font-semibold text-accent-600">
                  {data?.pendingCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-5 space-y-4">
        {flash && <Alert tone="success">{flash}</Alert>}
        {error && <Alert tone="error">{error}</Alert>}

        {loading ? (
          <div className="flex flex-col items-center gap-3 py-16">
            <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
            <p className="text-sm text-gray-500">Đang tải…</p>
          </div>
        ) : !data || data.items.length === 0 ? (
          <Card className="px-6 py-14 text-center">
            <FileText className="mx-auto size-9 text-gray-300" aria-hidden />
            <p className="mt-3 text-sm text-gray-600">
              {status === 'PENDING'
                ? 'Không có đơn nào đang chờ xét.'
                : 'Chưa có đơn nào ở trạng thái này.'}
            </p>
          </Card>
        ) : (
          data.items.map((application) => (
            <ApplicationCard
              key={application.id}
              application={application}
              busy={busyId === application.id}
              onApprove={() => void approve(application)}
              onReject={() => {
                setRejecting(application);
                setReason('');
                setTouched(false);
                setDialogError(null);
              }}
            />
          ))
        )}
      </div>

      {/* --- Hộp thoại từ chối (BR-67) ----------------------------------- */}
      {rejecting && (
        <Modal
          open
          title="Từ chối đơn đăng ký"
          description={<>Đơn của {rejecting.fullName}.</>}
          onClose={() => setRejecting(null)}
          footer={
            <>
              <Button
                variant="outline"
                onClick={() => setRejecting(null)}
                disabled={busyId !== null}
              >
                Quay lại
              </Button>
              <Button
                variant="danger"
                disabled={busyId !== null}
                onClick={() => void reject()}
              >
                {busyId ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                    Đang gửi…
                  </>
                ) : (
                  <>
                    <X className="size-4" aria-hidden />
                    Từ chối đơn
                  </>
                )}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <Alert tone="info">
              Lý do sẽ được gửi cho người nộp đơn kèm mốc được nộp lại sau 7 ngày.
              Hãy nêu cụ thể cần bổ sung gì để lần sau họ làm đúng.
            </Alert>

            <Field
              label="Lý do từ chối"
              required
              error={
                touched && reason.trim().length < REASON_MIN
                  ? `Cần ít nhất ${REASON_MIN} ký tự.`
                  : undefined
              }
              hint={`${reason.trim().length}/${REASON_MAX} ký tự`}
            >
              {({ id, invalid }) => (
                <Textarea
                  id={id}
                  invalid={invalid}
                  value={reason}
                  maxLength={REASON_MAX}
                  placeholder="Ví dụ: Phần giới thiệu còn chung chung, bạn bổ sung thêm kinh nghiệm cụ thể rồi nộp lại nhé."
                  onChange={(e) => setReason(e.target.value)}
                  onBlur={() => setTouched(true)}
                />
              )}
            </Field>

            {dialogError && <Alert tone="error">{dialogError}</Alert>}
          </div>
        </Modal>
      )}
    </div>
  );
}

/** Một đơn kèm bản chụp hồ sơ, đủ để Admin quyết định mà không phải mở tab khác */
function ApplicationCard({
  application,
  busy,
  onApprove,
  onReject,
}: {
  application: ApplicationForReview;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const snap = application.profileSnapshot;
  const isPending = application.status === 'PENDING';

  return (
    <Card className="p-5">
      {/* --- Người nộp đơn --------------------------------------------- */}
      <div className="flex items-start gap-3">
        <Avatar src={application.avatarUrl} name={application.fullName} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-gray-900">
              {application.fullName}
            </span>
            {application.status === 'APPROVED' && <Badge tone="green">Đã duyệt</Badge>}
            {application.status === 'REJECTED' && <Badge tone="red">Đã từ chối</Badge>}
          </div>
          <p className="text-sm text-gray-600">{application.email}</p>
          <p className="mt-0.5 text-xs text-gray-500">
            Tham gia {formatDate(application.joinedAt)} ·{' '}
            {application.menteeSessionCount} buổi với vai Mentee · Gửi đơn{' '}
            {formatDate(application.submittedAt)}
          </p>
        </div>
      </div>

      {/* --- Ngoại lệ E5 · hồ sơ đã đổi sau khi gửi đơn ---------------- */}
      {isPending && application.profileChangedSinceSubmit && (
        <p className="mt-3 flex gap-2 rounded-lg bg-accent-50 px-3.5 py-2.5 text-sm text-accent-600">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Hồ sơ đã được cập nhật sau khi gửi đơn. Bạn vẫn xét theo bản chụp bên
            dưới.{' '}
            <Link
              href={`/mentors/${application.userId}`}
              target="_blank"
              className="inline-flex items-center gap-1 font-medium underline"
            >
              Xem hồ sơ hiện tại
              <ExternalLink className="size-3" aria-hidden />
            </Link>
          </span>
        </p>
      )}

      {/* --- Lý do đăng ký -------------------------------------------- */}
      <div className="mt-3.5 flex gap-2.5 rounded-lg bg-neu-50 px-3.5 py-3">
        <Quote className="mt-0.5 size-4 shrink-0 text-neu-400" aria-hidden />
        <p className="text-sm leading-relaxed whitespace-pre-line text-neu-900">
          {application.motivation}
        </p>
      </div>

      {/* --- Bản chụp hồ sơ (BR-66) ----------------------------------- */}
      {snap && (
        <div className="mt-4 border-t border-gray-100 pt-4">
          <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-gray-500 uppercase">
            <CircleUser className="size-3.5" aria-hidden />
            Bản chụp hồ sơ lúc gửi đơn
          </p>

          <dl className="space-y-2.5 text-sm">
            <Row label="Loại Mentor">
              {snap.mentorType
                ? MENTOR_TYPE_LABELS[snap.mentorType as MentorType]
                : '—'}
            </Row>
            <Row label="Tiêu đề nghề nghiệp">{snap.headline ?? '—'}</Row>
            {(snap.currentPosition || snap.company) && (
              <Row label="Công việc hiện tại">
                {[snap.currentPosition, snap.company].filter(Boolean).join(' · ')}
              </Row>
            )}
            <Row label="Giới thiệu">
              <span className="whitespace-pre-line">{snap.bio ?? '—'}</span>
            </Row>
            <Row label="Lĩnh vực">{(snap.fields ?? []).join(', ') || '—'}</Row>
            <Row label="Kỹ năng">{(snap.skills ?? []).join(', ') || '—'}</Row>

            <Row label={`Kinh nghiệm (${snap.experiences?.length ?? 0})`}>
              <ul className="space-y-1">
                {(snap.experiences ?? []).map((exp, i) => (
                  <li key={i} className="flex gap-1.5">
                    <Briefcase className="mt-0.5 size-3.5 shrink-0 text-gray-400" aria-hidden />
                    <span>
                      <strong>{exp.title}</strong> — {exp.organization}{' '}
                      <span className="text-gray-500">
                        ({formatPeriod(exp.startDate, exp.endDate)})
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </Row>

            <Row label={`Chủ đề có thể hỗ trợ (${snap.topics?.length ?? 0})`}>
              <ul className="list-inside list-disc space-y-0.5">
                {(snap.topics ?? []).map((topic, i) => (
                  <li key={i}>{topic.title}</li>
                ))}
              </ul>
            </Row>
          </dl>
        </div>
      )}

      {/* --- Kết quả xét, với đơn đã xử lý ---------------------------- */}
      {!isPending && (
        <div className="mt-4 border-t border-gray-100 pt-4 text-sm text-gray-600">
          {application.reviewedByName && application.reviewedAt && (
            <p>
              {application.status === 'APPROVED' ? 'Duyệt' : 'Từ chối'} bởi{' '}
              <strong>{application.reviewedByName}</strong> ngày{' '}
              {formatDate(application.reviewedAt)}
            </p>
          )}
          {application.rejectReason && (
            <p className="mt-1.5">
              <span className="font-medium">Lý do: </span>
              {application.rejectReason}
            </p>
          )}
          {application.canReapplyAt && (
            <p className="mt-1.5">
              Được nộp lại từ {formatDate(application.canReapplyAt)}
            </p>
          )}
        </div>
      )}

      {/* --- Hai lựa chọn của Admin (UC-27 bước 9) -------------------- */}
      {isPending && (
        <div className="mt-4 flex flex-col gap-2.5 border-t border-gray-100 pt-4 sm:flex-row">
          <Button disabled={busy} onClick={onApprove} className="sm:flex-1">
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden />
            ) : (
              <Check className="size-4" aria-hidden />
            )}
            Duyệt đơn
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={onReject}
            className="sm:flex-1"
          >
            <X className="size-4" aria-hidden />
            Từ chối
          </Button>
        </div>
      )}
    </Card>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[11rem_1fr] sm:gap-3">
      <dt className="text-gray-500">{label}</dt>
      <dd className="text-gray-900">{children}</dd>
    </div>
  );
}
