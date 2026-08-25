import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  NOTIFICATION_PAGE_SIZE,
  type ListNotificationsQueryDto,
  type MarkAllReadResultDto,
  type MarkReadResultDto,
  type NotificationDto,
  type NotificationListDto,
} from './dto/notification.dto';

const SELECT = {
  id: true,
  type: true,
  title: true,
  body: true,
  linkUrl: true,
  readAt: true,
  createdAt: true,
} satisfies Prisma.NotificationSelect;

type Row = Prisma.NotificationGetPayload<{ select: typeof SELECT }>;

/**
 * Thông báo in-app (M-16, UC-32, BR-75).
 *
 * Service này CHỈ ĐỌC và đánh dấu đã đọc. Việc **sinh** thông báo nằm ở chính nơi
 * xảy ra sự việc — `booking.service` cho N-01, `sessions.service` cho N-02, N-03,
 * N-05, N-06, `applications.service` cho N-07, và các service quản trị cho N-05
 * khi Admin can thiệp. Đó là có chủ đích: thông báo phải được ghi trong **cùng
 * giao dịch** với thay đổi trạng thái sinh ra nó, nếu không sẽ có cảnh buổi hẹn đã
 * hủy mà bên kia không có thông báo nào. Gom việc ghi vào một service riêng thì
 * mỗi chỗ gọi lại phải truyền `tx` vào, mà chẳng bớt được dòng nào.
 *
 * Vì vậy bảy mốc của BR-75 đã hoạt động từ các lát cắt trước. M-16 chỉ dựng chỗ
 * để người dùng đọc chúng.
 */
@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(
    userId: string,
    query: ListNotificationsQueryDto,
  ): Promise<NotificationListDto> {
    const page = query.page ?? 1;
    const where: Prisma.NotificationWhereInput = { userId };
    if (query.unreadOnly) where.readAt = null;

    const [rows, total, unreadCount] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        select: SELECT,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * NOTIFICATION_PAGE_SIZE,
        take: NOTIFICATION_PAGE_SIZE,
      }),
      this.prisma.notification.count({ where }),
      // Đếm trên toàn hộp thư, KHÔNG theo bộ lọc: đây là con số cho chuông, nó
      // phải giống nhau ở mọi trang người dùng đang đứng
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);

    return {
      items: rows.map((row) => this.toDto(row)),
      total,
      page,
      pageSize: NOTIFICATION_PAGE_SIZE,
      totalPages: Math.max(1, Math.ceil(total / NOTIFICATION_PAGE_SIZE)),
      unreadCount,
    };
  }

  async unreadCount(userId: string): Promise<{ unreadCount: number }> {
    return {
      unreadCount: await this.prisma.notification.count({
        where: { userId, readAt: null },
      }),
    };
  }

  /**
   * BR-77 · Mở một thông báo thì đánh dấu đã đọc.
   *
   * Đọc lại một thông báo đã đọc KHÔNG bị coi là lỗi: người dùng bấm lại vào cùng
   * một dòng là việc bình thường, và mốc `read_at` được giữ nguyên lần đầu chứ
   * không bị dời — nhờ vậy `read_at` trả lời đúng câu "lúc nào biết tin này".
   *
   * Điều kiện `userId` nằm trong `where` chứ không kiểm tra sau khi đọc: nhờ vậy
   * không có đường nào đánh dấu hộ thông báo của người khác, và cũng không tiết
   * lộ việc một mã thông báo có tồn tại hay không.
   */
  async markRead(userId: string, id: string): Promise<MarkReadResultDto> {
    const existing = await this.prisma.notification.findFirst({
      where: { id, userId },
      select: SELECT,
    });

    if (!existing) {
      throw new NotFoundException('Không tìm thấy thông báo này.');
    }

    if (existing.readAt === null) {
      await this.prisma.notification.updateMany({
        where: { id, userId, readAt: null },
        data: { readAt: new Date() },
      });
    }

    const [row, { unreadCount }] = await Promise.all([
      this.prisma.notification.findUniqueOrThrow({
        where: { id },
        select: SELECT,
      }),
      this.unreadCount(userId),
    ]);

    return { notification: this.toDto(row), unreadCount };
  }

  /** BR-77 · Nút đánh dấu tất cả đã đọc */
  async markAllRead(userId: string): Promise<MarkAllReadResultDto> {
    const { count } = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });

    return { markedCount: count, unreadCount: 0 };
  }

  private toDto(row: Row): NotificationDto {
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      body: row.body,
      linkUrl: row.linkUrl,
      isRead: row.readAt !== null,
      readAt: row.readAt?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  }
}
