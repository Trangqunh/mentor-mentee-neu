import { Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

/**
 * Thông báo in-app (M-16, UC-32, BR-75).
 *
 * Module này chỉ lo phần ĐỌC. Việc sinh thông báo nằm trong cùng giao dịch với
 * thay đổi trạng thái sinh ra nó, ở các module tương ứng — xem ghi chú đầu
 * `notifications.service.ts`.
 */
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
})
export class NotificationsModule {}
