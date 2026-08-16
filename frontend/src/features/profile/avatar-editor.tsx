'use client';

import { Camera, Loader2, Trash2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/features/auth/auth-context';
import { ApiError, api } from '@/lib/api';

/** BR-11 · Ảnh tối đa 2 MB, ba định dạng */
const MAX_BYTES = 2 * 1024 * 1024;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Đổi ảnh đại diện (BR-11).
 *
 * Ảnh KHÔNG bắt buộc. Không có ảnh thì hiện chữ cái đầu của tên, và đó là một
 * trạng thái hợp lệ chứ không phải hồ sơ thiếu — nên ở đây không có lời nhắc
 * kiểu "bạn chưa có ảnh" mang tính thúc ép.
 *
 * Tải lên ngay khi chọn tệp, không có bước xem trước rồi bấm Lưu. Đổi ảnh là
 * việc một bước, thêm một lần bấm nữa chỉ làm chậm mà không cho thêm quyền
 * quyết định gì — muốn đổi lại thì chọn tệp khác.
 *
 * Kiểm dung lượng và định dạng ngay trên máy trước khi gửi. Backend vẫn kiểm
 * lại bằng chữ ký nhị phân của tệp (đó mới là lớp bảo vệ thật), phần kiểm ở đây
 * chỉ để người dùng biết ngay thay vì chờ tải xong 5 MB mới bị từ chối.
 */
export function AvatarEditor({
  onChanged,
}: {
  /**
   * Gọi sau khi ảnh đổi thành công. Trang hồ sơ dùng để nạp lại dữ liệu của
   * mình, vì mức hoàn thiện hồ sơ có tính tới việc có ảnh hay không.
   */
  onChanged?: () => void;
}) {
  const { user, refreshUser } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);

  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);

    if (!ACCEPTED.includes(file.type)) {
      setError('Chỉ nhận ảnh JPG, PNG hoặc WEBP.');
      return;
    }
    if (file.size > MAX_BYTES) {
      setError(
        `Ảnh tối đa 2 MB. Tệp bạn chọn nặng ${(file.size / 1024 / 1024).toFixed(1)} MB.`,
      );
      return;
    }

    setBusy('upload');
    try {
      await api.uploadAvatar(file);
      // Cập nhật lại người dùng trong context để ảnh trên thanh điều hướng đổi
      // theo ngay, không phải tải lại trang
      await refreshUser();
      onChanged?.();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(null);
      // Xóa giá trị của ô chọn tệp để chọn lại đúng tệp đó vẫn kích hoạt sự kiện
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = async () => {
    setError(null);
    setBusy('remove');
    try {
      await api.removeAvatar();
      await refreshUser();
      onChanged?.();
    } catch (err) {
      setError((err as ApiError).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <div className="relative">
          <Avatar src={user.avatarUrl} name={user.fullName} size="xl" />
          {busy === 'upload' && (
            <span className="absolute inset-0 grid place-items-center rounded-full bg-gray-900/50">
              <Loader2 className="size-6 animate-spin text-white" aria-hidden />
            </span>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={busy !== null}
              onClick={() => inputRef.current?.click()}
            >
              <Camera className="size-4" aria-hidden />
              {user.avatarUrl ? 'Đổi ảnh' : 'Tải ảnh lên'}
            </Button>

            {user.avatarUrl && (
              <Button
                variant="ghost"
                size="sm"
                disabled={busy !== null}
                onClick={() => void remove()}
                className="text-red-600 hover:bg-red-50"
              >
                {busy === 'remove' ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Trash2 className="size-4" aria-hidden />
                )}
                Xóa ảnh
              </Button>
            )}
          </div>

          <p className="text-xs leading-relaxed text-gray-500">
            JPG, PNG hoặc WEBP, tối đa 2 MB. Không có ảnh thì hệ thống hiện chữ
            cái đầu của tên bạn.
          </p>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED.join(',')}
        className="hidden"
        aria-label="Chọn ảnh đại diện"
        onChange={(e) => void pick(e.target.files?.[0])}
      />

      {error && <Alert tone="error">{error}</Alert>}
    </div>
  );
}
