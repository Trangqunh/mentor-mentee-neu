import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module';
import { BookingController } from './booking.controller';
import { BookingService } from './booking.service';
import { SessionsController } from './sessions.controller';
import { SessionsService } from './sessions.service';

/**
 * Buổi mentoring: đặt lịch (M-09), Mentor phản hồi yêu cầu (M-10) và trang lịch
 * hẹn của tôi (M-11). Phần hủy buổi và đánh dấu hoàn thành (M-12) sẽ thêm vào
 * SessionsService, còn công việc định kỳ J-02 sẽ gọi `expireOverdue` của nó.
 */
@Module({
  // Lấy SlotService để kiểm tra lại mốc giờ client gửi lên
  imports: [AvailabilityModule],
  controllers: [BookingController, SessionsController],
  providers: [BookingService, SessionsService],
  // Xuất ra để công việc định kỳ ở M-12 gọi được expireOverdue
  exports: [SessionsService],
})
export class SessionsModule {}
