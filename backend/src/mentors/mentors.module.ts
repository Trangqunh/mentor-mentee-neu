import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module';
import { MentorsController } from './mentors.controller';
import { MentorsService } from './mentors.service';

@Module({
  // Lấy SlotService để trả lịch trống công khai của mentor
  imports: [AvailabilityModule],
  controllers: [MentorsController],
  providers: [MentorsService],
})
export class MentorsModule {}
