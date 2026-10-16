import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ApplicationStatus } from '../../generated/prisma/enums';
import {
  MOTIVATION_MAX,
  MOTIVATION_MIN,
  REAPPLY_AFTER_HOURS,
} from '../application-rules';

/** BR-80 · Mọi danh sách trong hệ thống phân trang 20 bản ghi mỗi trang */
export const APPLICATIONS_PAGE_SIZE = 20;

// ---------------------------------------------------------------------------
// Dữ liệu gửi lên
// ---------------------------------------------------------------------------

export class SubmitApplicationDto {
  @ApiProperty({
    description: `Lý do muốn trở thành Mentor, ${MOTIVATION_MIN}–${MOTIVATION_MAX} ký tự`,
    example:
      'Mình từng loay hoay rất lâu khi mới tìm thực tập, và muốn giúp các bạn khóa sau đi nhanh hơn.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Vui lòng nêu lý do bạn muốn trở thành Mentor' })
  @MinLength(MOTIVATION_MIN, {
    message:
      `Lý do cần ít nhất ${MOTIVATION_MIN} ký tự. Đây là phần Quản trị viên đọc ` +
      `để hiểu bạn, nên viết cụ thể một chút giúp mình nhé.`,
  })
  @MaxLength(MOTIVATION_MAX, {
    message: `Lý do tối đa ${MOTIVATION_MAX} ký tự`,
  })
  motivation!: string;
}

export class RejectApplicationDto {
  @ApiProperty({
    description:
      `Lý do từ chối, bắt buộc (BR-67). Được gửi cho người nộp đơn kèm mốc ` +
      `được nộp lại sau ${REAPPLY_AFTER_HOURS} giờ`,
    example:
      'Phần giới thiệu còn chung chung, bạn bổ sung thêm kinh nghiệm cụ thể rồi nộp lại nhé.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Vui lòng nêu lý do từ chối' })
  @MinLength(10, {
    message:
      'Lý do cần ít nhất 10 ký tự. Người nộp đơn cần biết phải sửa gì để nộp lại.',
  })
  @MaxLength(MOTIVATION_MAX, {
    message: `Lý do tối đa ${MOTIVATION_MAX} ký tự`,
  })
  reason!: string;
}

export class ListApplicationsQueryDto {
  @ApiPropertyOptional({
    enum: ApplicationStatus,
    description: 'Bỏ trống thì lấy đơn đang chờ xét',
  })
  @IsOptional()
  @IsEnum(ApplicationStatus, { message: 'Trạng thái đơn không hợp lệ' })
  status?: ApplicationStatus;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

// ---------------------------------------------------------------------------
// Kiểu trả về
// ---------------------------------------------------------------------------

export class EligibilityDto {
  @ApiProperty() hasMentorType!: boolean;
  @ApiProperty() hasHeadline!: boolean;
  @ApiProperty({ description: 'Giới thiệu bản thân từ 100 ký tự' })
  hasBio!: boolean;
  @ApiProperty() hasExperience!: boolean;
  @ApiProperty() hasField!: boolean;
  @ApiProperty() hasSkill!: boolean;
  @ApiProperty({ description: 'Có ít nhất 1 chủ đề đang bật' })
  hasTopic!: boolean;
  @ApiProperty({ description: 'Đủ toàn bộ 7 điều kiện của BR-14' })
  isComplete!: boolean;
}

export class ApplicationDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ApplicationStatus }) status!: ApplicationStatus;
  @ApiProperty() motivation!: string;
  @ApiProperty() submittedAt!: string;

  @ApiProperty({ nullable: true }) reviewedAt!: string | null;
  @ApiProperty({ nullable: true }) reviewedByName!: string | null;
  @ApiProperty({ nullable: true }) rejectReason!: string | null;

  @ApiProperty({
    nullable: true,
    description: `Mốc được nộp đơn lại, ${REAPPLY_AFTER_HOURS} giờ sau khi bị từ chối (BR-67)`,
  })
  canReapplyAt!: string | null;
}

/** Trạng thái đăng ký làm Mentor của chính người đang đăng nhập */
export class MyApplicationStateDto {
  @ApiProperty({
    description:
      'true khi người dùng đã là Mentor. Khi đó chức năng đăng ký bị ẩn hoàn ' +
      'toàn ở giao diện (BR-69)',
  })
  isMentor!: boolean;

  @ApiProperty({ type: EligibilityDto, description: 'Checklist BR-14' })
  eligibility!: EligibilityDto;

  @ApiProperty({ description: 'Gửi đơn được ngay lúc này không' })
  canApply!: boolean;

  @ApiProperty({
    nullable: true,
    description: 'Vì sao chưa gửi được. Null khi gửi được',
  })
  blockedReason!: string | null;

  @ApiProperty({
    type: ApplicationDto,
    nullable: true,
    description: 'Đơn gần nhất, dù đang chờ, đã duyệt hay bị từ chối',
  })
  latest!: ApplicationDto | null;
}

/** Đơn kèm bản chụp hồ sơ, dành cho Admin xét (BR-66) */
export class ApplicationForReviewDto extends ApplicationDto {
  @ApiProperty() userId!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty() email!: string;
  @ApiProperty({ nullable: true }) avatarUrl!: string | null;

  @ApiProperty({ description: 'Ngày người dùng tham gia hệ thống' })
  joinedAt!: string;

  @ApiProperty({
    description: 'Số buổi đã tham gia với vai trò Mentee (UC-27 bước 8)',
  })
  menteeSessionCount!: number;

  @ApiProperty({
    description:
      'Bản chụp hồ sơ tại thời điểm gửi đơn. Admin xét dựa trên bản này, kể cả ' +
      'khi người dùng đã sửa hồ sơ sau đó (BR-66)',
  })
  profileSnapshot!: unknown;

  @ApiProperty({
    description:
      'true khi hồ sơ hiện tại đã khác bản chụp — giao diện hiện chú thích ' +
      '"Hồ sơ đã được cập nhật sau khi gửi đơn" (ngoại lệ E5 của UC-26)',
  })
  profileChangedSinceSubmit!: boolean;
}

export class ApplicationListDto {
  @ApiProperty({ type: ApplicationForReviewDto, isArray: true })
  items!: ApplicationForReviewDto[];

  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalPages!: number;

  @ApiProperty({
    description: 'Số đơn đang chờ xét, để hiện số trên menu quản trị',
  })
  pendingCount!: number;
}
