'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Badge, Card } from '@/components/ui/card';
import { Field, Select } from '@/components/ui/field';
import { StarDisplay } from '@/components/ui/star-rating';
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
import { ApiError, api, type AdminReview } from '@/lib/api';
import { formatDateTime } from '@/lib/utils';

/** 'all' thay vì chuỗi rỗng vì bộ lọc này có ba giá trị, trong đó có false */
type HiddenFilter = 'all' | 'visible' | 'hidden';

const HIDDEN_FILTERS = ['all', 'visible', 'hidden'] as const satisfies readonly HiddenFilter[];

/**
 * A-05 · Quản lý đánh giá (M-15).
 *
 * Admin chỉ ẨN hoặc HIỆN LẠI. Không sửa nhận xét, không đổi số sao, không xóa
 * cứng (QĐ-12, BR-73). Ẩn mềm giữ được bản gốc để đối chiếu nếu có tranh chấp, và
 * chủ đánh giá vẫn thấy đánh giá của mình kèm nhãn đã bị ẩn (BR-61).
 *
 * Mỗi lần ẩn hoặc hiện lại đều làm điểm trung bình của Mentor được tính lại
 * (BR-62). Hộp thoại nói trước việc này, vì ẩn một đánh giá 1 sao sẽ kéo điểm
 * Mentor lên — hệ quả mà người bấm cần biết mình đang tạo ra.
 */
export function AdminReviewsView() {
  const { user: me } = useAuth();
  const isAdmin = me?.roles.includes('ADMIN') ?? false;

  // A-01 dẫn sang đây kèm ?hidden=hidden khi bấm vào số đánh giá đang bị ẩn
  const initial = useInitialFilter();

  const [rating, setRating] = useState<number | ''>('');
  const [hidden, setHidden] = useState<HiddenFilter>(() =>
    initial.oneOfOr('hidden', HIDDEN_FILTERS, 'all'),
  );
  const [page, setPage] = useState(1);

  const [flash, setFlash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [hiding, setHiding] = useState<AdminReview | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const load = useCallback(
    () =>
      api.adminReviews({
        rating: rating === '' ? undefined : rating,
        isHidden: hidden === 'all' ? undefined : hidden === 'hidden',
        page,
      }),
    [rating, hidden, page],
  );

  const { data, loading, error, reload } = useAdminData(load, isAdmin);

  const refilter = (apply: () => void) => {
    apply();
    setPage(1);
    setFlash(null);
  };

  const hide = async (reason: string) => {
    if (!hiding) return;
    setBusyId(hiding.id);
    setDialogError(null);
    try {
      await api.hideReview(hiding.id, reason);
      setFlash(
        `Đã ẩn đánh giá dành cho ${hiding.mentorName}. Điểm trung bình của Mentor đã được tính lại và đánh giá này không còn hiện ở trang hồ sơ.`,
      );
      setHiding(null);
      reload();
    } catch (err) {
      setDialogError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  const unhide = async (review: AdminReview) => {
    setBusyId(review.id);
    setFlash(null);
    setActionError(null);
    try {
      await api.unhideReview(review.id);
      setFlash(
        `Đã hiện lại đánh giá dành cho ${review.mentorName}. Điểm trung bình đã được tính lại.`,
      );
      reload();
    } catch (err) {
      setActionError((err as ApiError).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AdminShell
      title="Quản lý đánh giá"
      subtitle="Ẩn đánh giá không phù hợp. Không sửa nội dung, không xóa cứng."
      loading={loading}
      onReload={reload}
      toolbar={
        <FilterBar>
          <div className="sm:w-40">
            <Field label="Số sao">
              {({ id }) => (
                <Select
                  id={id}
                  value={rating}
                  onChange={(e) =>
                    refilter(() =>
                      setRating(e.target.value === '' ? '' : Number(e.target.value)),
                    )
                  }
                >
                  <option value="">Tất cả</option>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} sao
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <div className="sm:w-48">
            <Field label="Trạng thái">
              {({ id }) => (
                <Select
                  id={id}
                  value={hidden}
                  onChange={(e) =>
                    refilter(() => setHidden(e.target.value as HiddenFilter))
                  }
                >
                  <option value="all">Tất cả</option>
                  <option value="visible">Đang hiện</option>
                  <option value="hidden">Đã bị ẩn</option>
                </Select>
              )}
            </Field>
          </div>

          {data && (
            <p className="text-xs text-gray-500 sm:mb-3.5 sm:ml-auto">
              Toàn hệ thống đang có {data.hiddenCount} đánh giá bị ẩn
            </p>
          )}
        </FilterBar>
      }
    >
      {flash && <Alert tone="success">{flash}</Alert>}
      {(error ?? actionError) && <Alert tone="error">{error ?? actionError}</Alert>}

      {loading ? (
        <LoadingBlock />
      ) : !data || data.items.length === 0 ? (
        <EmptyBlock>Không có đánh giá nào khớp bộ lọc.</EmptyBlock>
      ) : (
        <>
          {data.items.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              busy={busyId === review.id}
              onHide={() => {
                setHiding(review);
                setDialogError(null);
              }}
              onUnhide={() => void unhide(review)}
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

      {hiding && (
        <ReasonDialog
          title="Ẩn đánh giá"
          description={
            <>
              Đánh giá {hiding.rating} sao của {hiding.menteeName} dành cho{' '}
              {hiding.mentorName}
            </>
          }
          confirmLabel="Ẩn đánh giá"
          placeholder="Ví dụ: Nhận xét chứa thông tin cá nhân của người khác và lời lẽ xúc phạm."
          warning={
            <>
              Đánh giá được <strong>ẩn mềm</strong>: nội dung gốc vẫn lưu lại để đối
              chiếu nếu có tranh chấp, và người viết vẫn thấy đánh giá của mình kèm
              nhãn đã bị ẩn. Điểm trung bình của Mentor sẽ được tính lại ngay.
              Bạn hiện lại được bất cứ lúc nào.
            </>
          }
          busy={busyId === hiding.id}
          error={dialogError}
          onClose={() => setHiding(null)}
          onConfirm={(reason) => void hide(reason)}
        />
      )}
    </AdminShell>
  );
}

function ReviewCard({
  review,
  busy,
  onHide,
  onUnhide,
}: {
  review: AdminReview;
  busy: boolean;
  onHide: () => void;
  onUnhide: () => void;
}) {
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <StarDisplay rating={review.rating} size="sm" />
          {review.isHidden ? (
            <Badge tone="red">Đã bị ẩn</Badge>
          ) : (
            <Badge tone="green">Đang hiện</Badge>
          )}
        </div>
        <p className="text-xs text-gray-500">{formatDateTime(review.createdAt)}</p>
      </div>

      <p className="mt-2 text-sm text-gray-600">
        <strong className="text-gray-900">{review.menteeName}</strong> đánh giá{' '}
        <strong className="text-gray-900">{review.mentorName}</strong> · chủ đề{' '}
        {review.topicText}
      </p>

      {review.comment ? (
        <p className="mt-3 rounded-lg bg-gray-50 px-3.5 py-3 text-sm leading-relaxed whitespace-pre-line text-gray-800">
          {review.comment}
        </p>
      ) : (
        <p className="mt-3 text-sm text-gray-500 italic">
          Không có nhận xét, chỉ chấm sao.
        </p>
      )}

      <AuditTrail
        action="Ẩn"
        at={review.hiddenAt}
        by={review.hiddenByName}
        reason={review.hiddenReason}
      />

      <div className="mt-4 border-t border-gray-100 pt-4">
        {review.isHidden ? (
          <Button variant="outline" size="sm" disabled={busy} onClick={onUnhide}>
            <Eye className="size-4" aria-hidden />
            Hiện lại
          </Button>
        ) : (
          <Button variant="outline" size="sm" disabled={busy} onClick={onHide}>
            <EyeOff className="size-4" aria-hidden />
            Ẩn đánh giá
          </Button>
        )}
      </div>
    </Card>
  );
}
