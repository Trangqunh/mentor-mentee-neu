import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  RequireVerifiedEmail,
} from '../common/decorators/auth.decorators';
import {
  ConfirmSessionDto,
  RejectSessionDto,
  SessionItemDto,
  SessionListDto,
  SessionListQueryDto,
} from './dto/session.dto';
import { SessionsService } from './sessions.service';

/**
 * Lịch hẹn của tôi (M-11) và Mentor phản hồi yêu cầu (M-10).
 *
 * Một trang dùng cho cả hai vai (UC-21): client nói rõ đang xem bằng vai nào qua
 * tham số `role`, vì một người có thể vừa là Mentee vừa là Mentor (BR-02).
 */
@ApiTags('Lịch hẹn')
@ApiBearerAuth()
@RequireVerifiedEmail()
@Controller('me/sessions')
export class SessionsController {
  constructor(private readonly service: SessionsService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách buổi hẹn theo vai trò và tab (UC-21)',
    description:
      'Trả về kèm số buổi ở cả bốn tab để giao diện hiện số nhỏ cạnh tên tab. ' +
      'Mỗi lượt gọi đều cho các yêu cầu quá hạn chuyển sang EXPIRED trước ' +
      '(BR-45), nên danh sách không bao giờ hiện yêu cầu đã hết hạn mà vẫn bấm ' +
      'xác nhận được.',
  })
  @ApiOkResponse({ type: SessionListDto })
  list(
    @CurrentUser('id') userId: string,
    @Query() query: SessionListQueryDto,
  ): Promise<SessionListDto> {
    return this.service.list(userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Chi tiết một buổi hẹn' })
  @ApiOkResponse({ type: SessionItemDto })
  @ApiNotFoundResponse({
    description: 'Không tồn tại, hoặc người gọi không tham gia buổi này',
  })
  detail(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<SessionItemDto> {
    return this.service.detail(userId, id);
  }

  @Post(':id/confirm')
  @ApiOperation({
    summary: 'Mentor xác nhận yêu cầu (UC-17)',
    description:
      'Buổi Online bắt buộc có link họp, buổi Offline bắt buộc có địa điểm ' +
      '(BR-47). Bỏ trống thì hệ thống lấy giá trị mặc định trong hồ sơ Mentor.',
  })
  @ApiOkResponse({ type: SessionItemDto })
  @ApiBadRequestResponse({ description: 'Thiếu link họp hoặc địa điểm' })
  @ApiForbiddenResponse({
    description:
      'Không phải Mentor của buổi này, hoặc tài khoản đang bị tạm ngưng',
  })
  @ApiConflictResponse({
    description:
      'Yêu cầu đã hết hạn, đã bị hủy, hoặc đã được phản hồi trước đó',
  })
  confirm(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmSessionDto,
  ): Promise<SessionItemDto> {
    return this.service.confirm(userId, id, dto);
  }

  @Post(':id/reject')
  @ApiOperation({
    summary: 'Mentor từ chối yêu cầu (UC-18)',
    description:
      'Bắt buộc nêu lý do tối thiểu 10 ký tự (BR-44). Lý do được gửi kèm trong ' +
      'thông báo cho Mentee — bị từ chối mà không biết vì sao là trải nghiệm tệ.',
  })
  @ApiOkResponse({ type: SessionItemDto })
  @ApiBadRequestResponse({ description: 'Lý do quá ngắn' })
  @ApiForbiddenResponse({ description: 'Không phải Mentor của buổi này' })
  @ApiConflictResponse({ description: 'Yêu cầu không còn ở trạng thái chờ' })
  reject(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectSessionDto,
  ): Promise<SessionItemDto> {
    return this.service.reject(userId, id, dto);
  }
}
