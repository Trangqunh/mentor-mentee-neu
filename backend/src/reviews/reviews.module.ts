import { Module } from '@nestjs/common';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

/**
 * Đánh giá Mentor (M-13).
 *
 * Xuất `ReviewsService` ra ngoài để khu vực quản trị (M-15) gọi lại đúng hàm
 * tính điểm khi Admin ẩn hoặc hiện lại một đánh giá (BR-61, BR-62).
 */
@Module({
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
