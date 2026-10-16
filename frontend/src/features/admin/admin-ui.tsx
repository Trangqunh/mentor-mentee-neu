'use client';

import {
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { ADMIN_REASON_MAX, ADMIN_REASON_MIN } from '@/lib/api';
import { cn } from '@/lib/utils';

/**
 * Các mảnh dùng chung cho sáu màn hình quản trị con của M-15.
 *
 * Gom lại vì cả sáu có cùng khung: tiêu đề kèm mã màn hình, nút tải lại, phân
 * trang, và hộp thoại nhập lý do của BR-74.
 */

/**
 * Tiêu đề và khung nội dung của một màn hình quản trị.
 *
 * KHÔNG còn chứa: phép kiểm vai trò (nay ở `AdminGuard` của layout), khung trang
 * với chiều rộng riêng (nay ở layout), và liên kết "← Khu vực quản trị" (cột danh
 * mục bên trái đã luôn hiện nên không cần đường quay về nữa).
 *
 * Hai prop đã bỏ:
 *   - `wide`: chiều rộng nay do layout quyết, nên ba màn hình từng đặt `wide` và
 *     ba màn hình không đặt sẽ rộng bằng nhau — đó là điều đúng, vì khác nhau
 *     giữa chúng chỉ là ngẫu nhiên lịch sử chứ không có lý do nào.
 *   - `code`: mã A-xx không còn hiện trên giao diện. Nó là mã tra chéo với tài
 *     liệu dành cho người viết báo cáo, còn với Quản trị viên thì chỉ là chữ lạ
 *     chiếm chỗ ngay trên tiêu đề. Mã vẫn nằm trong chú thích đầu mỗi tệp màn
 *     hình, nơi người đọc code cần tới nó.
 */
export function AdminShell({
  title,
  subtitle,
  loading,
  onReload,
  toolbar,
  children,
}: {
  title: string;
  subtitle: string;
  loading: boolean;
  onReload: () => void;
  toolbar?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">{title}</h1>
          <p className="mt-1 text-sm text-gray-600">{subtitle}</p>
        </div>

        <Button variant="ghost" size="sm" onClick={onReload} disabled={loading}>
          <RefreshCw className={cn('size-4', loading && 'animate-spin')} aria-hidden />
          Làm mới
        </Button>
      </div>

      {toolbar && <div className="mt-5">{toolbar}</div>}

      <div className="mt-5 space-y-4">{children}</div>
    </div>
  );
}

/** Hàng bộ lọc, xếp lại thành một cột trên màn hình hẹp */
export function FilterBar({ children }: { children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:flex-wrap sm:items-end">
      {children}
    </Card>
  );
}

export function LoadingBlock() {
  return (
    <div className="flex flex-col items-center gap-3 py-16">
      <Loader2 className="size-7 animate-spin text-neu-600" aria-hidden />
      <p className="text-sm text-gray-500">Đang tải…</p>
    </div>
  );
}

export function EmptyBlock({ children }: { children: ReactNode }) {
  return (
    <Card className="px-6 py-14 text-center">
      <Inbox className="mx-auto size-9 text-gray-300" aria-hidden />
      <p className="mt-3 text-sm text-gray-600">{children}</p>
    </Card>
  );
}

/**
 * Phân trang đơn giản: lùi, tiến, và số trang hiện tại.
 *
 * Không làm dãy số trang bấm được: dữ liệu quản trị luôn xếp mới nhất lên trước
 * nên người dùng đi tuần tự hoặc thu hẹp bộ lọc, chứ không nhảy tới trang 7.
 */
export function Pager({
  page,
  totalPages,
  total,
  onChange,
  disabled,
}: {
  page: number;
  totalPages: number;
  total: number;
  onChange: (page: number) => void;
  disabled?: boolean;
}) {
  if (totalPages <= 1) {
    return (
      <p className="text-center text-xs text-gray-500">Tổng {total} kết quả</p>
    );
  }

  return (
    <div className="flex items-center justify-center gap-3">
      <Button
        variant="outline"
        size="sm"
        disabled={disabled || page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft className="size-4" aria-hidden />
        Trước
      </Button>
      <span className="text-xs text-gray-500">
        Trang {page}/{totalPages} · {total} kết quả
      </span>
      <Button
        variant="outline"
        size="sm"
        disabled={disabled || page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        Sau
        <ChevronRight className="size-4" aria-hidden />
      </Button>
    </div>
  );
}

/**
 * BR-74 · Hộp thoại nhập lý do cho một hành động đổi trạng thái.
 *
 * Dùng cho khóa tài khoản, tạm ngưng và thu hồi Mentor, ẩn đánh giá, hủy buổi
 * hẹn. Ràng buộc độ dài lấy đúng con số mà backend kiểm, nên không có cảnh nút
 * bấm được rồi server từ chối.
 *
 * Cha chỉ dựng component này khi cần (`{pending && <ReasonDialog …/>}`), nhờ vậy
 * ô nhập tự rỗng lại ở lần mở sau mà không cần đặt lại trạng thái bằng effect.
 */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  placeholder,
  warning,
  danger = true,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  title: string;
  description?: ReactNode;
  confirmLabel: string;
  placeholder: string;
  warning?: ReactNode;
  danger?: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  const trimmed = reason.trim();
  const tooShort = trimmed.length < ADMIN_REASON_MIN;

  return (
    <Modal
      open
      title={title}
      description={description}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Quay lại
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            disabled={busy}
            onClick={() => {
              setTouched(true);
              if (!tooShort) onConfirm(trimmed);
            }}
          >
            {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {busy ? 'Đang xử lý…' : confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {warning && <Alert tone="warning">{warning}</Alert>}

        <Field
          label="Lý do"
          required
          error={touched && tooShort ? `Cần ít nhất ${ADMIN_REASON_MIN} ký tự.` : undefined}
          hint={
            <>
              {trimmed.length}/{ADMIN_REASON_MAX} ký tự · Mọi thao tác quản trị
              đều được lưu vết cùng người thực hiện và thời điểm
            </>
          }
        >
          {({ id, invalid }) => (
            <Textarea
              id={id}
              invalid={invalid}
              value={reason}
              maxLength={ADMIN_REASON_MAX}
              placeholder={placeholder}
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

/** Vết của một hành động quản trị: ai làm, lúc nào, vì sao (BR-74) */
export function AuditTrail({
  action,
  at,
  by,
  reason,
}: {
  action: string;
  at: string | null;
  by: string | null;
  reason: string | null;
}) {
  if (!at) return null;

  return (
    <div className="mt-3 rounded-lg bg-gray-50 px-3.5 py-2.5 text-xs text-gray-600">
      <p>
        {action} {by ? <>bởi <strong>{by}</strong></> : null} ·{' '}
        {new Intl.DateTimeFormat('vi-VN', {
          dateStyle: 'short',
          timeStyle: 'short',
          timeZone: 'Asia/Ho_Chi_Minh',
        }).format(new Date(at))}
      </p>
      {reason && (
        <p className="mt-1 leading-relaxed">
          <span className="font-medium">Lý do: </span>
          {reason}
        </p>
      )}
    </div>
  );
}
