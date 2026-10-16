'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * Hộp thoại dùng chung.
 *
 * Tự viết thay vì thêm thư viện: cả dự án chỉ cần vài hộp thoại đơn giản, mà
 * kéo về một thư viện dialog đầy đủ thì thêm phụ thuộc lớn cho một nhu cầu nhỏ.
 *
 * Phần khả năng truy cập đã xử lý: đóng bằng Escape, bấm ra ngoài để đóng,
 * chuyển tiêu điểm vào hộp thoại khi mở và trả về đúng chỗ cũ khi đóng, khóa
 * cuộn trang phía sau, và nối tiêu đề bằng `aria-labelledby` để trình đọc màn
 * hình đọc đúng.
 */
export function Modal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'md' | 'lg';
}) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusTo = useRef<HTMLElement | null>(null);

  /**
   * Giữ `onClose` trong ref để effect phía dưới KHÔNG phụ thuộc vào nó.
   *
   * ĐÂY LÀ CHỖ TỪNG GÂY LỖI NẶNG, đừng gỡ ra. Trước đây effect khai
   * `[open, onClose]`. Mọi nơi gọi đều truyền hàm tạo mới mỗi lần render, kiểu
   * `onClose={() => setRejecting(null)}` — hoàn toàn bình thường trong React.
   * Hậu quả: mỗi lần gõ một ký tự vào ô trong hộp thoại thì component cha render
   * lại, `onClose` có identity mới, effect bị coi là đổi phụ thuộc nên chạy lại
   * cả phần dọn dẹp lẫn phần thân:
   *
   *   dọn dẹp → `restoreFocusTo.current?.focus()` KÉO TIÊU ĐIỂM RA KHỎI Ô ĐANG GÕ
   *   thân    → `panelRef.current?.focus()` đẩy tiêu điểm sang khung hộp thoại
   *
   * Người dùng gõ được đúng một ký tự rồi mất tiêu điểm, và vì ô bị blur nên
   * thông báo lỗi "cần ít nhất N ký tự" hiện ra ngay — trông như hộp thoại tự
   * chặn không cho nhập. Các hộp thoại ở màn hình quản trị bị lỗi này; nhóm hộp
   * thoại buổi hẹn thì không, vì chúng truyền một hàm `close` đã bọc
   * `useCallback` nên identity ổn định. Sự khác biệt tình cờ đó làm lỗi khó thấy.
   *
   * Sửa ở `Modal` chứ không sửa ở từng nơi gọi: component dùng chung không nên
   * đòi hỏi nơi gọi phải nhớ bọc `useCallback` mới chạy đúng.
   */
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;

    // Nhớ nút vừa bấm để mở, đóng xong trả tiêu điểm về đó. Không làm việc này
    // thì người dùng bàn phím bị mất dấu, phải Tab lại từ đầu trang.
    restoreFocusTo.current = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      restoreFocusTo.current?.focus();
    };
    // CHỈ `open`. Thêm `onClose` vào đây là lặp lại đúng lỗi nói ở trên.
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-gray-900/50 p-0 sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-xl outline-none sm:rounded-2xl',
          size === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-lg',
        )}
      >
        <div className="flex items-start gap-3 border-b border-gray-100 px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base font-semibold text-gray-900">
              {title}
            </h2>
            {description && (
              <div className="mt-1 text-sm leading-relaxed text-gray-600">
                {description}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="-mr-1.5 grid size-8 shrink-0 place-items-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="size-4.5" aria-hidden />
          </button>
        </div>

        {children && <div className="px-5 py-4">{children}</div>}

        {footer && (
          <div className="flex flex-col-reverse gap-2.5 border-t border-gray-100 px-5 py-4 sm:flex-row sm:justify-end">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
