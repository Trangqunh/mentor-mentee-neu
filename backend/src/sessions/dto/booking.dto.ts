import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { SlotDayDto } from '../../availability/dto/availability.dto';
import { SessionMode } from '../../generated/prisma/enums';

/** BR-36 · Slot được giữ riêng cho mentee trong 10 phút */
export const HOLD_MINUTES = 10;

/** BR-35 · Mỗi mentee tối đa 3 buổi đang chờ mentor xác nhận */
export const MAX_PENDING_PER_MENTEE = 3;

/** BR-38 · Độ dài tên chủ đề mentee tự nhập */
export const TOPIC_TEXT_MAX = 200;

/** BR-39 · Mục tiêu và nội dung cần hỗ trợ */
export const NEED_MIN = 20;
export const NEED_MAX = 1000;

/** Số ngày lịch trả về khi client không nói rõ khoảng cần xem */
export const DEFAULT_CALENDAR_DAYS = 14;

/** Cắt khoảng trắng hai đầu, chuỗi rỗng thành null */
const trimToNull = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  });

// ---------------------------------------------------------------------------
// Dữ liệu gửi lên
// ---------------------------------------------------------------------------

export class BookingCalendarQueryDto {
  @ApiProperty({ description: 'Mentor muốn đặt lịch' })
  @IsUUID('4', { message: 'Mã Mentor không hợp lệ' })
  mentorId!: string;

  @ApiPropertyOptional({
    example: '2026-08-17',
    description: 'Ngày đầu theo giờ Việt Nam. Mặc định là hôm nay',
  })
  @IsOptional()
  @IsDateString({}, { message: 'Ngày bắt đầu không hợp lệ' })
  from?: string;

  @ApiPropertyOptional({
    example: '2026-08-30',
    description: `Ngày cuối. Mặc định ${DEFAULT_CALENDAR_DAYS} ngày, xa nhất 4 tuần (BR-29)`,
  })
  @IsOptional()
  @IsDateString({}, { message: 'Ngày kết thúc không hợp lệ' })
  to?: string;
}

export class CreateSlotHoldDto {
  @ApiProperty()
  @IsUUID('4', { message: 'Mã Mentor không hợp lệ' })
  mentorId!: string;

  @ApiProperty({
    example: '2026-08-18T12:00:00.000Z',
    description:
      'Giờ bắt đầu buổi hẹn, dạng ISO. Phải trùng đúng mốc bắt đầu của một ' +
      'slot do hệ thống sinh ra — backend tính lại, không tin giá trị client gửi',
  })
  @IsISO8601({}, { message: 'Giờ bắt đầu không hợp lệ' })
  startAt!: string;
}

export class CreateBookingDto {
  @ApiProperty()
  @IsUUID('4', { message: 'Mã Mentor không hợp lệ' })
  mentorId!: string;

  @ApiProperty({ example: '2026-08-18T12:00:00.000Z' })
  @IsISO8601({}, { message: 'Giờ bắt đầu không hợp lệ' })
  startAt!: string;

  @ApiPropertyOptional({
    nullable: true,
    description:
      'Chủ đề chọn từ danh sách của Mentor. Để trống nghĩa là "Chủ đề khác", ' +
      'khi đó phải có `topicText` (BR-38)',
  })
  @IsOptional()
  @IsUUID('4', { message: 'Mã chủ đề không hợp lệ' })
  topicId?: string | null;

  @ApiPropertyOptional({
    example: 'Chuẩn bị phỏng vấn thực tập ngân hàng',
    description: `Tên chủ đề tự nhập khi chọn "Chủ đề khác", tối đa ${TOPIC_TEXT_MAX} ký tự (BR-38)`,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(TOPIC_TEXT_MAX, {
    message: `Tên chủ đề tối đa ${TOPIC_TEXT_MAX} ký tự`,
  })
  @trimToNull()
  topicText?: string | null;

  @ApiProperty({
    enum: SessionMode,
    description: 'Phải nằm trong các hình thức Mentor nhận (BR-41)',
  })
  @IsEnum(SessionMode, { message: 'Hình thức buổi hẹn không hợp lệ' })
  mode!: SessionMode;

  @ApiProperty({
    example: 'Mình muốn biết cách trả lời câu hỏi về điểm yếu bản thân.',
    description: `Mục tiêu mong muốn đạt được, ${NEED_MIN}–${NEED_MAX} ký tự (BR-39)`,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Vui lòng nhập mục tiêu của buổi mentoring' })
  @MinLength(NEED_MIN, {
    message: `Mục tiêu cần ít nhất ${NEED_MIN} ký tự để Mentor hiểu bạn cần gì`,
  })
  @MaxLength(NEED_MAX, { message: `Mục tiêu tối đa ${NEED_MAX} ký tự` })
  goal!: string;

  @ApiProperty({
    example: 'Mình đã qua vòng CV ở 2 ngân hàng nhưng chưa từng phỏng vấn.',
    description: `Nội dung cần hỗ trợ, ${NEED_MIN}–${NEED_MAX} ký tự (BR-39)`,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Vui lòng nhập nội dung bạn cần hỗ trợ' })
  @MinLength(NEED_MIN, {
    message: `Nội dung cần hỗ trợ cần ít nhất ${NEED_MIN} ký tự`,
  })
  @MaxLength(NEED_MAX, {
    message: `Nội dung cần hỗ trợ tối đa ${NEED_MAX} ký tự`,
  })
  supportContent!: string;

  @ApiPropertyOptional({
    description: `Lời nhắn cho Mentor, không bắt buộc, tối đa ${NEED_MAX} ký tự (BR-39)`,
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(NEED_MAX, { message: `Lời nhắn tối đa ${NEED_MAX} ký tự` })
  @trimToNull()
  menteeMessage?: string | null;
}

// ---------------------------------------------------------------------------
// Kiểu trả về
// ---------------------------------------------------------------------------

export class SlotHoldDto {
  @ApiProperty() mentorId!: string;
  @ApiProperty({ example: '2026-08-18T12:00:00.000Z' }) startAt!: string;
  @ApiProperty({ example: '2026-08-18T12:45:00.000Z' }) endAt!: string;

  @ApiProperty({
    example: '2026-08-18T11:35:00.000Z',
    description: 'Hết mốc này thì slot trở lại trống (BR-36)',
  })
  expiresAt!: string;

  @ApiProperty({
    example: 596,
    description:
      'Số giây còn lại, tính ở phía server. Đồng hồ đếm ngược trên giao diện ' +
      'dùng số này để không bị lệch khi máy người dùng sai giờ',
  })
  secondsLeft!: number;
}

export class BookingCalendarDto {
  @ApiProperty({
    type: SlotDayDto,
    isArray: true,
    description:
      'Các ngày có slot, theo giờ Việt Nam. Slot không đặt được vẫn trả về kèm ' +
      '`available = false` để giao diện hiện dạng gạch mờ (UC-16 bước 5)',
  })
  days!: SlotDayDto[];

  @ApiProperty({
    type: SlotHoldDto,
    nullable: true,
    description:
      'Lượt giữ chỗ còn hiệu lực của chính người đang xem, nếu có. Slot này ' +
      'vẫn hiện là khả dụng với người đó (BR-36c)',
  })
  hold!: SlotHoldDto | null;

  @ApiProperty({
    example: 1,
    description: 'Số buổi đang chờ Mentor xác nhận của người đang xem (BR-35)',
  })
  pendingCount!: number;

  @ApiProperty({ example: MAX_PENDING_PER_MENTEE })
  pendingLimit!: number;
}

export class BookedSessionDto {
  @ApiProperty() id!: string;

  @ApiProperty({
    enum: ['PENDING', 'CONFIRMED'],
    description:
      'CONFIRMED ngay nếu Mentor bật tự động xác nhận, ngược lại PENDING (BR-40)',
  })
  status!: string;

  @ApiProperty({
    description: 'true nếu buổi vào CONFIRMED nhờ tự động xác nhận',
  })
  autoConfirmed!: boolean;

  @ApiProperty() mentorId!: string;
  @ApiProperty({ example: 'Nguyễn Minh Anh' }) mentorName!: string;

  @ApiProperty({ example: 'Định hướng nghề ngân hàng' }) topicText!: string;
  @ApiProperty({ example: '2026-08-18T12:00:00.000Z' }) startAt!: string;
  @ApiProperty({ example: '2026-08-18T12:45:00.000Z' }) endAt!: string;
  @ApiProperty({ example: 45 }) durationMinutes!: number;

  @ApiProperty({ enum: SessionMode }) mode!: SessionMode;

  @ApiProperty({
    nullable: true,
    description: 'Chỉ có khi buổi đã CONFIRMED và là hình thức Online',
  })
  meetingUrl!: string | null;

  @ApiProperty({
    nullable: true,
    description: 'Chỉ có khi buổi đã CONFIRMED và là hình thức Offline',
  })
  location!: string | null;

  @ApiProperty({
    example: '2026-08-21T12:00:00.000Z',
    nullable: true,
    description:
      'Mốc yêu cầu tự hết hạn nếu Mentor không phản hồi (BR-45). Null khi buổi ' +
      'đã được xác nhận',
  })
  respondBy!: string | null;
}
