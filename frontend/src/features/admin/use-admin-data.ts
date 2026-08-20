'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ApiError } from '@/lib/api';

export interface AdminData<T> {
  /** Dữ liệu của lượt tải gần nhất đã xong. Giữ lại khi đang tải lượt mới. */
  data: T | null;
  loading: boolean;
  error: string | null;
  /** Tải lại cùng bộ lọc, dùng sau mỗi hành động đổi trạng thái */
  reload: () => void;
}

/**
 * Tải dữ liệu cho một màn hình quản trị, kèm bộ lọc và nút tải lại.
 *
 * Cả năm màn hình của M-15 đều cùng một hình dạng: đọc danh sách theo bộ lọc,
 * làm một hành động, rồi tải lại. Viết năm lần thì năm chỗ phải xử lý lại việc
 * bỏ kết quả của lượt tải cũ khi người dùng đổi bộ lọc nhanh.
 *
 * KHÔNG gọi `setState` ngay trong thân effect (quy ước của dự án, và cũng là
 * điều `react-hooks/set-state-in-effect` chặn): trạng thái được lưu kèm khóa của
 * lượt tải, còn `loading` được **suy ra** bằng cách so khóa. Nhờ vậy không có
 * lượt render nào phải chạy chỉ để bật cờ đang tải.
 *
 * `load` phải được gói trong `useCallback` theo bộ lọc của màn hình: chính
 * identity của nó là dấu hiệu bộ lọc đã đổi, nên không cần tự tuần tự hóa bộ lọc
 * thành chuỗi khóa — mỗi màn hình có bộ lọc khác nhau.
 */
export function useAdminData<T>(
  load: () => Promise<T>,
  enabled = true,
): AdminData<T> {
  const [nonce, setNonce] = useState(0);
  const [loaded, setLoaded] = useState<{ key: object; data: T } | null>(null);
  const [failed, setFailed] = useState<{ key: object; message: string } | null>(
    null,
  );

  // Khóa của một lượt tải: đối tượng mới mỗi khi bộ lọc đổi hoặc khi bấm tải lại
  const key = useMemo(() => ({ load, nonce }), [load, nonce]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    void (async () => {
      try {
        const data = await key.load();
        if (!cancelled) setLoaded({ key, data });
      } catch (err) {
        if (!cancelled) setFailed({ key, message: (err as ApiError).message });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [key, enabled]);

  const error = failed?.key === key ? failed.message : null;

  return {
    data: loaded?.data ?? null,
    loading: enabled && loaded?.key !== key && error === null,
    error,
    reload: useCallback(() => setNonce((n) => n + 1), []),
  };
}
