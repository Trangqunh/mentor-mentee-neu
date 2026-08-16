import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  RequireVerifiedEmail,
} from '../common/decorators/auth.decorators';
import { BookingService } from './booking.service';
import {
  BookedSessionDto,
  BookingCalendarDto,
  BookingCalendarQueryDto,
  CreateBookingDto,
  CreateSlotHoldDto,
  HOLD_MINUTES,
  SlotHoldDto,
} from './dto/booking.dto';

/**
 * Đặt lịch mentoring (M-09, UC-16).
 *
 * Ba endpoint tương ứng ba thời điểm của wizard 3 bước:
 *
 *   GET  /bookings/calendar   bước 2 mở ra — lịch trống kèm lượt giữ chỗ đang có
 *   POST /bookings/holds      bấm Tiếp tục sang bước 3 — giữ chỗ 10 phút
 *   POST /bookings            bấm Gửi yêu cầu — ghi buổi hẹn
 *
 * Cả bốn đều yêu cầu đã xác thực email (BR-03, BR-33), nên gắn
 * `@RequireVerifiedEmail()` ở cấp controller thay vì nhắc lại từng chỗ.
 */
@ApiTags('Đặt lịch mentoring')
@ApiBearerAuth()
@RequireVerifiedEmail()
@Controller('bookings')
export class BookingController {
  constructor(private readonly service: BookingService) {}

  @Get('calendar')
  @ApiOperation({
    summary: 'Lịch trống của Mentor dành cho người đang đặt (UC-16 bước 2)',
    description:
      'Khác endpoint công khai `GET /mentors/:id/slots` ở chỗ biết người xem là ' +
      'ai: lượt giữ chỗ của chính người đó không làm slot bị gạch mờ (BR-36c). ' +
      'Trả về kèm lượt giữ chỗ đang có và số yêu cầu đang chờ để giao diện dựng ' +
      'lại đồng hồ đếm ngược sau khi tải lại trang.',
  })
  @ApiOkResponse({ type: BookingCalendarDto })
  calendar(
    @CurrentUser('id') userId: string,
    @Query() query: BookingCalendarQueryDto,
  ): Promise<BookingCalendarDto> {
    return this.service.calendar(userId, query);
  }

  @Get('holds/current')
  @ApiOperation({
    summary: 'Lượt giữ chỗ còn hiệu lực của tôi',
    description:
      'Dùng khi giao diện cần biết còn bao nhiêu giây mà không phải tải lại cả ' +
      'lịch. Trả về null nếu không còn lượt nào.',
  })
  @ApiOkResponse({ type: SlotHoldDto, nullable: true })
  currentHold(@CurrentUser('id') userId: string): Promise<SlotHoldDto | null> {
    return this.service.currentHold(userId);
  }

  @Post('holds')
  @ApiOperation({
    summary: `Giữ chỗ ${HOLD_MINUTES} phút cho một giờ hẹn (BR-36)`,
    description:
      'Gọi khi Mentee bấm Tiếp tục từ bước chọn giờ sang bước mô tả nhu cầu. ' +
      'Mỗi Mentee chỉ giữ được một slot, chọn slot mới thì lượt cũ tự nhả (BR-36b).',
  })
  @ApiCreatedResponse({ type: SlotHoldDto })
  @ApiBadRequestResponse({
    description: 'Giờ không nằm trong lịch, hoặc cách hiện tại dưới 12 giờ',
  })
  @ApiConflictResponse({
    description: 'Người khác vừa giữ hoặc vừa đặt giờ này (ngoại lệ E4)',
  })
  createHold(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateSlotHoldDto,
  ): Promise<SlotHoldDto> {
    return this.service.createHold(userId, dto);
  }

  @Delete('holds')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Nhả lượt giữ chỗ',
    description:
      'Gọi khi Mentee lùi về bước chọn giờ hoặc rời wizard, để người khác đặt ' +
      'được ngay thay vì phải chờ hết 10 phút.',
  })
  @ApiNoContentResponse()
  releaseHold(@CurrentUser('id') userId: string): Promise<void> {
    return this.service.releaseHold(userId);
  }

  @Post()
  @ApiOperation({
    summary: 'Gửi yêu cầu đặt lịch (UC-16 bước 3)',
    description:
      'Buổi hẹn vào CONFIRMED nếu Mentor bật tự động xác nhận, ngược lại vào ' +
      'PENDING (BR-40). Giờ kết thúc do backend tính từ thời lượng của Mentor, ' +
      'không nhận từ client (BR-42). Chống trùng giờ do ràng buộc EXCLUDE của ' +
      'PostgreSQL đảm nhiệm (BR-37).',
  })
  @ApiCreatedResponse({ type: BookedSessionDto })
  @ApiBadRequestResponse({
    description:
      'Sai hình thức, chủ đề không hợp lệ, hoặc vượt hạn mức 3 yêu cầu chờ',
  })
  @ApiForbiddenResponse({ description: 'Đặt lịch với chính mình (BR-34)' })
  @ApiConflictResponse({
    description: 'Hết thời gian giữ chỗ, hoặc giờ đã bị người khác đặt',
  })
  create(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateBookingDto,
  ): Promise<BookedSessionDto> {
    return this.service.create(userId, dto);
  }
}
