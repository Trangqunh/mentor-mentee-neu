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
