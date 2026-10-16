'use client';

import { CalendarX2, Clock, MapPin, Video } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { Field, Select, TextInput } from '@/components/ui/field';
import {
  AdminShell,
  EmptyBlock,
  FilterBar,
  LoadingBlock,
  Pager,
  ReasonDialog,
} from '@/features/admin/admin-ui';
import { useAdminData } from '@/features/admin/use-admin-data';
import { useInitialFilter } from '@/features/admin/use-initial-filter';
import { useAuth } from '@/features/auth/auth-context';
import {
  SESSION_STATUS_LABELS,
  SESSION_STATUS_TONES,
} from '@/features/sessions/labels';
import { ApiError, api, type AdminSession, type SessionStatus } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

/** Bốn trạng thái Admin hay lọc nhất, theo thứ tự vòng đời buổi hẹn */
const STATUS_ORDER: SessionStatus[] = [
  'PENDING',
  'CONFIRMED',
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
  'EXPIRED',
  'NO_SHOW',
];

/**
 * A-06 · Theo dõi buổi mentoring (M-15).
 *
 * Admin có đúng MỘT hành động ở đây: hủy khi có vi phạm (BR-72). Không tạo buổi
 * hẹn, không sửa giờ, không đánh dấu hoàn thành hộ, không đánh giá hộ — QĐ-12.
 *
 * Về quyền riêng tư: danh sách không hiện mục tiêu, nội dung cần hỗ trợ hay lời
 * nhắn của Mentee. Backend cũng không trả về các trường đó. Admin cần biết buổi
 * hẹn tồn tại và ở trạng thái nào để theo dõi hoạt động, không cần đọc nội dung
 * riêng giữa hai người.
 */
export function AdminSessionsView() {
  const { user: me } = useAuth();
  const isAdmin = me?.roles.includes('ADMIN') ?? false;

  // A-01 dẫn sang đây kèm ?status=PENDING khi bấm vào số buổi chờ xác nhận
  const initial = useInitialFilter();

  const [status, setStatus] = useState<SessionStatus | ''>(() =>
    initial.oneOf('status', STATUS_ORDER),
  );
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const [flash, setFlash] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<AdminSession | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api.adminSessions({
        status: status || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
      }),
    [status, from, to, page],
  );

  const { data, loading, error, reload } = useAdminData(load, isAdmin);

  const refilter = (apply: () => void) => {
    apply();
    setPage(1);
    setFlash(null);
  };

  const cancel = async (reason: string) => {
    if (!cancelling) return;
    setBusyId(cancelling.id);
    setDialogError(null);
    try {
      await api.adminCancelSession(cancelling.id, reason);
      setFlash(
        `Đã hủy buổi giữa ${cancelling.mentorName} và ${cancelling.menteeName}. Cả hai bên đã được thông báo kèm lý do.`,
      );
      setCancelling(null);
      reload();
    } catch (err) {
      setDialogError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell
      title="Theo dõi buổi mentoring"
      subtitle="Xem toàn bộ buổi hẹn trên hệ thống và hủy khi có vi phạm."
      loading={loading}
      onReload={reload}
      toolbar={
        <FilterBar>
          <div className="sm:w-52">
            <Field label="Trạng thái">
              {({ id }) => (
                <Select
                  id={id}
                  value={status}
                  onChange={(e) =>
                    refilter(() => setStatus(e.target.value as SessionStatus | ''))
                  }
                >
                  <option value="">Tất cả</option>
                  {STATUS_ORDER.map((s) => (
                    <option key={s} value={s}>
                      {SESSION_STATUS_LABELS[s]}
                      {data?.countByStatus[s] !== undefined &&
                        ` (${data.countByStatus[s]})`}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <div className="sm:w-40">
            <Field label="Từ ngày">
              {({ id }) => (
                <TextInput
                  id={id}
                  type="date"
                  value={from}
                  onChange={(e) => refilter(() => setFrom(e.target.value))}
                />
              )}
            </Field>
          </div>

          <div className="sm:w-40">
            <Field label="Đến ngày">
              {({ id }) => (
                <TextInput
                  id={id}
                  type="date"
                  value={to}
                  onChange={(e) => refilter(() => setTo(e.target.value))}
                />
              )}
            </Field>
          </div>

          {(status || from || to) && (
            <Button
              variant="ghost"
              size="sm"
              className="sm:mb-0.5"
              onClick={() =>
                refilter(() => {
                  setStatus('');
                  setFrom('');
                  setTo('');
                })
              }
            >
              Bỏ bộ lọc
            </Button>
          )}
        </FilterBar>
      }
    >
      {data && <StatusSummary countByStatus={data.countByStatus} />}

      {flash && <Alert tone="success">{flash}</Alert>}
      {error && <Alert tone="error">{error}</Alert>}

      {loading ? (
        <LoadingBlock />
      ) : !data || data.items.length === 0 ? (
        <EmptyBlock>Không có buổi hẹn nào khớp bộ lọc.</EmptyBlock>
      ) : (
        <>
          {data.items.map((session) => (
            <SessionRow
              key={session.id}
              session={session}
              busy={busyId === session.id}
              onCancel={() => {
                setCancelling(session);
                setDialogError(null);
              }}
            />
          ))}

          <Pager
            page={data.page}
            totalPages={data.totalPages}
            total={data.total}
            disabled={loading}
            onChange={(next) => {
              setPage(next);
              setFlash(null);
            }}
          />
        </>
      )}

      {cancelling && (
        <ReasonDialog
          title="Hủy buổi mentoring"
          description={
            <>
              {cancelling.mentorName} và {cancelling.menteeName} ·{' '}
              {formatDateTime(cancelling.startAt)}
            </>
          }
          confirmLabel="Hủy buổi hẹn"
          placeholder="Ví dụ: Hai bên đã hẹn nhau ngoài hệ thống và yêu cầu này là trùng lặp."
          warning={
            <>
              Quản trị viên hủy được{' '}
              <strong>không cần điều kiện còn 24 giờ</strong>{' '}
              như khi hai bên tự hủy — vi phạm có thể bị phát hiện sát giờ hẹn. Lý
              do sẽ được gửi cho <strong>cả Mentor và Mentee</strong>. Hủy rồi thì
              không phục hồi được, hai bên phải đặt lại.
            </>
          }
          busy={busyId === cancelling.id}
          error={dialogError}
          onClose={() => setCancelling(null)}
          onConfirm={(reason) => void cancel(reason)}
        />
      )}
    </AdminShell>
  );
}

/** Số buổi theo từng trạng thái trên toàn hệ thống, không đổi theo bộ lọc */
function StatusSummary({
  countByStatus,
}: {
  countByStatus: Partial<Record<SessionStatus, number>>;
}) {
  const entries = STATUS_ORDER.filter((s) => (countByStatus[s] ?? 0) > 0);
  if (entries.length === 0) return null;

  return (
    <Card className="flex flex-wrap gap-x-5 gap-y-2 px-4 py-3">
      {entries.map((s) => (
        <span key={s} className="text-sm text-gray-600">
          {SESSION_STATUS_LABELS[s]}:{' '}
          <strong className="text-gray-900">{countByStatus[s]}</strong>
        </span>
      ))}
    </Card>
  );
}

function SessionRow({
  session,
  busy,
  onCancel,
}: {
  session: AdminSession;
  busy: boolean;
  onCancel: () => void;
}) {
  const reason =
    session.cancelReason ?? session.rejectReason ?? session.noShowReason;

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <Badge tone={SESSION_STATUS_TONES[session.status]}>
              {SESSION_STATUS_LABELS[session.status]}
            </Badge>
            <span className="font-semibold text-gray-900">{session.topicText}</span>
          </div>

          <p className="mt-1 text-sm text-gray-600">
            Mentor{' '}
            <Link
              href={`/mentors/${session.mentorId}`}
              className="font-semibold text-gray-900 hover:text-neu-700 hover:underline"
            >
              {session.mentorName}
            </Link>{' '}
            · Mentee{' '}
            <Link
              href={`/mentees/${session.menteeId}`}
              className="font-semibold text-gray-900 hover:text-neu-700 hover:underline"
            >
              {session.menteeName}
            </Link>
          </p>

          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              {formatDateTime(session.startAt)} · {session.durationMinutes} phút
            </span>
            <span className="inline-flex items-center gap-1">
              {session.mode === 'ONLINE' ? (
                <Video className="size-3.5" aria-hidden />
              ) : (
                <MapPin className="size-3.5" aria-hidden />
              )}
              {session.mode === 'ONLINE' ? 'Trực tuyến' : 'Gặp tại trường'}
            </span>
          </p>
        </div>

        {session.canCancel && (
          <Button variant="outline" size="sm" disabled={busy} onClick={onCancel}>
            <CalendarX2 className="size-4" aria-hidden />
            Hủy buổi
          </Button>
        )}
      </div>

      {reason && (
        <p className="mt-3 rounded-lg bg-gray-50 px-3.5 py-2.5 text-xs leading-relaxed text-gray-600">
          <span className="font-medium">
            {session.cancelReason
              ? `Lý do hủy${session.cancelledByRole === 'ADMIN' ? ' (Quản trị viên)' : ''}: `
              : session.rejectReason
                ? 'Lý do Mentor không nhận: '
                : 'Lý do đánh dấu vắng mặt: '}
          </span>
          {reason}
        </p>
      )}
    </Card>
  );
}
