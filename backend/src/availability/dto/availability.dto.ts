import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { AcceptedMode } from '../../generated/prisma/enums';

/** BR-25 · Ba mức thời lượng cho phép */
export const ALLOWED_DURATIONS = [30, 45, 60] as const;

/** Số phút trong một ngày, dùng để chặn giờ vượt quá nửa đêm */
export const MINUTES_PER_DAY = 1440;

/** Cắt khoảng trắng, chuỗi rỗng thành null */
const trimToNull = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  });

// ---------------------------------------------------------------------------
// Dữ liệu gửi lên
// ---------------------------------------------------------------------------

export class UpdateAvailabilityConfigDto {
  @ApiPropertyOptional({
    enum: ALLOWED_DURATIONS,
    example: 45,
    description:
      'Thời lượng cố định cho mọi buổi của mentor (BR-25). Đổi thời lượng ' +
      'không làm thay đổi các buổi đã đặt (BR-32b).',
  })
  @IsOptional()
  @Type(() => Number)
  @IsIn(ALLOWED_DURATIONS, {
    message: 'Thời lượng buổi chỉ được là 30, 45 hoặc 60 phút',
  })
  sessionDurationMinutes?: number;

  @ApiPropertyOptional({
    enum: AcceptedMode,
    description: 'ONLINE | OFFLINE | BOTH',
  })
  @IsOptional()
  @IsEnum(AcceptedMode, { message: 'Hình thức nhận không hợp lệ' })
  acceptedMode?: AcceptedMode;

  @ApiPropertyOptional({
    example: 'https://meet.google.com/abc-defg-hij',
    description: 'Bắt buộc khi nhận hình thức Online (BR-32)',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Link họp tối đa 500 ký tự' })
  @trimToNull()
  defaultMeetingUrl?: string | null;

  @ApiPropertyOptional({
    example: 'Sảnh nhà A2, Đại học Kinh tế Quốc dân',
    description: 'Bắt buộc khi nhận hình thức Offline (BR-32)',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(300, { message: 'Địa điểm tối đa 300 ký tự' })
  @trimToNull()
  defaultLocation?: string | null;

  @ApiPropertyOptional({
    description:
      'Bật thì yêu cầu đặt lịch vào trạng thái Đã xác nhận ngay, mentor không ' +
      'phải duyệt từng buổi (QĐ-02, BR-40)',
  })
  @IsOptional()
  @IsBoolean()
  autoConfirm?: boolean;
}

export class CreateAvailabilityRuleDto {
  @ApiProperty({
    example: 2,
    description: '0 = Chủ nhật, 1 = Thứ hai … 6 = Thứ bảy',
  })
  @Type(() => Number)
  @IsInt({ message: 'Thứ trong tuần phải là số' })
  @Min(0, { message: 'Thứ trong tuần không hợp lệ' })
  @Max(6, { message: 'Thứ trong tuần không hợp lệ' })
  weekday!: number;

  @ApiProperty({
    example: 1140,
    description: 'Giờ bắt đầu, tính bằng số phút từ nửa đêm. 1140 = 19:00',
  })
  @Type(() => Number)
  @IsInt({ message: 'Giờ bắt đầu phải là số' })
  @Min(0, { message: 'Giờ bắt đầu không hợp lệ' })
  @Max(MINUTES_PER_DAY - 1, { message: 'Giờ bắt đầu không hợp lệ' })
  startMinute!: number;

  @ApiProperty({
    example: 1290,
    description: 'Giờ kết thúc, tính bằng số phút từ nửa đêm. 1290 = 21:30',
  })
  @Type(() => Number)
  @IsInt({ message: 'Giờ kết thúc phải là số' })
  @Min(1, { message: 'Giờ kết thúc không hợp lệ' })
  @Max(MINUTES_PER_DAY, { message: 'Giờ kết thúc không hợp lệ' })
  endMinute!: number;
}

export class CreateAvailabilityExceptionDto {
  @ApiProperty({ example: '2026-09-01', description: 'Ngày bắt đầu nghỉ' })
  @IsDateString({}, { message: 'Ngày bắt đầu không hợp lệ' })
  startDate!: string;

  @ApiProperty({
    example: '2026-09-03',
    description: 'Ngày kết thúc nghỉ. Nghỉ một ngày thì ghi trùng ngày bắt đầu',
  })
  @IsDateString({}, { message: 'Ngày kết thúc không hợp lệ' })
  endDate!: string;

  @ApiPropertyOptional({ example: 'Đi công tác', nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200, { message: 'Lý do tối đa 200 ký tự' })
  @trimToNull()
  reason?: string | null;
}

export class SlotRangeDto {
  @ApiPropertyOptional({
    example: '2026-08-12',
    description: 'Ngày đầu, theo giờ Việt Nam. Mặc định là hôm nay',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Ngày bắt đầu không hợp lệ' })
  from?: string;

  @ApiPropertyOptional({
    example: '2026-08-25',
    description: 'Ngày cuối. Mặc định là 14 ngày sau ngày đầu, tối đa 28 ngày',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Ngày kết thúc không hợp lệ' })
  to?: string;
}

// ---------------------------------------------------------------------------
// Kiểu trả về
// ---------------------------------------------------------------------------

export class AvailabilityRuleDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: 2 }) weekday!: number;
  @ApiProperty({ example: 1140 }) startMinute!: number;
  @ApiProperty({ example: 1290 }) endMinute!: number;

  @ApiProperty({
    example: 3,
    description:
      'Số buổi sinh ra từ khung này. Bằng 0 nghĩa là khung ngắn hơn thời ' +
      'lượng buổi nên không dùng được (ngoại lệ E3c của UC-14)',
  })
  slotCount!: number;
}

export class AvailabilityExceptionDto {
  @ApiProperty() id!: string;
  @ApiProperty({ example: '2026-09-01' }) startDate!: string;
  @ApiProperty({ example: '2026-09-03' }) endDate!: string;
  @ApiProperty({ nullable: true }) reason!: string | null;
}

export class SlotDto {
  @ApiProperty({ example: '2026-08-13T12:00:00.000Z' }) startAt!: string;
  @ApiProperty({ example: '2026-08-13T12:45:00.000Z' }) endAt!: string;
  @ApiProperty() available!: boolean;
  @ApiPropertyOptional({
    enum: ['BOOKED', 'TOO_SOON'],
    description: 'Vì sao slot không đặt được',
  })
  reason?: 'BOOKED' | 'TOO_SOON';
}

export class SlotDayDto {
  @ApiProperty({ example: '2026-08-13' }) date!: string;
  @ApiProperty({ example: 4 }) weekday!: number;
  @ApiProperty({ type: SlotDto, isArray: true }) slots!: SlotDto[];
  @ApiProperty() availableCount!: number;
}

export class AvailabilityDto {
  @ApiProperty({
    description:
      'false nghĩa là người dùng chưa khai hồ sơ Mentor. Cần khai hồ sơ trước ' +
      'khi mở lịch.',
  })
  hasMentorProfile!: boolean;

  @ApiProperty({ example: 'ACTIVE' }) status!: string;

  @ApiProperty({ example: 45 }) sessionDurationMinutes!: number;
  @ApiProperty({ enum: AcceptedMode }) acceptedMode!: AcceptedMode;
  @ApiProperty({ nullable: true }) defaultMeetingUrl!: string | null;
  @ApiProperty({ nullable: true }) defaultLocation!: string | null;
  @ApiProperty() autoConfirm!: boolean;

  @ApiProperty({ type: AvailabilityRuleDto, isArray: true })
  rules!: AvailabilityRuleDto[];

  @ApiProperty({ type: AvailabilityExceptionDto, isArray: true })
  exceptions!: AvailabilityExceptionDto[];

  @ApiProperty({
    example: 12,
    description: 'Tổng số buổi mỗi tuần sinh ra từ các khung giờ hiện tại',
  })
  slotsPerWeek!: number;

  @ApiProperty({
    example: 0,
    description:
      'Số buổi đã đặt (chờ xác nhận hoặc đã xác nhận) nay nằm ngoài khung giờ ' +
      'hiện tại. Các buổi này vẫn giữ nguyên (BR-31), đây chỉ là cảnh báo ' +
      '(ngoại lệ E5 của UC-14)',
  })
  sessionsOutsideRules!: number;

  @ApiProperty({
    type: SlotDayDto,
    isArray: true,
    description: 'Bản xem trước lịch trống 2 tuần tới (UC-14 bước 5)',
  })
  preview!: SlotDayDto[];
}
