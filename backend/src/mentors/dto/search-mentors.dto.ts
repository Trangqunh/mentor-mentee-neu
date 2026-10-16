import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { MentorType } from '../../generated/prisma/enums';

/** Cách sắp xếp kết quả tìm kiếm */
export const SORT_OPTIONS = ['rating', 'sessions', 'newest'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];

/** Hình thức mentoring dùng để lọc */
export const MODE_FILTERS = ['ONLINE', 'OFFLINE'] as const;

/** BR-22 · 20 mentor mỗi trang */
export const PAGE_SIZE = 20;

/**
 * Nhận danh sách mã từ chuỗi phân tách bằng dấu phẩy, ví dụ `?fieldIds=a,b,c`.
 * Dùng dạng này thay vì `?fieldIds=a&fieldIds=b` để địa chỉ ngắn và dễ chia sẻ.
 */
const csvToArray = () =>
  Transform(({ value }: { value: unknown }) => {
    if (Array.isArray(value)) return value as string[];
    if (typeof value !== 'string') return value;
    return value
      .split(',')
      .map((v) => v.trim())
      .filter((v) => v.length > 0);
  });

export class SearchMentorsDto {
  @ApiPropertyOptional({
    description:
      'Từ khóa, tìm trong họ tên, tiêu đề nghề nghiệp và tên công ty',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  q?: string;

  @ApiPropertyOptional({
    description: 'Mã các lĩnh vực, phân tách bằng dấu phẩy',
  })
  @IsOptional()
  @csvToArray()
  @IsArray()
  @IsUUID('4', { each: true, message: 'Lĩnh vực không hợp lệ' })
  fieldIds?: string[];

  @ApiPropertyOptional({
    description: 'Mã các kỹ năng, phân tách bằng dấu phẩy',
  })
  @IsOptional()
  @csvToArray()
  @IsArray()
  @IsUUID('4', { each: true, message: 'Kỹ năng không hợp lệ' })
  skillIds?: string[];

  @ApiPropertyOptional({ description: 'Mã chuyên ngành' })
  @IsOptional()
  @IsUUID('4', { message: 'Chuyên ngành không hợp lệ' })
  majorId?: string;

  @ApiPropertyOptional({
    isArray: true,
    enum: MentorType,
    description: 'Loại mentor, phân tách bằng dấu phẩy',
  })
  @IsOptional()
  @csvToArray()
  @IsArray()
  @IsEnum(MentorType, { each: true, message: 'Loại mentor không hợp lệ' })
  mentorTypes?: MentorType[];

  @ApiPropertyOptional({
    example: 3,
    description: 'Số năm kinh nghiệm tối thiểu',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(60)
  minYears?: number;

  @ApiPropertyOptional({
    example: 4,
    description: 'Điểm đánh giá tối thiểu, từ 1 đến 5',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  minRating?: number;

  @ApiPropertyOptional({
    enum: MODE_FILTERS,
    description: 'Chỉ hiện mentor nhận hình thức này',
  })
  @IsOptional()
  @IsIn(MODE_FILTERS)
  mode?: 'ONLINE' | 'OFFLINE';

  @ApiPropertyOptional({
    enum: SORT_OPTIONS,
    default: 'rating',
    description:
      'rating: điểm cao nhất · sessions: nhiều buổi nhất · newest: mới tham gia',
  })
  @IsOptional()
  @IsIn(SORT_OPTIONS)
  sort?: SortOption;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

// ---------------------------------------------------------------------------
// Kiểu trả về
// ---------------------------------------------------------------------------

class CatalogItemDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

export class MentorCardDto {
  @ApiProperty() id!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ nullable: true }) avatarUrl!: string | null;
  @ApiProperty({ enum: MentorType }) mentorType!: MentorType;
  @ApiProperty({ nullable: true }) headline!: string | null;
  @ApiProperty({ nullable: true }) company!: string | null;
  @ApiProperty({ type: CatalogItemDto, nullable: true })
  major!: CatalogItemDto | null;
  @ApiProperty() yearsExperience!: number;
  @ApiProperty({
    type: CatalogItemDto,
    isArray: true,
    description: 'Tối đa 3 lĩnh vực để hiển thị trên thẻ (M-06)',
  })
  fields!: CatalogItemDto[];

  @ApiProperty({
    description:
      'Tổng số lĩnh vực mentor đăng ký, dùng để hiện nhãn "+N" khi nhiều hơn số lĩnh vực trả về',
  })
  fieldCount!: number;

  @ApiProperty({
    nullable: true,
    description: 'null khi chưa đủ 3 đánh giá (BR-23)',
  })
  ratingAvg!: number | null;
  @ApiProperty() ratingCount!: number;
  @ApiProperty() completedSessionCount!: number;

  @ApiProperty({ description: 'Thời lượng mỗi buổi, phút (BR-25)' })
  sessionDurationMinutes!: number;
  @ApiProperty({ example: 'BOTH' }) acceptedMode!: string;
  @ApiProperty({ description: 'Số chủ đề đang nhận' }) topicCount!: number;
}

export class MentorSearchResultDto {
  @ApiProperty({ type: MentorCardDto, isArray: true })
  items!: MentorCardDto[];
  @ApiProperty({ description: 'Tổng số mentor khớp bộ lọc' }) total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalPages!: number;
}
