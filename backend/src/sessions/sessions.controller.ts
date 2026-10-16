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
  CancelSessionDto,
  CompleteSessionDto,
  ConfirmSessionDto,
  NoShowSessionDto,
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

  @Post(':id/cancel')
  @ApiOperation({
    summary: 'Hủy buổi hẹn (UC-22)',
    description:
      'Cả Mentee và Mentor đều hủy được, khi buổi đang chờ hoặc đã xác nhận VÀ ' +
      'giờ hẹn chưa trôi qua (BR-48).\n\n' +
      'CÓ HAI MỨC ĐỘ, xem trường `cancelKind` của buổi hẹn:\n' +
      '- `EARLY` (còn ≥ 24 giờ): lý do tối thiểu 10 ký tự (BR-49).\n' +
      '- `LATE` (còn dưới 24 giờ): vẫn hủy được, nhưng lý do tối thiểu 30 ký ' +
      'tự, thông báo gửi bên còn lại nêu rõ là hủy sát giờ, và cờ ' +
      '`isLateCancel` được bật để tính vào cảnh báo BR-51 (BR-48b).\n\n' +
      'Mốc 24 giờ KHÔNG chặn việc hủy — chặn chỉ làm bên còn lại không được ' +
      'báo trước, xem nhật ký thay đổi bản 1.11 của tài liệu nghiệp vụ.\n\n' +
      'Khung giờ trở lại trống ngay (BR-50). Hệ thống KHÔNG hỗ trợ đổi giờ — ' +
      'muốn đổi thì hủy rồi đặt lại (BR-56).',
  })
  @ApiOkResponse({ type: SessionItemDto })
  @ApiBadRequestResponse({
    description:
      'Giờ hẹn đã trôi qua, hoặc lý do quá ngắn (10 ký tự với hủy sớm, 30 với ' +
      'hủy muộn)',
  })
  @ApiNotFoundResponse({ description: 'Không tham gia buổi hẹn này' })
  @ApiConflictResponse({
    description: 'Buổi đã kết thúc, hoặc bên kia vừa hủy trước',
  })
  cancel(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelSessionDto,
  ): Promise<SessionItemDto> {
    return this.service.cancel(userId, id, dto);
  }

  @Post(':id/complete')
  @ApiOperation({
    summary: 'Mentor đánh dấu buổi đã hoàn thành (UC-23)',
    description:
      'Chỉ Mentor, và chỉ sau giờ kết thúc (BR-52). Tăng số buổi hoàn thành của ' +
      'cả hai bên (BR-55). Nếu Mentor không bấm thì sau 48 giờ hệ thống tự ' +
      'chuyển (BR-53). Ghi chú kèm theo là ghi chú RIÊNG, Mentee không thấy (BR-63).',
  })
  @ApiOkResponse({ type: SessionItemDto })
  @ApiBadRequestResponse({ description: 'Buổi chưa kết thúc' })
  @ApiForbiddenResponse({ description: 'Không phải Mentor của buổi này' })
  @ApiConflictResponse({ description: 'Buổi đã được chốt kết quả trước đó' })
  complete(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CompleteSessionDto,
  ): Promise<SessionItemDto> {
    return this.service.complete(userId, id, dto);
  }

  @Post(':id/no-show')
  @ApiOperation({
    summary: 'Mentor đánh dấu vắng mặt (UC-23)',
    description:
      'Chỉ Mentor, chỉ trong 48 giờ sau giờ kết thúc, bắt buộc nêu lý do (BR-54). ' +
      'Buổi vắng mặt KHÔNG được đánh giá và KHÔNG tính vào số buổi hoàn thành.',
  })
  @ApiOkResponse({ type: SessionItemDto })
  @ApiBadRequestResponse({
    description: 'Buổi chưa kết thúc, hoặc lý do quá ngắn',
  })
  @ApiForbiddenResponse({ description: 'Không phải Mentor của buổi này' })
  @ApiConflictResponse({
    description: 'Đã quá 48 giờ nên buổi đã tự thành hoàn thành',
  })
  markNoShow(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: NoShowSessionDto,
  ): Promise<SessionItemDto> {
    return this.service.markNoShow(userId, id, dto);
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
