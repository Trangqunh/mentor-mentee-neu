import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Min } from 'class-validator';
import { ExperienceType, MentorType } from '../../generated/prisma/enums';

class CatalogItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

class PublicExperienceDto {
  @ApiProperty({ enum: ExperienceType }) type!: ExperienceType;
  @ApiProperty() organization!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ example: '2022-09-01' }) startDate!: string;
  @ApiProperty({ nullable: true }) endDate!: string | null;
  @ApiProperty({ nullable: true }) description!: string | null;
}

class PublicTopicDto {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ nullable: true }) description!: string | null;
  @ApiProperty({ type: CatalogItemDto, nullable: true })
  field!: CatalogItemDto | null;
}

export class PublicReviewDto {
  @ApiProperty() id!: string;
  @ApiProperty({ description: 'Số sao, 1 đến 5' }) rating!: number;
  @ApiProperty({ nullable: true }) comment!: string | null;
  @ApiProperty() createdAt!: string;
  @ApiProperty({ description: 'Tên người đánh giá' }) menteeName!: string;
  @ApiProperty({ nullable: true }) menteeAvatarUrl!: string | null;
  @ApiProperty({ description: 'Chủ đề của buổi mentoring' }) topicText!: string;
}

/** Số lượng đánh giá theo từng mức sao, để vẽ biểu đồ phân bố */
export class RatingBreakdownDto {
  @ApiProperty() star5!: number;
  @ApiProperty() star4!: number;
  @ApiProperty() star3!: number;
  @ApiProperty() star2!: number;
  @ApiProperty() star1!: number;
}

export class MentorDetailDto {
  @ApiProperty() id!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ nullable: true }) avatarUrl!: string | null;
  @ApiProperty({ enum: MentorType }) mentorType!: MentorType;
  @ApiProperty({ nullable: true }) headline!: string | null;
  @ApiProperty({ nullable: true }) bio!: string | null;
  @ApiProperty() yearsExperience!: number;
  @ApiProperty({ nullable: true }) currentPosition!: string | null;
  @ApiProperty({ nullable: true }) company!: string | null;
  @ApiProperty({ type: CatalogItemDto, nullable: true })
  major!: CatalogItemDto | null;
  @ApiProperty({ nullable: true }) cohortYear!: number | null;

  @ApiProperty({ type: CatalogItemDto, isArray: true })
  fields!: CatalogItemDto[];
  @ApiProperty({ type: CatalogItemDto, isArray: true })
  skills!: CatalogItemDto[];
  @ApiProperty({ type: PublicExperienceDto, isArray: true })
  experiences!: PublicExperienceDto[];
  @ApiProperty({ type: PublicTopicDto, isArray: true })
  topics!: PublicTopicDto[];

  @ApiProperty({
    nullable: true,
    description: 'null khi chưa đủ 3 đánh giá (BR-23)',
  })
  ratingAvg!: number | null;
  @ApiProperty() ratingCount!: number;
  @ApiProperty() completedSessionCount!: number;
  @ApiProperty({ type: RatingBreakdownDto })
  ratingBreakdown!: RatingBreakdownDto;

  // --- Điều kiện đặt lịch, để Mentee biết trước khi bấm đặt ---------------
  @ApiProperty({ description: 'Thời lượng mỗi buổi, phút (BR-25)' })
  sessionDurationMinutes!: number;
  @ApiProperty({ example: 'BOTH' }) acceptedMode!: string;
  @ApiProperty({ nullable: true, description: 'Địa điểm khi gặp trực tiếp' })
  defaultLocation!: string | null;
  @ApiProperty({
    description: 'Mentor bật tự động xác nhận thì không phải chờ duyệt (QĐ-02)',
  })
  autoConfirm!: boolean;
  @ApiProperty({ description: 'Mentor đã khai khung giờ rảnh chưa' })
  hasAvailability!: boolean;

  @ApiProperty({ description: 'Ngày tham gia hệ thống' }) joinedAt!: string;

  @ApiProperty({
    type: PublicReviewDto,
    isArray: true,
    description: '5 đánh giá mới nhất. Xem thêm ở /mentors/:id/reviews',
  })
  recentReviews!: PublicReviewDto[];
}

export class ListReviewsDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

export class ReviewListDto {
  @ApiProperty({ type: PublicReviewDto, isArray: true })
  items!: PublicReviewDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalPages!: number;
}
