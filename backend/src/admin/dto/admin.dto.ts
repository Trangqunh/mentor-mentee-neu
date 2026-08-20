import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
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
import {
  MentorStatus,
  MentorType,
  Role,
  SessionStatus,
  UserStatus,
} from '../../generated/prisma/enums';

export const ADMIN_PAGE_SIZE = 20;

/** BR-74 · Mọi hành động đổi trạng thái của Admin đều phải nêu lý do */
export const ADMIN_REASON_MIN = 10;
export const ADMIN_REASON_MAX = 1000;

/**
 * Lý do cho một hành động quản trị.
 *
 * Dùng chung cho khóa tài khoản, tạm ngưng mentor, thu hồi vai trò, ẩn đánh giá
 * và hủy buổi hẹn. BR-74 buộc lưu người thực hiện, thời điểm và lý do cho MỌI
 * hành động đổi trạng thái, nên không có ngoại lệ nào được bỏ trống lý do.
 */
export class AdminReasonDto {
  @ApiProperty({
    minLength: ADMIN_REASON_MIN,
    description: `Lý do, tối thiểu ${ADMIN_REASON_MIN} ký tự (BR-74)`,
    example: 'Tài khoản có dấu hiệu mạo danh giảng viên của trường.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Vui lòng nêu lý do' })
  @MinLength(ADMIN_REASON_MIN, {
    message:
      `Lý do cần ít nhất ${ADMIN_REASON_MIN} ký tự. Mọi thao tác quản trị đều ` +
      `được lưu vết nên lý do phải đủ rõ để người sau đọc lại còn hiểu.`,
  })
  @MaxLength(ADMIN_REASON_MAX, {
    message: `Lý do tối đa ${ADMIN_REASON_MAX} ký tự`,
  })
  reason!: string;
}

class PagedQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

// ---------------------------------------------------------------------------
// A-02 · Quản lý người dùng
// ---------------------------------------------------------------------------

export class ListUsersQueryDto extends PagedQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo tên hoặc email' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  q?: string;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role, { message: 'Vai trò không hợp lệ' })
  role?: Role;

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus, { message: 'Trạng thái tài khoản không hợp lệ' })
  status?: UserStatus;
}

export class AdminUserDto {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ nullable: true }) avatarUrl!: string | null;
  @ApiProperty({ enum: UserStatus }) status!: UserStatus;
  @ApiProperty({ enum: Role, isArray: true }) roles!: Role[];

  @ApiProperty({ description: 'Đã xác thực email chưa (BR-03)' })
  emailVerified!: boolean;

  @ApiProperty() joinedAt!: string;

  @ApiProperty({
    nullable: true,
    description: 'Vết khóa tài khoản (BR-70, BR-74)',
  })
  lockedAt!: string | null;
  @ApiProperty({ nullable: true }) lockedReason!: string | null;
  @ApiProperty({ nullable: true }) lockedByName!: string | null;

  @ApiProperty({ description: 'Số buổi tham gia với vai Mentee' })
  menteeSessionCount!: number;
  @ApiProperty({ description: 'Số buổi tham gia với vai Mentor' })
  mentorSessionCount!: number;

  @ApiProperty({
    enum: MentorStatus,
    nullable: true,
    description: 'Trạng thái hồ sơ Mentor. Null khi người dùng chưa khai hồ sơ',
  })
  mentorStatus!: MentorStatus | null;

  @ApiProperty({
    description:
      'BR-10 · Admin không tự khóa chính mình, nên nút bị vô hiệu hóa',
  })
  isSelf!: boolean;
}

export class AdminUserListDto {
  @ApiProperty({ type: AdminUserDto, isArray: true }) items!: AdminUserDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalPages!: number;
}

export class LockUserResultDto {
  @ApiProperty({ type: AdminUserDto }) user!: AdminUserDto;

  @ApiProperty({
    description:
      'Số buổi hẹn trong tương lai bị hủy tự động theo BR-70. Trả về để giao ' +
      'diện nói rõ hệ quả thay vì chỉ báo "đã khóa"',
  })
  cancelledSessions!: number;
}

// ---------------------------------------------------------------------------
// A-03 · Quản lý Mentor
// ---------------------------------------------------------------------------

export class ListMentorsQueryDto extends PagedQueryDto {
  @ApiPropertyOptional({ description: 'Tìm theo tên hoặc email' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || undefined : value,
  )
  q?: string;

  @ApiPropertyOptional({ enum: MentorType })
  @IsOptional()
  @IsEnum(MentorType, { message: 'Loại Mentor không hợp lệ' })
  mentorType?: MentorType;

  @ApiPropertyOptional({ enum: MentorStatus })
  @IsOptional()
  @IsEnum(MentorStatus, { message: 'Trạng thái hồ sơ không hợp lệ' })
  status?: MentorStatus;

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(5)
  minRating?: number;

  @ApiPropertyOptional({
    enum: ['sessions', 'rating', 'newest'],
    default: 'sessions',
  })
  @IsOptional()
  @IsEnum(['sessions', 'rating', 'newest'], {
    message: 'Cách sắp xếp không hợp lệ',
  })
  sort?: 'sessions' | 'rating' | 'newest';
}

export class AdminMentorDto {
  @ApiProperty() userId!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty() email!: string;
  @ApiProperty({ nullable: true }) avatarUrl!: string | null;
  @ApiProperty({ enum: MentorStatus }) status!: MentorStatus;
  @ApiProperty({ enum: MentorType, nullable: true })
  mentorType!: MentorType | null;
  @ApiProperty({ nullable: true }) headline!: string | null;

  @ApiProperty({
    nullable: true,
    description: 'Null khi chưa đủ 3 đánh giá (BR-23)',
  })
  ratingAvg!: number | null;
  @ApiProperty() ratingCount!: number;
  @ApiProperty() completedSessionCount!: number;

  @ApiProperty({ description: 'Số buổi đang chờ hoặc đã xác nhận' })
  activeSessionCount!: number;

  @ApiProperty({ nullable: true }) approvedAt!: string | null;

  @ApiProperty({ nullable: true, description: 'Vết đổi trạng thái (BR-74)' })
  statusChangedAt!: string | null;
  @ApiProperty({ nullable: true }) statusReason!: string | null;
  @ApiProperty({ nullable: true }) statusChangedByName!: string | null;

  @ApiProperty({ description: 'Tài khoản có đang bị khóa không' })
  accountLocked!: boolean;
}

export class AdminMentorListDto {
  @ApiProperty({ type: AdminMentorDto, isArray: true })
  items!: AdminMentorDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalPages!: number;
}

// ---------------------------------------------------------------------------
// A-05 · Quản lý đánh giá
// ---------------------------------------------------------------------------

export class ListReviewsQueryDto extends PagedQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: 5,
    description: 'Lọc theo số sao',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiPropertyOptional({
    description: 'true = chỉ đánh giá đã bị ẩn, false = chỉ đánh giá đang hiện',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean({ message: 'Giá trị lọc trạng thái không hợp lệ' })
  isHidden?: boolean;

  @ApiPropertyOptional({ description: 'Chỉ đánh giá của một Mentor' })
  @IsOptional()
  @IsUUID('4', { message: 'Mã Mentor không hợp lệ' })
  mentorId?: string;
}

export class AdminReviewDto {
  @ApiProperty() id!: string;
  @ApiProperty() rating!: number;
  @ApiProperty({ nullable: true }) comment!: string | null;
  @ApiProperty() createdAt!: string;

  @ApiProperty() mentorId!: string;
  @ApiProperty() mentorName!: string;
  @ApiProperty() menteeName!: string;
  @ApiProperty({ description: 'Chủ đề của buổi mentoring' }) topicText!: string;
  @ApiProperty() sessionId!: string;

  @ApiProperty({ description: 'Đang bị ẩn hay không (BR-61)' })
  isHidden!: boolean;
  @ApiProperty({ nullable: true }) hiddenAt!: string | null;
  @ApiProperty({ nullable: true }) hiddenReason!: string | null;
  @ApiProperty({ nullable: true }) hiddenByName!: string | null;
}

export class AdminReviewListDto {
  @ApiProperty({ type: AdminReviewDto, isArray: true })
  items!: AdminReviewDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalPages!: number;
  @ApiProperty({ description: 'Số đánh giá đang bị ẩn' }) hiddenCount!: number;
}

// ---------------------------------------------------------------------------
// A-06 · Theo dõi buổi mentoring
// ---------------------------------------------------------------------------

export class ListAdminSessionsQueryDto extends PagedQueryDto {
  @ApiPropertyOptional({ enum: SessionStatus })
  @IsOptional()
  @IsEnum(SessionStatus, { message: 'Trạng thái buổi hẹn không hợp lệ' })
  status?: SessionStatus;

  @ApiPropertyOptional({ description: 'Chỉ buổi của một Mentor' })
  @IsOptional()
  @IsUUID('4', { message: 'Mã Mentor không hợp lệ' })
  mentorId?: string;

  @ApiPropertyOptional({
    example: '2026-08-01',
    description: 'Từ ngày (giờ Việt Nam)',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Ngày bắt đầu không hợp lệ' })
  from?: string;

  @ApiPropertyOptional({ example: '2026-08-31', description: 'Đến ngày' })
  @IsOptional()
  @IsDateString({}, { message: 'Ngày kết thúc không hợp lệ' })
  to?: string;
}

export class AdminSessionDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: SessionStatus }) status!: SessionStatus;
  @ApiProperty() topicText!: string;
  @ApiProperty() startAt!: string;
  @ApiProperty() endAt!: string;
  @ApiProperty() durationMinutes!: number;
  @ApiProperty() mode!: string;

  @ApiProperty() mentorId!: string;
  @ApiProperty() mentorName!: string;
  @ApiProperty() menteeId!: string;
  @ApiProperty() menteeName!: string;

  @ApiProperty({ nullable: true }) cancelReason!: string | null;
  @ApiProperty({ nullable: true }) cancelledByRole!: string | null;
  @ApiProperty({ nullable: true }) rejectReason!: string | null;
  @ApiProperty({ nullable: true }) noShowReason!: string | null;

  @ApiProperty({ description: 'Buổi này Admin còn hủy được không (BR-72)' })
  canCancel!: boolean;

  @ApiProperty() createdAt!: string;
}

export class AdminSessionListDto {
  @ApiProperty({ type: AdminSessionDto, isArray: true })
  items!: AdminSessionDto[];
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalPages!: number;

  @ApiProperty({
    description: 'Số buổi theo từng trạng thái trên toàn hệ thống',
    example: { PENDING: 3, CONFIRMED: 12, COMPLETED: 43 },
  })
  countByStatus!: Record<string, number>;
}

// ---------------------------------------------------------------------------
// A-07 · Quản lý danh mục
// ---------------------------------------------------------------------------

/** Ba loại danh mục dùng chung một bộ endpoint */
export enum CatalogKind {
  FIELDS = 'fields',
  SKILLS = 'skills',
  MAJORS = 'majors',
}

export class UpsertCatalogItemDto {
  @ApiProperty({ example: 'Phân tích dữ liệu' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Vui lòng nhập tên' })
  @MinLength(2, { message: 'Tên cần ít nhất 2 ký tự' })
  @MaxLength(120, { message: 'Tên tối đa 120 ký tự' })
  name!: string;

  @ApiPropertyOptional({
    description: 'Thứ tự hiển thị, số nhỏ lên trước',
    default: 0,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @ApiPropertyOptional({
    description:
      'false = ngưng sử dụng. Hồ sơ đã chọn vẫn giữ nguyên, nhưng mục này không ' +
      'còn hiện cho lựa chọn mới và không hiện trong bộ lọc (BR-18, BR-19)',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class AdminCatalogItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() isActive!: boolean;
  @ApiProperty() sortOrder!: number;

  @ApiProperty({
    description:
      'Số hồ sơ đang dùng mục này. Dùng để cảnh báo trước khi ngưng sử dụng',
  })
  usageCount!: number;
}
