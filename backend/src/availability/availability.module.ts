import { Module } from '@nestjs/common';
import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';
import { SlotService } from './slot.service';

/**
 * SlotService được export vì hai chỗ khác cũng dùng: danh sách lịch trống công
 * khai ở MentorsModule và việc kiểm tra slot lúc đặt lịch ở M-09.
 */
@Module({
  controllers: [AvailabilityController],
  providers: [AvailabilityService, SlotService],
  exports: [SlotService],
})
export class AvailabilityModule {}
