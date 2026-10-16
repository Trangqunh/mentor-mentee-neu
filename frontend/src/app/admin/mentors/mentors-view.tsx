'use client';

import { ExternalLink, PauseCircle, PlayCircle, Search, Star, UserX } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { Field, Select, TextInput } from '@/components/ui/field';
import {
  AdminShell,
  AuditTrail,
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
  MENTOR_TYPE_LABELS,
  MENTOR_TYPE_ORDER,
  MIN_REVIEWS_TO_PUBLISH_RATING,
  formatDate,
} from '@/features/mentors/labels';
import {
  ApiError,
  api,
  type AdminMentor,
  type MentorStatus,
  type MentorType,
} from '@/lib/api';

const STATUS_LABELS: Record<MentorStatus, string> = {
  DRAFT: 'Đang khai hồ sơ',
  PENDING: 'Chờ xét đơn',
  ACTIVE: 'Đang hoạt động',
  SUSPENDED: 'Đang tạm ngưng',
  REVOKED: 'Đã thu hồi vai trò',
};

const STATUS_TONES: Record<MentorStatus, 'neutral' | 'blue' | 'yellow' | 'green' | 'red'> =
  {
    DRAFT: 'neutral',
    PENDING: 'yellow',
    ACTIVE: 'green',
    SUSPENDED: 'yellow',
    REVOKED: 'red',
  };

type Pending = { mentor: AdminMentor; action: 'suspend' | 'revoke' };

/** Giá trị hợp lệ của bộ lọc trạng thái, dùng để lọc giá trị từ query string */
const MENTOR_STATUSES = Object.keys(STATUS_TONES) as MentorStatus[];

/**
 * A-03 · Quản lý Mentor (M-15).
 *
 * Ba hành động theo máy trạng thái ở mục 5.3 của tài liệu nghiệp vụ. Khác biệt
 * quan trọng nhất, và cũng là điều hộp thoại phải nói rõ trước khi bấm:
 *
 *   Tạm ngưng — Mentor biến khỏi tìm kiếm, nhưng buổi đã xác nhận VẪN GIỮ (BR-71)
 *   Thu hồi   — buổi trong tương lai bị hủy, và KHÔNG quay lại được
 *
 * Theo BR-73, Admin không sửa nội dung hồ sơ hay lịch rảnh của Mentor, nên màn
 * hình này không có ô nhập nào ngoài lý do cho hành động.
 */
export function AdminMentorsView() {
  const { user: me } = useAuth();
  const isAdmin = me?.roles.includes('ADMIN') ?? false;

  // A-01 dẫn sang đây kèm ?status=SUSPENDED khi bấm vào số Mentor đang bị tạm ngưng
  const initial = useInitialFilter();

  const [draftQuery, setDraftQuery] = useState('');
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<MentorStatus | ''>(() =>
    initial.oneOf('status', MENTOR_STATUSES),
  );
  const [mentorType, setMentorType] = useState<MentorType | ''>('');
  const [sort, setSort] = useState<'sessions' | 'rating' | 'newest'>('sessions');
  const [page, setPage] = useState(1);

  const [flash, setFlash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api.adminMentors({
        q: query || undefined,
        status: status || undefined,
        mentorType: mentorType || undefined,
        sort,
        page,
      }),
    [query, status, mentorType, sort, page],
  );

  const { data, loading, error, reload } = useAdminData(load, isAdmin);

  const refilter = (apply: () => void) => {
    apply();
    setPage(1);
    setFlash(null);
  };

  const confirmPending = async (reason: string) => {
    if (!pending) return;
    const { mentor, action } = pending;
    setBusyId(mentor.userId);
    setDialogError(null);
    try {
      if (action === 'suspend') {
        await api.suspendMentor(mentor.userId, reason);
        setFlash(
          `Đã tạm ngưng ${mentor.fullName}. Hồ sơ không còn hiện trong tìm kiếm, nhưng ${mentor.activeSessionCount} buổi đã hẹn vẫn giữ nguyên.`,
        );
      } else {
        await api.revokeMentor(mentor.userId, reason);
        setFlash(
          `Đã thu hồi vai trò Mentor của ${mentor.fullName}. Các buổi trong tương lai đã bị hủy và Mentee được thông báo.`,
        );
      }
      setPending(null);
      reload();
    } catch (err) {
      setDialogError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  const activate = async (mentor: AdminMentor) => {
    setBusyId(mentor.userId);
    setFlash(null);
    setActionError(null);
    try {
      await api.activateMentor(mentor.userId);
      setFlash(`Đã kích hoạt lại ${mentor.fullName}. Hồ sơ hiện lại trong tìm kiếm.`);
      reload();
    } catch (err) {
      setActionError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell
      title="Quản lý Mentor"
      subtitle="Tạm ngưng, kích hoạt lại, hoặc thu hồi vai trò Mentor."
      loading={loading}
      onReload={reload}
      toolbar={
        <FilterBar>
          {/* `items-end` căn nút Tìm theo ĐÁY của hàng, tức đáy ô nhập bên
              cạnh. Trước đây nút dùng `mt-7` để tự đẩy mình xuống cho qua chiều
              cao của nhãn, nhưng con số đó chỉ đúng khi nhãn vừa một dòng —
              cột này bị bóp hẹp vì có ba bộ lọc bên cạnh nên nhãn gãy hai dòng
              và nút cao hơn ô nhập. Để flexbox tự căn thì nhãn dài bao nhiêu
              dòng cũng không còn ảnh hưởng.

              `FilterBar` đã có `sm:items-end` nhưng nó chỉ căn các con trực tiếp
              của nó, tức căn cả thẻ form này như một khối; bên trong form là một
              ngữ cảnh flex riêng nên phải đặt lại. */}
          <form
            className="flex flex-1 items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              refilter(() => setQuery(draftQuery.trim()));
            }}
          >
            <div className="flex-1">
              <Field label="Tìm theo tên, email hoặc tiêu đề">
                {({ id }) => (
                  <TextInput
                    id={id}
                    value={draftQuery}
                    placeholder="Ví dụ: Nguyễn Minh Anh"
                    onChange={(e) => setDraftQuery(e.target.value)}
                  />
                )}
              </Field>
            </div>
            <Button type="submit" variant="outline" className="shrink-0">
              <Search className="size-4" aria-hidden />
              Tìm
            </Button>
          </form>

          <div className="sm:w-44">
            <Field label="Trạng thái hồ sơ">
              {({ id }) => (
                <Select
                  id={id}
                  value={status}
                  onChange={(e) =>
                    refilter(() => setStatus(e.target.value as MentorStatus | ''))
                  }
                >
                  <option value="">Tất cả</option>
                  {(Object.keys(STATUS_LABELS) as MentorStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <div className="sm:w-44">
            <Field label="Nhóm Mentor">
              {({ id }) => (
                <Select
                  id={id}
                  value={mentorType}
                  onChange={(e) =>
                    refilter(() => setMentorType(e.target.value as MentorType | ''))
                  }
                >
                  <option value="">Tất cả</option>
                  {MENTOR_TYPE_ORDER.map((t) => (
                    <option key={t} value={t}>
                      {MENTOR_TYPE_LABELS[t]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <div className="sm:w-40">
            <Field label="Sắp xếp">
              {({ id }) => (
                <Select
                  id={id}
                  value={sort}
                  onChange={(e) =>
                    refilter(() =>
                      setSort(e.target.value as 'sessions' | 'rating' | 'newest'),
                    )
                  }
                >
                  <option value="sessions">Nhiều buổi nhất</option>
                  <option value="rating">Điểm cao nhất</option>
                  <option value="newest">Mới được duyệt</option>
                </Select>
              )}
            </Field>
          </div>
        </FilterBar>
      }
    >
      {flash && <Alert tone="success">{flash}</Alert>}
      {(error ?? actionError) && <Alert tone="error">{error ?? actionError}</Alert>}

      {loading ? (
        <LoadingBlock />
      ) : !data || data.items.length === 0 ? (
        <EmptyBlock>Không có Mentor nào khớp bộ lọc.</EmptyBlock>
      ) : (
        <>
          {data.items.map((mentor) => (
            <MentorCard
              key={mentor.userId}
              mentor={mentor}
              busy={busyId === mentor.userId}
              onSuspend={() => {
                setPending({ mentor, action: 'suspend' });
                setDialogError(null);
              }}
              onRevoke={() => {
                setPending({ mentor, action: 'revoke' });
                setDialogError(null);
              }}
              onActivate={() => void activate(mentor)}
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

      {pending?.action === 'suspend' && (
        <ReasonDialog
          title="Tạm ngưng Mentor"
          description={<>{pending.mentor.fullName}</>}
          confirmLabel="Tạm ngưng"
          placeholder="Ví dụ: Có phản ánh về việc hủy hẹn nhiều lần, cần xem xét trước khi cho nhận hẹn tiếp."
          warning={
            <>
              Mentor sẽ biến khỏi tìm kiếm và không nhận yêu cầu mới, nhưng{' '}
              <strong>
                {pending.mentor.activeSessionCount} buổi đã hẹn vẫn giữ nguyên
              </strong>{' '}
              — cam kết đã có với Mentee phải được tôn trọng. Bạn kích hoạt lại
              được bất cứ lúc nào.
            </>
          }
          busy={busyId === pending.mentor.userId}
          error={dialogError}
          onClose={() => setPending(null)}
          onConfirm={(reason) => void confirmPending(reason)}
        />
      )}

      {pending?.action === 'revoke' && (
        <ReasonDialog
          title="Thu hồi vai trò Mentor"
          description={<>{pending.mentor.fullName}</>}
          confirmLabel="Thu hồi vai trò"
          placeholder="Ví dụ: Xác minh được thông tin kinh nghiệm trong hồ sơ là không đúng thực tế."
          warning={
            <>
              Đây là trạng thái <strong>cuối, không quay lại được</strong>. Người
              này mất vai trò Mentor, và{' '}
              <strong>
                {pending.mentor.activeSessionCount} buổi trong tương lai sẽ bị hủy
              </strong>{' '}
              kèm thông báo cho Mentee. Vai trò Mentee vẫn giữ, nên họ vẫn đặt lịch
              với Mentor khác được. Nếu chỉ muốn tạm dừng thì chọn Tạm ngưng.
            </>
          }
          busy={busyId === pending.mentor.userId}
          error={dialogError}
          onClose={() => setPending(null)}
          onConfirm={(reason) => void confirmPending(reason)}
        />
      )}
    </AdminShell>
  );
}

function MentorCard({
  mentor,
  busy,
  onSuspend,
  onRevoke,
  onActivate,
}: {
  mentor: AdminMentor;
  busy: boolean;
  onSuspend: () => void;
  onRevoke: () => void;
  onActivate: () => void;
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <Avatar src={mentor.avatarUrl} name={mentor.fullName} size="md" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-gray-900">{mentor.fullName}</span>
            <Badge tone={STATUS_TONES[mentor.status]}>
              {STATUS_LABELS[mentor.status]}
            </Badge>
            {mentor.mentorType && (
              <Badge tone="neutral">{MENTOR_TYPE_LABELS[mentor.mentorType]}</Badge>
            )}
            {mentor.accountLocked && <Badge tone="red">Tài khoản bị khóa</Badge>}
          </div>

          <p className="text-sm text-gray-600">{mentor.email}</p>
          {mentor.headline && (
            <p className="mt-0.5 text-sm text-gray-700">{mentor.headline}</p>
          )}

          <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-gray-500">
            {mentor.ratingAvg !== null ? (
              <span className="inline-flex items-center gap-1 font-medium text-gray-700">
                <Star className="size-3.5 fill-accent-400 text-accent-400" aria-hidden />
                {mentor.ratingAvg.toFixed(1)} ({mentor.ratingCount} đánh giá)
              </span>
            ) : (
              /* BR-23 · chưa đủ ngưỡng đánh giá thì chưa công bố điểm */
              <span>
                {mentor.ratingCount > 0
                  ? `Chưa đủ ${MIN_REVIEWS_TO_PUBLISH_RATING} đánh giá (${mentor.ratingCount})`
                  : 'Chưa có đánh giá'}
              </span>
            )}
            <span>·</span>
            <span>{mentor.completedSessionCount} buổi đã hoàn thành</span>
            <span>·</span>
            <span>{mentor.activeSessionCount} buổi đang chờ hoặc đã xác nhận</span>
            {mentor.approvedAt && (
              <>
                <span>·</span>
                <span>Duyệt {formatDate(mentor.approvedAt)}</span>
              </>
            )}
          </p>
        </div>

        {mentor.status === 'ACTIVE' && (
          <Link
            href={`/mentors/${mentor.userId}`}
            target="_blank"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-neu-600 hover:underline"
          >
            Xem hồ sơ
            <ExternalLink className="size-3" aria-hidden />
          </Link>
        )}
      </div>

      <AuditTrail
        action="Đổi trạng thái"
        at={mentor.statusChangedAt}
        by={mentor.statusChangedByName}
        reason={mentor.statusReason}
      />

      {(mentor.status === 'ACTIVE' || mentor.status === 'SUSPENDED') && (
        <div className="mt-4 flex flex-wrap gap-2.5 border-t border-gray-100 pt-4">
          {mentor.status === 'ACTIVE' ? (
            <Button variant="outline" size="sm" disabled={busy} onClick={onSuspend}>
              <PauseCircle className="size-4" aria-hidden />
              Tạm ngưng
            </Button>
          ) : (
            <Button variant="outline" size="sm" disabled={busy} onClick={onActivate}>
              <PlayCircle className="size-4" aria-hidden />
              Kích hoạt lại
            </Button>
          )}

          <Button variant="ghost" size="sm" disabled={busy} onClick={onRevoke}>
            <UserX className="size-4" aria-hidden />
            Thu hồi vai trò
          </Button>
        </div>
      )}
    </Card>
  );
}
