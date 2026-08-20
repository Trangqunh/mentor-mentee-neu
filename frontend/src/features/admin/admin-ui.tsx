'use client';

import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Inbox,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button, ButtonLink } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { Field, Textarea } from '@/components/ui/field';
import { Modal } from '@/components/ui/modal';
import { useAuth } from '@/features/auth/auth-context';
import { ADMIN_REASON_MAX, ADMIN_REASON_MIN } from '@/lib/api';
import { cn } from '@/lib/utils';

/**
 * Các mảnh dùng chung cho năm màn hình quản trị của M-15.
 *
 * Gom lại vì cả năm màn hình có cùng khung: chặn người không phải Admin, tiêu đề
 * kèm mã màn hình, nút tải lại, phân trang, và hộp thoại nhập lý do của BR-74.
 */

/**
 * Khung chung của một màn hình quản trị.
 *
 * Việc chặn ở phía giao diện chỉ để người dùng không thấy trang trống rồi tự hỏi
 * vì sao. Dữ liệu thật vẫn do `RolesGuard` ở backend bảo vệ.
 */
export function AdminShell({
  code,
  title,
  subtitle,
  loading,
  onReload,
  toolbar,
  children,
  wide,
}: {
  code: string;
  title: string;
  subtitle: string;
  loading: boolean;
  onReload: () => void;
  toolbar?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  const { user } = useAuth();
  const isAdmin = user?.roles.includes('ADMIN') ?? false;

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
    <div className={cn('mx-auto px-4 py-10', wide ? 'max-w-5xl' : 'max-w-3xl')}>
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-neu-600 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Khu vực quản trị
      </Link>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Badge>{code}</Badge>
          <h1 className="mt-2 text-2xl font-semibold text-gray-900">{title}</h1>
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
              đều được lưu vết cùng người thực hiện và thời điểm (BR-74)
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
