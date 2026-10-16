'use client';

import { KeyRound, Lock, LockOpen, Search, ShieldCheck } from 'lucide-react';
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
import { formatDate } from '@/features/mentors/labels';
import {
  ApiError,
  api,
  type AdminUser,
  type UserRole,
  type UserStatus,
} from '@/lib/api';

const ROLE_LABELS: Record<UserRole, string> = {
  MENTEE: 'Mentee',
  MENTOR: 'Mentor',
  ADMIN: 'Quản trị viên',
};

/** Giá trị hợp lệ của hai bộ lọc, dùng để lọc lại giá trị đến từ query string */
const USER_ROLES = ['MENTEE', 'MENTOR', 'ADMIN'] as const satisfies readonly UserRole[];
const USER_STATUSES = ['ACTIVE', 'LOCKED'] as const satisfies readonly UserStatus[];

/**
 * A-02 · Quản lý người dùng (M-15).
 *
 * Theo QĐ-12 và BR-73, Admin có quyền trên TRẠNG THÁI chứ không trên NỘI DUNG.
 * Vì vậy màn hình này chỉ có ba hành động: khóa, mở khóa, và gửi link đặt lại mật
 * khẩu. Không có nút nào sửa hồ sơ hay xem mật khẩu của người dùng.
 *
 * Hộp thoại khóa tài khoản nói trước bốn hệ quả của BR-70. Người bấm cần biết
 * việc này kéo theo hủy buổi hẹn của người khác, không chỉ là "chặn đăng nhập".
 */
export function AdminUsersView() {
  const { user: me } = useAuth();
  const isAdmin = me?.roles.includes('ADMIN') ?? false;

  // Bộ lọc ban đầu có thể do A-01 đặt qua query string, ví dụ khi bấm vào con số
  // "tài khoản đang bị khóa" thì tới đây với ?status=LOCKED
  const initial = useInitialFilter();

  const [draftQuery, setDraftQuery] = useState('');
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<UserRole | ''>(() =>
    initial.oneOf('role', USER_ROLES),
  );
  const [status, setStatus] = useState<UserStatus | ''>(() =>
    initial.oneOf('status', USER_STATUSES),
  );
  const [page, setPage] = useState(1);

  const [flash, setFlash] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [locking, setLocking] = useState<AdminUser | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api.adminUsers({
        q: query || undefined,
        role: role || undefined,
        status: status || undefined,
        page,
      }),
    [query, role, status, page],
  );

  const { data, loading, error, reload } = useAdminData(load, isAdmin);

  /** Đổi bộ lọc thì về trang 1 — giữ trang cũ dễ ra danh sách trống vô cớ */
  const refilter = (apply: () => void) => {
    apply();
    setPage(1);
    setFlash(null);
  };

  const lock = async (reason: string) => {
    if (!locking) return;
    setBusyId(locking.id);
    setDialogError(null);
    try {
      const result = await api.lockUser(locking.id, reason);
      setFlash(
        result.cancelledSessions > 0
          ? `Đã khóa tài khoản ${locking.fullName}. ${result.cancelledSessions} buổi hẹn trong tương lai đã bị hủy và hai bên đã được thông báo.`
          : `Đã khóa tài khoản ${locking.fullName}. Người này không còn buổi hẹn nào trong tương lai.`,
      );
      setLocking(null);
      reload();
    } catch (err) {
      setDialogError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  const act = async (
    target: AdminUser,
    run: () => Promise<unknown>,
    message: string,
  ) => {
    setBusyId(target.id);
    setFlash(null);
    setActionError(null);
    try {
      await run();
      setFlash(message);
      reload();
    } catch (err) {
      setActionError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell
      title="Quản lý người dùng"
      subtitle="Khóa, mở khóa tài khoản và gửi link đặt lại mật khẩu."
      loading={loading}
      onReload={reload}
      toolbar={
        <FilterBar>
          {/* `items-end` căn nút Tìm theo đáy ô nhập bên cạnh, thay cho cách cũ
              là đặt `mt-7` trên nút để tự đẩy qua chiều cao nhãn. Con số đó chỉ
              đúng khi nhãn vừa một dòng, nên nhãn gãy dòng là nút lệch ngay —
              màn hình Quản lý Mentor đã gặp đúng lỗi này. Nhãn ở đây đang ngắn
              nên chưa lộ, nhưng cùng một lỗi. */}
          <form
            className="flex flex-1 items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              refilter(() => setQuery(draftQuery.trim()));
            }}
          >
            <div className="flex-1">
              <Field label="Tìm theo tên hoặc email">
                {({ id }) => (
                  <TextInput
                    id={id}
                    value={draftQuery}
                    placeholder="Ví dụ: minhanh@…"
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
            <Field label="Vai trò">
              {({ id }) => (
                <Select
                  id={id}
                  value={role}
                  onChange={(e) =>
                    refilter(() => setRole(e.target.value as UserRole | ''))
                  }
                >
                  <option value="">Tất cả</option>
                  <option value="MENTEE">Mentee</option>
                  <option value="MENTOR">Mentor</option>
                  <option value="ADMIN">Quản trị viên</option>
                </Select>
              )}
            </Field>
          </div>

          <div className="sm:w-40">
            <Field label="Trạng thái">
              {({ id }) => (
                <Select
                  id={id}
                  value={status}
                  onChange={(e) =>
                    refilter(() => setStatus(e.target.value as UserStatus | ''))
                  }
                >
                  <option value="">Tất cả</option>
                  <option value="ACTIVE">Đang hoạt động</option>
                  <option value="LOCKED">Đã bị khóa</option>
                </Select>
              )}
            </Field>
          </div>
        </FilterBar>
      }
    >
      {flash && <Alert tone="success">{flash}</Alert>}
      {(error ?? actionError) && (
        <Alert tone="error">{error ?? actionError}</Alert>
      )}

      {loading ? (
        <LoadingBlock />
      ) : !data || data.items.length === 0 ? (
        <EmptyBlock>Không có người dùng nào khớp bộ lọc.</EmptyBlock>
      ) : (
        <>
          {data.items.map((row) => (
            <UserCard
              key={row.id}
              row={row}
              busy={busyId === row.id}
              onLock={() => {
                setLocking(row);
                setDialogError(null);
              }}
              onUnlock={() =>
                void act(
                  row,
                  () => api.unlockUser(row.id),
                  `Đã mở khóa tài khoản ${row.fullName}. Các buổi hẹn đã bị hủy trước đó không được phục hồi.`,
                )
              }
              onSendReset={() =>
                void act(
                  row,
                  () => api.sendPasswordReset(row.id),
                  `Đã gửi link đặt lại mật khẩu tới ${row.email}. Link hiệu lực 1 giờ.`,
                )
              }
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

      {locking && (
        <ReasonDialog
          title="Khóa tài khoản"
          description={
            <>
              {locking.fullName} · {locking.email}
            </>
          }
          confirmLabel="Khóa tài khoản"
          placeholder="Ví dụ: Tài khoản có dấu hiệu mạo danh giảng viên của trường."
          warning={
            <>
              Khóa tài khoản kéo theo bốn việc cùng lúc:
              <ul className="mt-1.5 list-inside list-disc space-y-0.5">
                <li>Người này bị đăng xuất khỏi mọi thiết bị</li>
                <li>
                  Mọi buổi hẹn trong tương lai bị hủy, ở cả vai Mentee lẫn Mentor
                </li>
                <li>Bên còn lại của từng buổi được thông báo kèm lý do</li>
                <li>Hồ sơ Mentor biến khỏi kết quả tìm kiếm</li>
              </ul>
              Mở khóa lại được, nhưng các buổi đã hủy thì không phục hồi.
            </>
          }
          busy={busyId === locking.id}
          error={dialogError}
          onClose={() => setLocking(null)}
          onConfirm={(reason) => void lock(reason)}
        />
      )}
    </AdminShell>
  );
}

function UserCard({
  row,
  busy,
  onLock,
  onUnlock,
  onSendReset,
}: {
  row: AdminUser;
  busy: boolean;
  onLock: () => void;
  onUnlock: () => void;
  onSendReset: () => void;
}) {
  const locked = row.status === 'LOCKED';
  const isOtherAdmin = !row.isSelf && row.roles.includes('ADMIN');

  return (
    <Card className="p-5">
      <div className="flex items-start gap-3">
        <Avatar src={row.avatarUrl} name={row.fullName} size="md" />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {/* BR-13b · Admin xem được nội dung hồ sơ ở chế độ chỉ đọc */}
            <Link
              href={`/mentees/${row.id}`}
              className="font-semibold text-gray-900 hover:text-neu-700 hover:underline"
            >
              {row.fullName}
            </Link>
            {row.isSelf && <Badge tone="blue">Bạn</Badge>}
            {locked ? (
              <Badge tone="red">Đã bị khóa</Badge>
            ) : (
              <Badge tone="green">Đang hoạt động</Badge>
            )}
            {row.roles.map((r) => (
              <Badge key={r} tone={r === 'ADMIN' ? 'yellow' : 'neutral'}>
                {ROLE_LABELS[r]}
              </Badge>
            ))}
          </div>

          <p className="text-sm text-gray-600">{row.email}</p>

          <p className="mt-0.5 text-xs text-gray-500">
            Tham gia {formatDate(row.joinedAt)} · {row.menteeSessionCount} buổi
            với vai Mentee · {row.mentorSessionCount} buổi với vai Mentor
            {row.mentorStatus && ` · Hồ sơ Mentor: ${row.mentorStatus}`}
            {!row.emailVerified && ' · Chưa xác thực email'}
          </p>
        </div>
      </div>

      {/* BR-51 · Cảnh báo hủy muộn nhiều lần.
          Chỉ thông tin, KHÔNG tự động xử phạt: ba lần hủy sát giờ có thể là ba
          lần gặp chuyện thật, nên quyết định làm gì vẫn thuộc Quản trị viên.
          Chỉ đếm hủy muộn — hủy sớm là việc bình thường của sắp xếp lịch. */}
      {row.hasLateCancelWarning && (
        <Alert tone="warning" className="mt-3">
          <span className="font-medium">
            Đã hủy sát giờ {row.lateCancelCount30d} lần trong 30 ngày gần nhất.
          </span>{' '}
          Bạn có thể xem chi tiết từng buổi ở màn hình Theo dõi buổi mentoring.
          Hệ thống không tự xử lý — cảnh báo này chỉ để bạn nắm tình hình.
        </Alert>
      )}

      <AuditTrail
        action="Khóa"
        at={row.lockedAt}
        by={row.lockedByName}
        reason={row.lockedReason}
      />

      <div className="mt-4 flex flex-wrap gap-2.5 border-t border-gray-100 pt-4">
        {locked ? (
          <Button variant="outline" size="sm" disabled={busy} onClick={onUnlock}>
            <LockOpen className="size-4" aria-hidden />
            Mở khóa
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            /* BR-10 · không tự khóa mình, và không khóa Quản trị viên khác */
            disabled={busy || row.isSelf || isOtherAdmin}
            onClick={onLock}
          >
            <Lock className="size-4" aria-hidden />
            Khóa tài khoản
          </Button>
        )}

        <Button
          variant="ghost"
          size="sm"
          disabled={busy || locked}
          onClick={onSendReset}
        >
          <KeyRound className="size-4" aria-hidden />
          Gửi link đặt lại mật khẩu
        </Button>
      </div>

      {(row.isSelf || isOtherAdmin) && !locked && (
        <p className="mt-2.5 flex items-start gap-1.5 text-xs text-gray-500">
          <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden />
          {row.isSelf
            ? 'Bạn không thể tự khóa tài khoản của chính mình.'
            : 'Không khóa được tài khoản Quản trị viên khác.'}
        </p>
      )}
    </Card>
  );
}
