import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/auth.decorators';
import { AvailabilityService } from './availability.service';
import {
  AvailabilityDto,
  CreateAvailabilityExceptionDto,
  CreateAvailabilityRuleDto,
  UpdateAvailabilityConfigDto,
} from './dto/availability.dto';

/**
 * Lịch rảnh của chính người dùng (M-08, UC-14).
 *
 * KHÔNG yêu cầu vai trò MENTOR, cùng lý do như hồ sơ Mentor: người dùng cần
 * chuẩn bị được lịch từ khi hồ sơ còn ở trạng thái DRAFT. Lịch chỉ hiện ra cho
 * Mentee khi hồ sơ đã ACTIVE (BR-20), nên việc khai sớm không gây rủi ro gì.
 *
 * Mọi thao tác đều trả về toàn bộ lịch kèm bản xem trước 2 tuần, để giao diện
 * không phải gọi thêm một lượt nữa.
 */
@ApiTags('Lịch rảnh Mentor')
@ApiBearerAuth()
@Controller('me/availability')
export class AvailabilityController {
  constructor(private readonly service: AvailabilityService) {}

  @Get()
  @ApiOperation({
    summary: 'Xem lịch rảnh và cấu hình nhận lịch của tôi',
    description:
      'Kèm bản xem trước các buổi đặt được trong 2 tuần tới (UC-14 bước 5).',
  })
  @ApiOkResponse({ type: AvailabilityDto })
  get(@CurrentUser('id') userId: string): Promise<AvailabilityDto> {
    return this.service.get(userId);
  }

  @Patch('config')
  @ApiOperation({
    summary: 'Cập nhật thời lượng buổi, hình thức nhận và tự động xác nhận',
    description:
      'Đổi thời lượng không làm thay đổi các buổi đã đặt (BR-32b). Khung giờ ' +
      'nào ngắn hơn thời lượng mới sẽ có slotCount = 0 để giao diện cảnh báo.',
  })
  @ApiOkResponse({ type: AvailabilityDto })
  updateConfig(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateAvailabilityConfigDto,
  ): Promise<AvailabilityDto> {
    return this.service.updateConfig(userId, dto);
  }

  // --- Khung giờ lặp theo tuần ---------------------------------------------

  @Post('rules')
  @ApiOperation({
    summary: 'Thêm một khung giờ rảnh lặp theo tuần',
    description:
      'Khung phải dài tối thiểu bằng thời lượng buổi và không chồng lấn khung ' +
      'khác cùng thứ (BR-24).',
  })
  @ApiOkResponse({ type: AvailabilityDto })
  addRule(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateAvailabilityRuleDto,
  ): Promise<AvailabilityDto> {
    return this.service.addRule(userId, dto);
  }

  @Delete('rules/:id')
  @ApiOperation({
    summary: 'Xóa một khung giờ rảnh',
    description: 'Không ảnh hưởng tới buổi hẹn đã đặt trong khung đó (BR-31).',
  })
  @ApiOkResponse({ type: AvailabilityDto })
  removeRule(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AvailabilityDto> {
    return this.service.removeRule(userId, id);
  }

  // --- Ngoại lệ nghỉ -------------------------------------------------------

  @Post('exceptions')
  @ApiOperation({
    summary: 'Thêm một ngày hoặc khoảng ngày nghỉ',
    description: 'Toàn bộ khung giờ trong phạm vi này bị vô hiệu (BR-30).',
  })
  @ApiOkResponse({ type: AvailabilityDto })
  addException(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateAvailabilityExceptionDto,
  ): Promise<AvailabilityDto> {
    return this.service.addException(userId, dto);
  }

  @Delete('exceptions/:id')
  @ApiOperation({ summary: 'Bỏ một khoảng nghỉ' })
  @ApiOkResponse({ type: AvailabilityDto })
  removeException(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AvailabilityDto> {
    return this.service.removeException(userId, id);
  }
}
