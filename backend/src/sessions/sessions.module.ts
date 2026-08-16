import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module';
import { BookingController } from './booking.controller';
import { BookingService } from './booking.service';

/**
 * Buổi mentoring. Hiện có phần đặt lịch (M-09); các phần mentor phản hồi
 * (M-10), trang lịch hẹn của tôi (M-11) và vòng đời buổi hẹn (M-12) sẽ thêm
 * vào đây.
 */
@Module({
  // Lấy SlotService để kiểm tra lại mốc giờ client gửi lên
  imports: [AvailabilityModule],
  controllers: [BookingController],
  providers: [BookingService],
})
export class SessionsModule {}
