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
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  RequireVerifiedEmail,
  Roles,
} from '../common/decorators/auth.decorators';
import { ApplicationsService } from './applications.service';
import {
  ApplicationDto,
  ApplicationListDto,
  ListApplicationsQueryDto,
  MyApplicationStateDto,
  RejectApplicationDto,
  SubmitApplicationDto,
} from './dto/application.dto';

/**
 * Đăng ký làm Mentor (M-14, UC-26).
 *
 * Endpoint xem trạng thái KHÔNG yêu cầu đã xác thực email, vì chính nó là chỗ
 * cho người dùng biết mình còn thiếu gì — kể cả việc chưa xác thực email. Chặn ở
 * đây thì người dùng chỉ thấy lỗi mà không biết phải làm gì.
 */
@ApiTags('Đăng ký làm Mentor')
@ApiBearerAuth()
@Controller('me/mentor-application')
export class MyApplicationController {
  constructor(private readonly service: ApplicationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Trạng thái đăng ký làm Mentor của tôi (UC-26 bước 2)',
    description:
      'Trả về checklist 7 điều kiện của BR-14, đơn gần nhất, và lý do cụ thể nếu ' +
      'chưa gửi được. Giao diện mở nút Gửi đơn dựa trên cùng phép kiểm tra mà ' +
      'server dùng để chặn, nên không có cảnh nút bấm được mà server từ chối.',
  })
  @ApiOkResponse({ type: MyApplicationStateDto })
  myState(@CurrentUser('id') userId: string): Promise<MyApplicationStateDto> {
    return this.service.myState(userId);
  }

  @Post()
  @RequireVerifiedEmail()
  @ApiOperation({
    summary: 'Gửi đơn đăng ký làm Mentor (UC-26)',
    description:
      'Chỉ gửi được khi hồ sơ thỏa toàn bộ BR-14 (BR-65), chưa có đơn nào đang ' +
      'chờ (BR-64), chưa là Mentor (BR-69), và đã qua 24 giờ nếu từng bị từ chối ' +
      '(BR-67). Đơn lưu bản chụp hồ sơ dạng JSON tại thời điểm gửi (BR-66).',
  })
  @ApiCreatedResponse({ type: ApplicationDto })
  @ApiBadRequestResponse({ description: 'Hồ sơ chưa đủ điều kiện theo BR-14' })
  @ApiConflictResponse({
    description: 'Đã có đơn đang chờ, hoặc chưa đến ngày được nộp lại',
  })
  submit(
    @CurrentUser('id') userId: string,
    @Body() dto: SubmitApplicationDto,
  ): Promise<ApplicationDto> {
    return this.service.submit(userId, dto);
  }
}

/**
 * Admin xét đơn (M-14, UC-27). Màn hình A-04 hoàn chỉnh thuộc M-15.
 *
 * Theo QĐ-12, Admin có quyền trên TRẠNG THÁI chứ không có quyền trên nội dung:
 * duyệt hoặc từ chối đơn thì được, sửa hồ sơ của người dùng thì không.
 */
@ApiTags('Quản trị · Đơn đăng ký Mentor')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/mentor-applications')
export class AdminApplicationsController {
  constructor(private readonly service: ApplicationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách đơn theo trạng thái (UC-27 bước 7)',
    description:
      'Mặc định lấy đơn đang chờ, xếp đơn chờ lâu nhất lên trước. Mỗi đơn kèm ' +
      'bản chụp hồ sơ lúc gửi, ngày tham gia, số buổi đã tham gia với vai trò ' +
      'Mentee, và cờ báo hồ sơ đã đổi sau khi gửi đơn.',
  })
  @ApiOkResponse({ type: ApplicationListDto })
  list(@Query() query: ListApplicationsQueryDto): Promise<ApplicationListDto> {
    return this.service.list(query);
  }

  @Post(':id/approve')
  @ApiOperation({
    summary: 'Duyệt đơn (UC-27, BR-68)',
    description:
      'Cấp vai trò MENTOR, đưa hồ sơ Mentor sang trạng thái ACTIVE, ghi người ' +
      'duyệt và thời điểm duyệt — tất cả trong một giao dịch. Thông báo cho ' +
      'người dùng kèm hướng dẫn bước tiếp theo là khai lịch nhận hẹn.',
  })
  @ApiCreatedResponse({ type: ApplicationDto })
  @ApiNotFoundResponse({ description: 'Không tìm thấy đơn' })
  @ApiConflictResponse({ description: 'Đơn đã được xét trước đó' })
  approve(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ApplicationDto> {
    return this.service.approve(adminId, id);
  }

  @Post(':id/reject')
  @ApiOperation({
    summary: 'Từ chối đơn (UC-27, BR-67)',
    description:
      'Bắt buộc nêu lý do. Hồ sơ Mentor quay về DRAFT để người dùng bổ sung. ' +
      'Người bị từ chối được nộp lại sau 24 giờ, mốc này ghi vào đơn và gửi kèm ' +
      'trong thông báo (kèm cả giờ, không chỉ ngày).',
  })
  @ApiCreatedResponse({ type: ApplicationDto })
  @ApiBadRequestResponse({ description: 'Thiếu lý do từ chối' })
  @ApiConflictResponse({ description: 'Đơn đã được xét trước đó' })
  reject(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectApplicationDto,
  ): Promise<ApplicationDto> {
    return this.service.reject(adminId, id, dto);
  }
}
