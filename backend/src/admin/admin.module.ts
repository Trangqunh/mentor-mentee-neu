import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ReviewsModule } from '../reviews/reviews.module';
import { AdminCatalogService } from './admin-catalog.service';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminMentorsService } from './admin-mentors.service';
import { AdminReviewsService } from './admin-reviews.service';
import { AdminSessionsService } from './admin-sessions.service';
import { AdminUsersService } from './admin-users.service';
import {
  AdminCatalogController,
  AdminDashboardController,
  AdminMentorsController,
  AdminReviewsController,
  AdminSessionsController,
  AdminUsersController,
} from './admin.controller';

/**
 * Sáu màn hình quản trị của M-15: A-01, A-02, A-03, A-05, A-06, A-07.
 *
 * Màn hình A-04 (duyệt đơn đăng ký Mentor) nằm ở `ApplicationsModule` cùng với
 * luồng gửi đơn — quy tắc xét đơn và quy tắc gửi đơn dùng chung một bộ hàm nên
 * tách ra hai module sẽ phải xuất qua lại.
 *
 * A-01 vẫn ĐẾM số đơn đang chờ dù màn hình xử lý đơn ở module khác. Chỗ này
 * không cần nạp `ApplicationsModule`: đó chỉ là một lượt `count` trên bảng
 * `mentor_applications`, không dùng tới quy tắc xét đơn nào.
 *
 * Hai module được nạp vào đây đều vì dùng lại logic đã có thay vì viết bản thứ
 * hai: `AuthModule` cho việc thu hồi phiên đăng nhập (BR-70) và gửi link đặt lại
 * mật khẩu, `ReviewsModule` cho hàm tính lại điểm Mentor (BR-62).
 */
@Module({
  imports: [AuthModule, ReviewsModule],
  controllers: [
    AdminDashboardController,
    AdminUsersController,
    AdminMentorsController,
    AdminReviewsController,
    AdminSessionsController,
    AdminCatalogController,
  ],
  providers: [
    AdminDashboardService,
    AdminUsersService,
    AdminMentorsService,
    AdminReviewsService,
    AdminSessionsService,
    AdminCatalogService,
  ],
})
export class AdminModule {}
