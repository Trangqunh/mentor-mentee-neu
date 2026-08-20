import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaService } from '../prisma/prisma.service';

/** BR-11 · Ảnh đại diện tối đa 2 MB */
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

/** BR-11 · Chỉ nhận ba định dạng này */
export const AVATAR_EXTENSIONS = ['jpg', 'png', 'webp'] as const;
type AvatarExtension = (typeof AVATAR_EXTENSIONS)[number];

/** Thư mục lưu ảnh trên đĩa (QĐ-16). Nằm ngoài mã nguồn, không commit vào git */
const AVATAR_DIR = join(process.cwd(), 'uploads', 'avatars');

/** Đường dẫn công khai lưu vào database. Tương đối để không phụ thuộc cổng */
const PUBLIC_PREFIX = '/uploads/avatars';

/**
 * Tệp người dùng tải lên.
 *
 * Khai kiểu tối thiểu ở đây thay vì thêm `@types/multer`: chỉ cần bốn thuộc
 * tính, mà thêm một gói phụ thuộc cho bốn dòng khai báo là không xứng (QĐ-15).
 */
export interface UploadedImage {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

/**
 * Nhận dạng ảnh bằng CHỮ KÝ NHỊ PHÂN ở đầu tệp, không tin `Content-Type` hay
 * phần mở rộng do client khai (BR-11).
 *
 * Vì sao quan trọng: cả hai thứ đó do client tự đặt nên đổi được tùy ý. Một tệp
 * thực thi đặt tên `anh.jpg` kèm `Content-Type: image/jpeg` sẽ qua được mọi phép
 * kiểm tra dựa trên khai báo. Kiểm chữ ký nhị phân thì phải đúng là ảnh mới lọt.
 */
function detectImageType(buffer: Buffer): AvatarExtension | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (pngSignature.every((byte, i) => buffer[i] === byte)) {
    return 'png';
  }

  // WEBP: "RIFF" ở byte 0 và "WEBP" ở byte 8
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }

  return null;
}

/**
 * Ảnh đại diện (BR-11, thuộc M-03 và M-04).
 *
 * Lưu trên đĩa của máy chạy backend theo QĐ-16, database chỉ giữ đường dẫn.
 * Đường dẫn lưu dạng tương đối (`/uploads/avatars/…`) chứ không phải địa chỉ
 * đầy đủ: đổi cổng hay đổi máy thì ảnh cũ vẫn hiện đúng, phía giao diện tự ghép
 * với gốc của API.
 *
 * Toàn bộ việc lưu ảnh gói trong một service. Muốn đổi sang Cloudinary hay S3
 * về sau thì chỉ sửa file này, không lan ra chỗ khác.
 */
@Injectable()
export class AvatarService {
  private readonly logger = new Logger(AvatarService.name);

  constructor(private readonly prisma: PrismaService) {}

  async replace(
    userId: string,
    file: UploadedImage | undefined,
  ): Promise<{ avatarUrl: string }> {
    if (!file || file.size === 0) {
      throw new BadRequestException('Bạn chưa chọn tệp ảnh nào.');
    }

    // Giới hạn dung lượng cũng đã đặt ở tầng multer, nhưng kiểm lại ở đây để
    // service vẫn đúng khi được gọi từ chỗ khác
    if (file.size > AVATAR_MAX_BYTES) {
      throw new BadRequestException(
        `Ảnh tối đa ${AVATAR_MAX_BYTES / 1024 / 1024} MB. Tệp bạn chọn nặng ` +
          `${(file.size / 1024 / 1024).toFixed(1)} MB.`,
      );
    }

    const extension = detectImageType(file.buffer);
    if (!extension) {
      throw new BadRequestException(
        'Tệp này không phải ảnh JPG, PNG hoặc WEBP. Bạn chọn tệp khác nhé.',
      );
    }

    // Tên tệp có phần ngẫu nhiên để trình duyệt không dùng lại ảnh cũ trong bộ
    // đệm sau khi người dùng đổi ảnh
    const fileName = `${userId}-${randomBytes(6).toString('hex')}.${extension}`;

    await mkdir(AVATAR_DIR, { recursive: true });
    await writeFile(join(AVATAR_DIR, fileName), file.buffer);

    const avatarUrl = `${PUBLIC_PREFIX}/${fileName}`;

    // Ghi tệp mới trước, cập nhật database sau, rồi mới xóa tệp cũ. Nếu bước
    // giữa lỗi thì người dùng vẫn còn ảnh cũ dùng được — thứ tự ngược lại có
    // thể làm mất cả hai.
    const previous = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });

    await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
    });

    await this.deleteStoredFile(previous?.avatarUrl);

    return { avatarUrl };
  }

  /** Xóa ảnh, quay về hiện chữ cái đầu của tên (BR-11) */
  async remove(userId: string): Promise<{ avatarUrl: null }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { avatarUrl: true },
    });

    if (user?.avatarUrl) {
      await this.prisma.user.update({
        where: { id: userId },
        data: { avatarUrl: null },
      });
      await this.deleteStoredFile(user.avatarUrl);
    }

    return { avatarUrl: null };
  }

  /**
   * Xóa tệp cũ khỏi đĩa để không tích rác sau nhiều lần đổi ảnh.
   *
   * Chỉ xóa tệp do chính hệ thống lưu. Dữ liệu mẫu có thể trỏ tới ảnh trên
   * Internet, mà đó không phải tệp của mình nên không được đụng tới.
   */
  private async deleteStoredFile(
    url: string | null | undefined,
  ): Promise<void> {
    if (!url?.startsWith(`${PUBLIC_PREFIX}/`)) return;

    const fileName = url.slice(PUBLIC_PREFIX.length + 1);

    // Chặn đường dẫn kiểu "../../.env": chỉ nhận tên tệp phẳng
    if (!/^[\w.-]+$/.test(fileName)) {
      this.logger.warn(`Bỏ qua tên tệp ảnh không hợp lệ: ${fileName}`);
      return;
    }

    try {
      await unlink(join(AVATAR_DIR, fileName));
    } catch {
      // Tệp đã bị xóa tay hoặc chưa từng tồn tại — không có gì phải xử lý
    }
  }
}
