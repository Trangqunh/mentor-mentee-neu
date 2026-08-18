import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { SessionsModule } from '../sessions/sessions.module';
import { ScheduledJobsService } from './scheduled-jobs.service';

/**
 * Các công việc chạy theo lịch (mục 9 của tài liệu nghiệp vụ).
 *
 * Gom vào một module riêng để nhìn một chỗ là biết hệ thống có những việc gì
 * chạy nền. Nếu rải các decorator `@Cron` vào từng service nghiệp vụ thì muốn
 * biết có bao nhiêu công việc phải đi tìm khắp mã nguồn.
 */
@Module({
  imports: [ScheduleModule.forRoot(), SessionsModule],
  providers: [ScheduledJobsService],
})
export class JobsModule {}
