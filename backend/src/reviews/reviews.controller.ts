import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  RequireVerifiedEmail,
} from '../common/decorators/auth.decorators';
import { ReviewResultDto, SaveReviewDto } from './dto/review.dto';
import { REVIEW_EDIT_HOURS } from './review-rules';
import { ReviewsService } from './reviews.service';

/**
 * Đánh giá Mentor (M-13, UC-24).
 *
 * Hai đường dẫn khác gốc nhau vì hai thứ khác nhau: gửi đánh giá là hành động
 * trên một BUỔI HẸN, còn sửa là hành động trên một ĐÁNH GIÁ đã tồn tại.
 */
@ApiTags('Đánh giá Mentor')
@ApiBearerAuth()
@RequireVerifiedEmail()
@Controller()
export class ReviewsController {
  constructor(private readonly service: ReviewsService) {}

  @Post('me/sessions/:id/review')
  @ApiOperation({
    summary: 'Mentee gửi đánh giá cho buổi đã hoàn thành (UC-24)',
    description:
      'Chỉ Mentee của buổi và chỉ khi buổi ở trạng thái COMPLETED (BR-57). Mỗi ' +
      'buổi tối đa một đánh giá (BR-58). Buổi được ghi nhận vắng mặt thì không ' +
      'đánh giá được (BR-54). Điểm trung bình của Mentor được tính lại ngay trong ' +
      'cùng giao dịch (BR-62).',
  })
  @ApiCreatedResponse({ type: ReviewResultDto })
  @ApiBadRequestResponse({
    description: 'Buổi chưa hoàn thành, hoặc số sao ngoài khoảng 1–5',
  })
  @ApiNotFoundResponse({ description: 'Không phải Mentee của buổi này' })
  @ApiConflictResponse({ description: 'Buổi này đã được đánh giá' })
  create(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) sessionId: string,
    @Body() dto: SaveReviewDto,
  ): Promise<ReviewResultDto> {
    return this.service.create(userId, sessionId, dto);
  }

  @Patch('me/reviews/:id')
  @ApiOperation({
    summary: 'Sửa đánh giá của mình (UC-24 bước 8)',
    description:
      `Chỉ sửa được trong ${REVIEW_EDIT_HOURS} giờ kể từ khi GỬI, và mốc này ` +
      'không được gia hạn khi sửa (BR-60). Điểm của Mentor được tính lại.',
  })
  @ApiOkResponse({ type: ReviewResultDto })
  @ApiBadRequestResponse({ description: 'Số sao ngoài khoảng 1–5' })
  @ApiForbiddenResponse({ description: 'Không phải đánh giá của bạn' })
  @ApiConflictResponse({
    description: `Đã quá ${REVIEW_EDIT_HOURS} giờ nên đánh giá bị khóa`,
  })
  update(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) reviewId: string,
    @Body() dto: SaveReviewDto,
  ): Promise<ReviewResultDto> {
    return this.service.update(userId, reviewId, dto);
  }
}
