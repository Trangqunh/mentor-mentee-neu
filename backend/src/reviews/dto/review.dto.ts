import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  COMMENT_MAX,
  MIN_REVIEWS_TO_PUBLISH_RATING,
  RATING_MAX,
  RATING_MIN,
} from '../review-rules';

export class SaveReviewDto {
  @ApiProperty({
    minimum: RATING_MIN,
    maximum: RATING_MAX,
    example: 5,
    description: `Số sao, số nguyên từ ${RATING_MIN} đến ${RATING_MAX} (BR-59)`,
  })
  @Type(() => Number)
  @IsInt({ message: 'Số sao phải là số nguyên' })
  @Min(RATING_MIN, { message: `Số sao thấp nhất là ${RATING_MIN}` })
  @Max(RATING_MAX, { message: `Số sao cao nhất là ${RATING_MAX}` })
  rating!: number;

  @ApiPropertyOptional({
    nullable: true,
    description: `Nhận xét, không bắt buộc, tối đa ${COMMENT_MAX} ký tự (BR-59)`,
  })
  @IsOptional()
  @IsString()
  @MaxLength(COMMENT_MAX, { message: `Nhận xét tối đa ${COMMENT_MAX} ký tự` })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  comment?: string | null;
}

/**
 * Đánh giá của chính người đang đăng nhập.
 *
 * Khác `PublicReviewDto` ở trang chi tiết Mentor: ở đây có thêm `editableUntil`
 * và `isHidden`, vì chủ đánh giá cần biết còn sửa được không và đánh giá của
 * mình có bị ẩn hay không (BR-60, BR-61).
 */
export class MyReviewDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 5 }) rating!: number;
  @ApiProperty({ nullable: true }) comment!: string | null;

  @ApiProperty({
    description: 'Mốc hết quyền sửa, 24 giờ kể từ khi gửi (BR-60)',
  })
  editableUntil!: string;

  @ApiProperty({ description: 'Còn trong thời gian sửa được không' })
  canEdit!: boolean;

  @ApiProperty({
    description:
      'Bị Quản trị viên ẩn hay chưa. Đánh giá bị ẩn không hiện công khai và ' +
      'không tính vào điểm trung bình, nhưng chủ đánh giá vẫn thấy (BR-61)',
  })
  isHidden!: boolean;

  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}

/** Điểm của Mentor sau khi tính lại, trả về để giao diện cập nhật ngay */
export class MentorRatingDto {
  @ApiProperty({
    nullable: true,
    example: 4.67,
    description: `Điểm đã công bố. Null khi chưa đủ ${MIN_REVIEWS_TO_PUBLISH_RATING} đánh giá (BR-23)`,
  })
  ratingAvg!: number | null;

  @ApiProperty({ description: 'Số đánh giá không bị ẩn' })
  ratingCount!: number;
}

export class ReviewResultDto {
  @ApiProperty({ type: MyReviewDto }) review!: MyReviewDto;

  @ApiProperty({
    type: MentorRatingDto,
    description:
      'Điểm của Mentor sau khi tính lại trong cùng giao dịch (BR-62)',
  })
  mentorRating!: MentorRatingDto;
}
