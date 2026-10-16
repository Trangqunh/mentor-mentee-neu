import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { ExperienceType, MentorType } from '../../generated/prisma/enums';
import { MIN_REVIEWS_TO_PUBLISH_RATING } from '../../reviews/review-rules';

/** Cắt khoảng trắng, chuỗi rỗng thành null */
const trimToNull = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  });

// ---------------------------------------------------------------------------
// Hồ sơ Mentor — thông tin chung
// ---------------------------------------------------------------------------

export class UpdateMentorProfileDto {
  @ApiPropertyOptional({
    enum: MentorType,
    description: '5 nhóm mentor của hệ thống (QĐ-07)',
  })
  @IsOptional()
  @IsEnum(MentorType, { message: 'Loại mentor không hợp lệ' })
  mentorType?: MentorType;

  @ApiPropertyOptional({
    example: 'Business Analyst tại VPBank',
    description: 'Dòng Mentee thấy đầu tiên ở kết quả tìm kiếm',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(160, { message: 'Tiêu đề nghề nghiệp tối đa 160 ký tự' })
  @trimToNull()
  headline?: string | null;

  @ApiPropertyOptional({
    description: 'Giới thiệu bản thân, tối đa 2000 ký tự (BR-12)',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000, { message: 'Giới thiệu bản thân tối đa 2000 ký tự' })
  @trimToNull()
  bio?: string | null;

  @ApiPropertyOptional({ example: 3, description: 'Số năm kinh nghiệm' })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Số năm kinh nghiệm phải là số' })
  @Min(0, { message: 'Số năm kinh nghiệm không được âm' })
  @Max(60, { message: 'Số năm kinh nghiệm không hợp lệ' })
  yearsExperience?: number;

  @ApiPropertyOptional({ example: 'Business Analyst', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @trimToNull()
  currentPosition?: string | null;

  @ApiPropertyOptional({ example: 'VPBank', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  @trimToNull()
  company?: string | null;

  @ApiPropertyOptional({ description: 'Mã chuyên ngành', nullable: true })
  @IsOptional()
  @IsUUID('4', { message: 'Chuyên ngành không hợp lệ' })
  majorId?: string | null;

  @ApiPropertyOptional({ example: 62, description: 'Khóa', nullable: true })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Khóa phải là số' })
  @Min(30, { message: 'Khóa không hợp lệ' })
  @Max(99, { message: 'Khóa không hợp lệ' })
  cohortYear?: number | null;

  @ApiPropertyOptional({
    isArray: true,
    type: String,
    description: 'Mã các lĩnh vực mentoring',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(8, { message: 'Chọn tối đa 8 lĩnh vực mentoring' })
  @IsUUID('4', { each: true, message: 'Lĩnh vực không hợp lệ' })
  fieldIds?: string[];

  @ApiPropertyOptional({
    isArray: true,
    type: String,
    description: 'Mã các kỹ năng',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(15, { message: 'Chọn tối đa 15 kỹ năng' })
  @IsUUID('4', { each: true, message: 'Kỹ năng không hợp lệ' })
  skillIds?: string[];
}

// ---------------------------------------------------------------------------
// Kinh nghiệm
// ---------------------------------------------------------------------------

export class UpsertExperienceDto {
  @ApiProperty({ enum: ExperienceType })
  @IsEnum(ExperienceType, { message: 'Loại kinh nghiệm không hợp lệ' })
  type!: ExperienceType;

  @ApiProperty({
    example: 'VPBank',
    description: 'Tên tổ chức, công ty hoặc trường',
  })
  @IsString()
  @MinLength(1, { message: 'Vui lòng nhập tên tổ chức' })
  @MaxLength(160)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  organization!: string;

  @ApiProperty({
    example: 'Business Analyst',
    description: 'Chức danh hoặc ngành học',
  })
  @IsString()
  @MinLength(1, { message: 'Vui lòng nhập chức danh' })
  @MaxLength(160)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  title!: string;

  @ApiProperty({ example: '2022-09-01', description: 'Ngày bắt đầu' })
  @IsDateString({}, { message: 'Ngày bắt đầu không hợp lệ' })
  startDate!: string;

  @ApiPropertyOptional({
    example: '2024-06-30',
    description: 'Để trống nghĩa là đang làm hoặc đang học (BR-15)',
    nullable: true,
  })
  @IsOptional()
  @IsDateString({}, { message: 'Ngày kết thúc không hợp lệ' })
  endDate?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Mô tả tối đa 1000 ký tự' })
  @trimToNull()
  description?: string | null;
}

// ---------------------------------------------------------------------------
// Chủ đề có thể hỗ trợ
// ---------------------------------------------------------------------------

export class UpsertTopicDto {
  @ApiProperty({
    example: 'Định hướng nghề nghiệp Business Analyst',
    description: 'Tên chủ đề Mentee sẽ thấy khi đặt lịch',
  })
  @IsString()
  @MinLength(1, { message: 'Vui lòng nhập tên chủ đề' })
  @MaxLength(200, { message: 'Tên chủ đề tối đa 200 ký tự' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  title!: string;

  @ApiPropertyOptional({
    description: 'Mã lĩnh vực của chủ đề này',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('4', { message: 'Lĩnh vực không hợp lệ' })
  fieldId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Mô tả tối đa 1000 ký tự' })
  @trimToNull()
  description?: string | null;

  @ApiPropertyOptional({ description: 'Tạm ẩn chủ đề mà không xóa' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// ---------------------------------------------------------------------------
// Kiểu trả về
// ---------------------------------------------------------------------------

class CatalogItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class ExperienceDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: ExperienceType }) type!: ExperienceType;
  @ApiProperty() organization!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ example: '2022-09-01' }) startDate!: string;
  @ApiProperty({ nullable: true }) endDate!: string | null;
  @ApiProperty({ nullable: true }) description!: string | null;
}

export class TopicDto {
  @ApiProperty() id!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: CatalogItemDto, nullable: true })
  field!: CatalogItemDto | null;
  @ApiProperty({ nullable: true }) description!: string | null;
  @ApiProperty() isActive!: boolean;
}

/** Checklist điều kiện gửi đơn làm Mentor (BR-14) */
export class MentorEligibilityDto {
  @ApiProperty() hasMentorType!: boolean;
  @ApiProperty() hasHeadline!: boolean;
  @ApiProperty({ description: 'Giới thiệu từ 100 ký tự trở lên' })
  hasBio!: boolean;
  @ApiProperty() hasExperience!: boolean;
  @ApiProperty() hasField!: boolean;
  @ApiProperty() hasSkill!: boolean;
  @ApiProperty() hasTopic!: boolean;
  @ApiProperty({ description: 'Đủ toàn bộ điều kiện của BR-14' })
  isComplete!: boolean;
}

export class MentorProfileDto {
  @ApiProperty({
    description:
      'false nghĩa là người dùng chưa bắt đầu khai hồ sơ Mentor. Bản ghi sẽ ' +
      'được tạo ở trạng thái DRAFT khi lưu lần đầu.',
  })
  exists!: boolean;

  @ApiProperty({
    example: 'DRAFT',
    description: 'DRAFT | PENDING | ACTIVE | SUSPENDED | REVOKED (mục 5.3)',
  })
  status!: string;

  @ApiProperty({
    nullable: true,
    description:
      'Lý do Quản trị viên tạm ngưng hoặc thu hồi vai trò Mentor (BR-71, ' +
      'BR-74). Chỉ có giá trị khi `status` là SUSPENDED hoặc REVOKED; các ' +
      'trạng thái khác luôn null. Không kèm tên Quản trị viên đã thao tác.',
  })
  statusReason!: string | null;

  @ApiProperty({
    nullable: true,
    description:
      'Thời điểm trạng thái bị đổi. Đi cùng `statusReason` nên cũng chỉ có ' +
      'giá trị ở SUSPENDED và REVOKED.',
  })
  statusChangedAt!: string | null;

  @ApiProperty() fullName!: string;
  @ApiProperty({ nullable: true }) avatarUrl!: string | null;

  @ApiProperty({ enum: MentorType, nullable: true })
  mentorType!: MentorType | null;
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
  @ApiProperty({ type: ExperienceDto, isArray: true })
  experiences!: ExperienceDto[];
  @ApiProperty({ type: TopicDto, isArray: true }) topics!: TopicDto[];

  @ApiProperty({
    nullable: true,
    description: `Điểm trung bình, null khi chưa đủ ${MIN_REVIEWS_TO_PUBLISH_RATING} đánh giá (BR-23)`,
  })
  ratingAvg!: number | null;
  @ApiProperty() ratingCount!: number;
  @ApiProperty() completedSessionCount!: number;

  @ApiProperty({ type: MentorEligibilityDto })
  eligibility!: MentorEligibilityDto;
}

/** Số chủ đề tối đa mỗi mentor (BR-16) */
export const MAX_TOPICS = 10;
/** Số ký tự giới thiệu tối thiểu để đủ điều kiện gửi đơn (BR-14) */
export const MIN_BIO_LENGTH = 100;
