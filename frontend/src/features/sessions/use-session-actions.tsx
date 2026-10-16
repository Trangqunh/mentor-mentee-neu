'use client';

import { useCallback, useState, type ReactNode } from 'react';
import {
  CancelDialog,
  CompleteDialog,
  NoShowDialog,
} from '@/app/me/sessions/lifecycle-dialogs';
import {
  ConfirmDialog,
  RejectDialog,
} from '@/app/me/sessions/respond-dialogs';
import { ReviewDialog } from '@/app/me/sessions/review-dialog';
import type { SessionCardActions } from '@/app/me/sessions/session-card';
import { ApiError, api, type SessionItem } from '@/lib/api';

type Kind = 'confirm' | 'reject' | 'cancel' | 'complete' | 'noShow' | 'review';

/**
 * Sáu hành động trên một buổi hẹn, dùng ở cả trang danh sách và trang chi tiết.
 *
 * Gom vào một hook vì hai trang cần y hệt nhau: mở hộp thoại, trạng thái đang
 * gửi, thông báo lỗi, và cách xử lý khi buổi hẹn vừa đổi trạng thái. Viết riêng
 * ở hai chỗ thì sớm muộn một chỗ xử lý 409 khác chỗ kia.
 *
 * `onDone` được gọi sau mỗi hành động thành công, và cả khi gặp lỗi 409 — vì 409
 * nghĩa là dữ liệu trên máy đã cũ, phải nạp lại mới thấy tình trạng thật.
 */
export function useSessionActions(onDone: () => void | Promise<void>): {
  actions: SessionCardActions;
  dialogs: ReactNode;
  flash: string | null;
  clearFlash: () => void;
} {
  const [kind, setKind] = useState<Kind | null>(null);
  const [target, setTarget] = useState<SessionItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const open = (next: Kind) => (session: SessionItem) => {
    setKind(next);
    setTarget(session);
    setError(null);
  };

  const close = useCallback(() => {
    setKind(null);
    setTarget(null);
    setError(null);
  }, []);

  const run = useCallback(
    async (action: () => Promise<unknown>, message: string) => {
      setBusy(true);
      setError(null);
      try {
        await action();
        close();
        setFlash(message);
        await onDone();
      } catch (err) {
        const e = err as ApiError;
        setError(e.message);

        // 409 nghĩa là buổi hẹn vừa đổi trạng thái ở nơi khác: bên kia vừa hủy,
        // yêu cầu vừa hết hạn, hoặc hệ thống vừa tự hoàn thành. Bấm lại cũng
        // không được nên đóng hộp thoại và nạp lại dữ liệu.
        if (e.status === 409) {
          close();
          await onDone();
        }
      } finally {
        setBusy(false);
      }
    },
    [close, onDone],
  );

  const shown = (k: Kind) => (kind === k ? target : null);
  const name = target?.party.fullName ?? '';

  return {
    actions: {
      onConfirm: open('confirm'),
      onReject: open('reject'),
      onCancel: open('cancel'),
      onComplete: open('complete'),
      onNoShow: open('noShow'),
      onReview: open('review'),
    },

    flash,
    clearFlash: () => setFlash(null),

    dialogs: (
      <>
        {/* `key` theo mã buổi hẹn để các ô nhập được dựng lại khi đổi buổi */}
        <ConfirmDialog
          key={`confirm-${target?.id ?? 'none'}`}
          session={shown('confirm')}
          busy={busy}
          error={error}
          onClose={close}
          onSubmit={(input) =>
            void run(
              () => api.confirmSession(target!.id, input),
              `Đã xác nhận buổi với ${name}. Buổi hẹn đã chuyển sang tab Sắp tới.`,
            )
          }
        />

        <RejectDialog
          key={`reject-${target?.id ?? 'none'}`}
          session={shown('reject')}
          busy={busy}
          error={error}
          onClose={close}
          onSubmit={(reason) =>
            void run(
              () => api.rejectSession(target!.id, reason),
              `Đã gửi phản hồi cho ${name}.`,
            )
          }
        />

        <CancelDialog
          key={`cancel-${target?.id ?? 'none'}`}
          session={shown('cancel')}
          busy={busy}
          error={error}
          onClose={close}
          onSubmit={(reason) =>
            void run(
              () => api.cancelSession(target!.id, reason),
              // BR-48b · Hủy sát giờ thì nói rõ là đã được ghi nhận, để người
              // dùng không bất ngờ khi thấy nhãn đó xuất hiện trong lịch sử
              target!.cancelKind === 'LATE'
                ? `Đã hủy buổi hẹn và thông báo cho ${name}. Lượt hủy này được ghi nhận là hủy sát giờ.`
                : `Đã hủy buổi hẹn. ${name} sẽ nhận được thông báo kèm lý do.`,
            )
          }
        />

        <CompleteDialog
          key={`complete-${target?.id ?? 'none'}`}
          session={shown('complete')}
          busy={busy}
          error={error}
          onClose={close}
          onSubmit={(privateNote) =>
            void run(
              () => api.completeSession(target!.id, privateNote),
              `Đã ghi nhận buổi hoàn thành. ${name} sẽ được nhắc viết đánh giá.`,
            )
          }
        />

        <NoShowDialog
          key={`noshow-${target?.id ?? 'none'}`}
          session={shown('noShow')}
          busy={busy}
          error={error}
          onClose={close}
          onSubmit={(reason) =>
            void run(
              () => api.markSessionNoShow(target!.id, reason),
              'Đã ghi nhận buổi này là vắng mặt.',
            )
          }
        />

        {/* Một hộp thoại cho cả gửi mới và sửa: có đánh giá cũ thì gọi sửa */}
        <ReviewDialog
          key={`review-${target?.id ?? 'none'}-${target?.review?.updatedAt ?? ''}`}
          session={shown('review')}
          busy={busy}
          error={error}
          onClose={close}
          onSubmit={(input) =>
            void run(
              () =>
                target!.review
                  ? api.updateReview(target!.review.id, input)
                  : api.createReview(target!.id, input),
              target!.review
                ? 'Đã cập nhật đánh giá của bạn.'
                : `Cảm ơn bạn đã đánh giá ${name}.`,
            )
          }
        />
      </>
    ),
  };
}
