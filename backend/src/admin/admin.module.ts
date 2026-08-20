import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ReviewsModule } from '../reviews/reviews.module';
import { AdminCatalogService } from './admin-catalog.service';
import { AdminMentorsService } from './admin-mentors.service';
import { AdminReviewsService } from './admin-reviews.service';
import { AdminSessionsService } from './admin-sessions.service';
import { AdminUsersService } from './admin-users.service';
import {
  AdminCatalogController,
  AdminMentorsController,
  AdminReviewsController,
  AdminSessionsController,
  AdminUsersController,
} from './admin.controller';

/**
 * Năm màn hình quản trị của M-15: A-02, A-03, A-05, A-06, A-07.
 *
 * Màn hình A-04 (duyệt đơn đăng ký Mentor) nằm ở `ApplicationsModule` cùng với
 * luồng gửi đơn — quy tắc xét đơn và quy tắc gửi đơn dùng chung một bộ hàm nên
 * tách ra hai module sẽ phải xuất qua lại.
 *
 * Hai module được nạp vào đây đều vì dùng lại logic đã có thay vì viết bản thứ
 * hai: `AuthModule` cho việc thu hồi phiên đăng nhập (BR-70) và gửi link đặt lại
 * mật khẩu, `ReviewsModule` cho hàm tính lại điểm Mentor (BR-62).
 */
@Module({
  imports: [AuthModule, ReviewsModule],
  controllers: [
    AdminUsersController,
    AdminMentorsController,
    AdminReviewsController,
    AdminSessionsController,
    AdminCatalogController,
  ],
  providers: [
    AdminUsersService,
    AdminMentorsService,
    AdminReviewsService,
    AdminSessionsService,
    AdminCatalogService,
  ],
})
export class AdminModule {}
