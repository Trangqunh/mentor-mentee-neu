import { Module } from '@nestjs/common';
import {
  AdminApplicationsController,
  MyApplicationController,
} from './applications.controller';
import { ApplicationsService } from './applications.service';

/** Đăng ký làm Mentor và Admin duyệt (M-14, UC-26 + UC-27) */
@Module({
  controllers: [MyApplicationController, AdminApplicationsController],
  providers: [ApplicationsService],
  // Xuất ra để màn hình quản trị A-04 ở M-15 dùng lại
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
