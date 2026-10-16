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
    description:
      'BR-51 · Số lượt người này hủy MUỘN (trong vòng 24 giờ trước giờ hẹn) ' +
      'trong 30 ngày gần nhất. Hủy sớm không tính vào đây vì đó là việc bình ' +
      'thường. Đạt ngưỡng cảnh báo thì giao diện nêu rõ, nhưng hệ thống KHÔNG ' +
      'tự động xử phạt — quyết định vẫn thuộc Quản trị viên',
  })
  lateCancelCount30d!: number;

  @ApiProperty({
    description:
      'BR-51 · Đã đạt ngưỡng cảnh báo chưa. Tính ở backend để mọi nơi dùng ' +
      'cùng một ngưỡng',
  })
  hasLateCancelWarning!: boolean;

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

// ---------------------------------------------------------------------------
// A-01 · Bảng điều khiển
// ---------------------------------------------------------------------------

/**
 * Một việc đang chờ Quản trị viên xử lý.
 *
 * Năm mục ở {@link AdminDashboardDto.todo} dùng chung hình dạng này vì màn hình
 * hiện cả năm theo cùng một cách: con số, nhãn, và đường dẫn tới màn hình đã lọc
 * sẵn. Trả cả `href` từ server thay vì để giao diện tự ghép, nhờ vậy khi đổi bộ
 * lọc của A-02 hay A-05 thì chỉ có một chỗ phải sửa.
 */
export class AdminTodoItemDto {
  @ApiProperty({ example: 'pendingApplications' }) key!: string;
  @ApiProperty({ example: 'Đơn đăng ký Mentor chờ xét' }) label!: string;
  @ApiProperty() count!: number;

  @ApiProperty({
    example: '/admin/applications?status=PENDING',
    description: 'Màn hình xử lý việc này, kèm bộ lọc đã đặt sẵn',
  })
  href!: string;

  @ApiProperty({
    nullable: true,
    description:
      'Thời điểm của mục chờ lâu nhất trong nhóm, để biết việc đã tồn bao lâu. ' +
      'null khi nhóm không còn việc nào hoặc khi mốc đó không có ý nghĩa.',
  })
  oldestAt!: string | null;
}

/** BR-51 · Một người dùng đã đạt ngưỡng hủy muộn trong 30 ngày gần nhất */
export class AdminLateCancelWarningDto {
  @ApiProperty() userId!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ description: 'Số lượt hủy muộn trong 30 ngày gần nhất' })
  lateCancelCount!: number;
  @ApiProperty({ description: 'Lượt hủy muộn gần nhất' })
  lastCancelledAt!: string;
}

/**
 * A-01 · Bảng điều khiển quản trị.
 *
 * Chia làm hai phần có mục đích khác nhau, và thứ tự đó là có chủ đích:
 *
 *   1. `todo` và `lateCancelWarnings` — VIỆC CẦN LÀM. Đây là lý do chính để có
 *      màn hình này: trước đó không có chỗ nào cho Quản trị viên biết hệ thống
 *      đang chờ mình xử lý gì, nên muốn biết có đơn mới hay không thì phải mở
 *      từng màn hình ra xem.
 *   2. `users`, `mentors`, `sessions`, `reviews` — TÌNH HÌNH CHUNG. Số liệu để
 *      nắm quy mô hệ thống.
 *
 * Mọi con số đều đếm trực tiếp từ các bảng gốc tại thời điểm gọi, không có bảng
 * tổng hợp nào được giữ sẵn. Với quy mô của đề tài thì cách này luôn đúng và
 * không phải lo đồng bộ; nếu sau này dữ liệu lớn lên thì mới cần tính trước.
 */
export class AdminDashboardDto {
  @ApiProperty({ description: 'Thời điểm số liệu được tính' })
  generatedAt!: string;

  @ApiProperty({ type: AdminTodoItemDto, isArray: true })
  todo!: AdminTodoItemDto[];

  @ApiProperty({
    type: AdminLateCancelWarningDto,
    isArray: true,
    description:
      'BR-51 · Người dùng đạt ngưỡng hủy muộn. Hệ thống KHÔNG tự xử phạt, đây ' +
      'chỉ là danh sách để Quản trị viên xem xét.',
  })
  lateCancelWarnings!: AdminLateCancelWarningDto[];

  @ApiProperty({ description: 'Ngưỡng sinh cảnh báo của BR-51' })
  lateCancelThreshold!: number;

  @ApiProperty({ description: 'Độ dài cửa sổ đếm của BR-51, tính theo ngày' })
  lateCancelWindowDays!: number;

  @ApiProperty({
    description:
      'Tổng số người dùng, số đang hoạt động, số bị khóa, số mới trong 7 ngày, ' +
      'và số người theo từng vai trò. Một người có thể mang nhiều vai trò nên ' +
      'tổng của `byRole` lớn hơn `total` là bình thường.',
    example: {
      total: 17,
      active: 16,
      locked: 1,
      newLast7Days: 3,
      byRole: { MENTEE: 16, MENTOR: 12, ADMIN: 1 },
    },
  })
  users!: {
    total: number;
    active: number;
    locked: number;
    newLast7Days: number;
    byRole: Record<string, number>;
  };

  @ApiProperty({
    description: 'Số hồ sơ Mentor theo từng trạng thái của máy trạng thái 5.3',
    example: { DRAFT: 2, PENDING: 1, ACTIVE: 12, SUSPENDED: 1, REVOKED: 0 },
  })
  mentors!: { byStatus: Record<string, number> };

  @ApiProperty({
    description:
      'Số buổi theo trạng thái trên toàn hệ thống, cộng hai con số theo thời ' +
      'gian: buổi sắp diễn ra trong 7 ngày tới, và buổi đã hoàn thành trong 30 ' +
      'ngày qua.',
    example: {
      byStatus: { PENDING: 3, CONFIRMED: 8, COMPLETED: 24, CANCELLED: 5 },
      upcomingNext7Days: 6,
      completedLast30Days: 11,
    },
  })
  sessions!: {
    byStatus: Record<string, number>;
    upcomingNext7Days: number;
    completedLast30Days: number;
  };

  @ApiProperty({
    description:
      '`hidden` là số đánh giá đang bị ẩn (BR-61). `visible` là số còn hiện ' +
      'công khai và đang được tính vào điểm Mentor.',
    example: { total: 30, visible: 28, hidden: 2 },
  })
  reviews!: { total: number; visible: number; hidden: number };
}
