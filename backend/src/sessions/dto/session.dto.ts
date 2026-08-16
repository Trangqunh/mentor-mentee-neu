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
import { SessionMode, SessionStatus } from '../../generated/prisma/enums';

/** BR-44, BR-49 · Lý do từ chối và lý do hủy đều phải nêu rõ */
export const REASON_MIN = 10;
export const REASON_MAX = 1000;

export const SESSIONS_PAGE_SIZE = 10;

/**
 * Vai trò người dùng đang xem trang. Một người có thể vừa là Mentee vừa là
 * Mentor (BR-02), nên không suy ra từ tài khoản mà để client nói rõ đang xem
 * bằng vai nào.
 */
export enum SessionViewRole {
  MENTEE = 'MENTEE',
  MENTOR = 'MENTOR',
}

/**
 * Bốn tab của trang "Lịch hẹn của tôi" (M-11).
 *
 * Ý nghĩa của TO_REVIEW đổi theo vai trò, vì việc cần làm của hai bên khác nhau:
 *   - Mentee: buổi đã hoàn thành mà chưa đánh giá → cần viết đánh giá
 *   - Mentor: buổi đã qua giờ mà chưa chốt kết quả → cần bấm hoàn thành
 * Cách chia này bảo đảm không buổi nào biến mất khỏi cả bốn tab.
 */
export enum SessionTab {
  PENDING = 'PENDING',
  UPCOMING = 'UPCOMING',
  TO_REVIEW = 'TO_REVIEW',
  PAST = 'PAST',
}

// ---------------------------------------------------------------------------
// Dữ liệu gửi lên
// ---------------------------------------------------------------------------

export class SessionListQueryDto {
  @ApiProperty({ enum: SessionViewRole })
  @IsEnum(SessionViewRole, { message: 'Vai trò không hợp lệ' })
  role!: SessionViewRole;

  @ApiProperty({ enum: SessionTab })
  @IsEnum(SessionTab, { message: 'Tab không hợp lệ' })
  tab!: SessionTab;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

export class ConfirmSessionDto {
  @ApiPropertyOptional({
    description:
      'Link họp. BẮT BUỘC với buổi Online (BR-47). Bỏ trống thì lấy link mặc ' +
      'định trong hồ sơ Mentor, không có nữa thì báo lỗi',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Link họp quá dài' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  meetingUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Địa điểm. BẮT BUỘC với buổi Offline (BR-47)',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500, { message: 'Địa điểm quá dài' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  location?: string | null;

  @ApiPropertyOptional({
    description: 'Ghi chú gửi kèm cho Mentee, không bắt buộc',
    nullable: true,
  })
  @IsOptional()
  @IsString()
  @MaxLength(REASON_MAX, { message: `Ghi chú tối đa ${REASON_MAX} ký tự` })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() || null : value,
  )
  mentorNote?: string | null;
}

export class RejectSessionDto {
  @ApiProperty({
    description: `Lý do từ chối, tối thiểu ${REASON_MIN} ký tự (BR-44)`,
    example: 'Xin lỗi bạn, giờ này mình có việc gấp không thể tham gia.',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'Vui lòng nêu lý do từ chối' })
  @MinLength(REASON_MIN, {
    message:
      `Lý do cần ít nhất ${REASON_MIN} ký tự. Một câu giải thích ngắn giúp ` +
      `Mentee hiểu và không cảm thấy bị bỏ qua.`,
  })
  @MaxLength(REASON_MAX, { message: `Lý do tối đa ${REASON_MAX} ký tự` })
  reason!: string;
}

// ---------------------------------------------------------------------------
// Kiểu trả về
// ---------------------------------------------------------------------------

/** Thông tin bên còn lại của buổi hẹn, đủ để hiện thẻ và bấm sang hồ sơ */
export class SessionPartyDto {
  @ApiProperty() id!: string;
  @ApiProperty() fullName!: string;
  @ApiProperty({ nullable: true }) avatarUrl!: string | null;

  @ApiProperty({
    nullable: true,
    description: 'Câu giới thiệu của Mentor. Null khi bên kia là Mentee',
  })
  headline!: string | null;

  @ApiProperty({
    nullable: true,
    description: 'Khóa của Mentee, ví dụ 65. Null khi bên kia là Mentor',
  })
  cohortYear!: number | null;

  @ApiProperty({ nullable: true, description: 'Chuyên ngành' })
  majorName!: string | null;
}

export class SessionItemDto {
  @ApiProperty() id!: string;
  @ApiProperty({ enum: SessionStatus }) status!: SessionStatus;

  @ApiProperty({
    description: 'Vai của người đang xem trong buổi này',
    enum: SessionViewRole,
  })
  viewerRole!: SessionViewRole;

  @ApiProperty({ type: SessionPartyDto }) party!: SessionPartyDto;

  @ApiProperty() topicText!: string;
  @ApiProperty() goal!: string;
  @ApiProperty() supportContent!: string;
  @ApiProperty({ nullable: true }) menteeMessage!: string | null;

  @ApiProperty() startAt!: string;
  @ApiProperty() endAt!: string;
  @ApiProperty() durationMinutes!: number;
  @ApiProperty({ enum: SessionMode }) mode!: SessionMode;

  @ApiProperty({
    nullable: true,
    description: 'Chỉ có sau khi buổi được xác nhận (BR-47)',
  })
  meetingUrl!: string | null;

  @ApiProperty({ nullable: true }) location!: string | null;

  @ApiProperty({
    nullable: true,
    description: 'Ghi chú Mentor gửi khi xác nhận',
  })
  mentorNote!: string | null;

  @ApiProperty({ nullable: true, description: 'Lý do Mentor từ chối (BR-44)' })
  rejectReason!: string | null;

  @ApiProperty({ nullable: true, description: 'Lý do hủy (BR-49)' })
  cancelReason!: string | null;

  @ApiProperty({
    nullable: true,
    enum: ['MENTEE', 'MENTOR', 'ADMIN', 'SYSTEM'],
    description:
      'Bên nào đã hủy, để hiện đúng câu "Bạn đã hủy" hay "Mentor đã hủy"',
  })
  cancelledByRole!: string | null;

  @ApiProperty({ description: 'true nếu buổi được xác nhận tự động (BR-40)' })
  autoConfirmed!: boolean;

  @ApiProperty({
    nullable: true,
    description:
      'Mốc yêu cầu tự hết hạn nếu Mentor không phản hồi (BR-45). Chỉ có với ' +
      'buổi đang PENDING',
  })
  respondBy!: string | null;

  @ApiProperty({
    description: 'Mentee đã đánh giá buổi này chưa (BR-58)',
  })
  hasReview!: boolean;

  @ApiProperty({
    description:
      'Còn hủy được không: buổi đang chờ hoặc đã xác nhận và còn tối thiểu ' +
      '24 giờ trước giờ hẹn (BR-48). Tính ở backend để hai bên thấy giống nhau',
  })
  canCancel!: boolean;

  @ApiProperty({
    description:
      'Người đang xem có được xác nhận / từ chối buổi này không (BR-43)',
  })
  canRespond!: boolean;

  @ApiProperty() createdAt!: string;
}

export class SessionTabCountsDto {
  @ApiProperty() pending!: number;
  @ApiProperty() upcoming!: number;
  @ApiProperty() toReview!: number;
  @ApiProperty() past!: number;
}

export class SessionListDto {
  @ApiProperty({ type: SessionItemDto, isArray: true })
  items!: SessionItemDto[];

  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalPages!: number;

  @ApiProperty({
    type: SessionTabCountsDto,
    description: 'Số buổi ở từng tab, để hiện số nhỏ bên cạnh tên tab',
  })
  counts!: SessionTabCountsDto;
}
