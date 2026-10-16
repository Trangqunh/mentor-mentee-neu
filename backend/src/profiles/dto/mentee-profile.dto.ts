import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** Cắt khoảng trắng, chuỗi rỗng thành null để không lưu chuỗi trống vào database */
const trimToNull = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  });

export class UpdateMenteeProfileDto {
  @ApiPropertyOptional({ example: 'Nguyễn Văn A' })
  @IsOptional()
  @IsString()
  @MinLength(1, { message: 'Họ tên không được để trống' })
  @MaxLength(120)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  fullName?: string;

  @ApiPropertyOptional({
    example: 65,
    description: 'Khóa, ví dụ 65. Không bắt buộc (BR-13)',
    nullable: true,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Khóa phải là số' })
  @Min(30, { message: 'Khóa không hợp lệ' })
  @Max(99, { message: 'Khóa không hợp lệ' })
  cohortYear?: number | null;

  @ApiPropertyOptional({
    description: 'Mã chuyên ngành. Không bắt buộc (BR-13)',
    nullable: true,
  })
  @IsOptional()
  @IsUUID('4', { message: 'Chuyên ngành không hợp lệ' })
  majorId?: string | null;

  @ApiPropertyOptional({
    description: 'Giới thiệu bản thân, tối đa 1000 ký tự (BR-12)',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Giới thiệu bản thân tối đa 1000 ký tự' })
  @trimToNull()
  bio?: string | null;

  @ApiPropertyOptional({
    description: 'Mục tiêu mentoring, tối đa 1000 ký tự',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Mục tiêu mentoring tối đa 1000 ký tự' })
  @trimToNull()
  goals?: string | null;

  @ApiPropertyOptional({
    isArray: true,
    type: String,
    description: 'Mã các lĩnh vực quan tâm',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10, { message: 'Chọn tối đa 10 lĩnh vực quan tâm' })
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
// Kiểu trả về
// ---------------------------------------------------------------------------

class CatalogItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

/**
 * Hồ sơ Mentee khi NGƯỜI KHÁC xem (BR-13b).
 *
 * Khác {@link MenteeProfileDto} ở hai điểm, cả hai đều có lý do:
 *
 *  - KHÔNG có `completeness`. Mức hoàn thiện hồ sơ là lời nhắc dành cho chính
 *    chủ bổ sung phần còn thiếu. Với người xem thì nó vô nghĩa, mà hiện ra còn
 *    thành một lời phán xét về người khác.
 *  - KHÔNG có `emailVerified`. Đó là trạng thái tài khoản, không phải nội dung
 *    hồ sơ. Admin cần biết thì đã có ở màn hình A-02.
 *
 * `email` CÓ trong này. Đây là quyết định có chủ đích: Mentor cần một cách liên
 * lạc trực tiếp với Mentee, nhất là khi có việc gấp sát giờ hẹn — trước đây hệ
 * thống khuyên "liên hệ trực tiếp với bên còn lại" mà không cho kênh nào.
 */
export class MenteeProfileForViewerDto {
  @ApiProperty() id!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ nullable: true }) avatarUrl!: string | null;

  @ApiProperty({
    description:
      'Email của Mentee. Chỉ trả về cho Mentor đã có buổi hẹn với người này, ' +
      'hoặc cho Quản trị viên (BR-13b)',
  })
  email!: string;

  @ApiProperty({ nullable: true }) cohortYear!: number | null;
  @ApiProperty({ type: CatalogItemDto, nullable: true })
  major!: CatalogItemDto | null;
  @ApiProperty({ nullable: true }) bio!: string | null;
  @ApiProperty({ nullable: true }) goals!: string | null;
  @ApiProperty({ type: CatalogItemDto, isArray: true })
  interests!: CatalogItemDto[];
  @ApiProperty({ type: CatalogItemDto, isArray: true })
  skills!: CatalogItemDto[];

  @ApiProperty({ description: 'Số buổi mentoring đã hoàn thành (BR-55)' })
  completedSessionCount!: number;

  @ApiProperty({ description: 'Ngày tham gia hệ thống' })
  joinedAt!: string;

  @ApiProperty({
    description:
      'Người xem đang xem với tư cách gì: `MENTOR` khi là Mentor đã có buổi ' +
      'hẹn với Mentee này, `ADMIN` khi là Quản trị viên. Giao diện dùng để ' +
      'hiện đúng đường quay lại và đúng ghi chú về phạm vi dữ liệu',
    enum: ['MENTOR', 'ADMIN'],
  })
  viewerRelation!: 'MENTOR' | 'ADMIN';

  @ApiProperty({
    description:
      'Số buổi hẹn giữa Mentee này và Mentor đang xem. Bằng 0 khi người xem ' +
      'là Quản trị viên, vì con số đó không có nghĩa với họ',
  })
  sessionCountWithViewer!: number;
}

export class MenteeProfileDto {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ nullable: true }) avatarUrl!: string | null;
  @ApiProperty({ description: 'Đã xác thực email chưa (BR-03)' })
  emailVerified!: boolean;
  @ApiProperty({ isArray: true, example: ['MENTEE'] }) roles!: string[];

  @ApiProperty({ nullable: true }) cohortYear!: number | null;
  @ApiProperty({ type: CatalogItemDto, nullable: true })
  major!: CatalogItemDto | null;
  @ApiProperty({ nullable: true }) bio!: string | null;
  @ApiProperty({ nullable: true }) goals!: string | null;
  @ApiProperty({ type: CatalogItemDto, isArray: true })
  interests!: CatalogItemDto[];
  @ApiProperty({ type: CatalogItemDto, isArray: true })
  skills!: CatalogItemDto[];

  @ApiProperty({ description: 'Số buổi mentoring đã hoàn thành (BR-55)' })
  completedSessionCount!: number;

  @ApiProperty({
    description:
      'Mức hoàn thiện hồ sơ, từ 0 đến 100. Dùng để nhắc người dùng bổ sung.',
  })
  completeness!: number;
}
