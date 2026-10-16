'use client';

import { useSearchParams } from 'next/navigation';
import { useMemo } from 'react';

/**
 * Đọc giá trị bộ lọc ban đầu từ query string của màn hình quản trị.
 *
 * Có để bảng điều khiển A-01 dẫn sang được một màn hình ĐÃ LỌC SẴN. Không có nó
 * thì mỗi con số ở A-01 chỉ mở ra một danh sách đầy đủ, và Quản trị viên vừa
 * biết "có 1 tài khoản đang bị khóa" lại phải tự đi lọc lại để tìm nó.
 *
 * Mỗi màn hình vẫn giữ bộ lọc trong state của mình như trước; hook này chỉ cấp
 * GIÁ TRỊ KHỞI TẠO. Nghĩa là người dùng đổi bộ lọc sau đó thì query string không
 * đổi theo, và điều đó có chủ đích: đồng bộ hai chiều sẽ kéo theo chuyện ghi lịch
 * sử trình duyệt mỗi lần gõ vào ô tìm kiếm, mà việc đó không ai cần ở đây.
 *
 * Luôn đối chiếu với danh sách giá trị cho phép. Không kiểm thì `?status=abc`
 * được gửi thẳng xuống API rồi trả về lỗi 400, và người dùng nhận một màn hình
 * đỏ cho một đường dẫn họ chỉ gõ sai.
 */
export function useInitialFilter() {
  const params = useSearchParams();

  return useMemo(
    () => ({
      /** Giá trị hợp lệ thì trả về, ngoài danh sách hoặc thiếu thì trả `''` */
      oneOf<T extends string>(key: string, allowed: readonly T[]): T | '' {
        const raw = params.get(key);
        if (raw === null) return '';
        return (allowed as readonly string[]).includes(raw) ? (raw as T) : '';
      },

      /** Như trên nhưng có giá trị mặc định riêng thay cho `''` */
      oneOfOr<T extends string>(
        key: string,
        allowed: readonly T[],
        fallback: T,
      ): T {
        const raw = params.get(key);
        if (raw === null) return fallback;
        return (allowed as readonly string[]).includes(raw)
          ? (raw as T)
          : fallback;
      },
    }),
    [params],
  );
}
