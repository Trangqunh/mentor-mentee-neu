import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/auth.decorators';
import {
  ListNotificationsQueryDto,
  MarkAllReadResultDto,
  MarkReadResultDto,
  NotificationListDto,
  UnreadCountDto,
} from './dto/notification.dto';
import { NotificationsService } from './notifications.service';

/**
 * Hộp thư thông báo của chính người dùng (M-16, UC-32).
 *
 * KHÔNG yêu cầu đã xác thực email: người chưa xác thực vẫn có thể có thông báo từ
 * trước, và chặn ở đây chỉ làm họ mất thông tin mà không ngăn được gì.
 */
@ApiTags('Thông báo')
@ApiBearerAuth()
@Controller('me/notifications')
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách thông báo của tôi (UC-32)',
    description:
      'Mới nhất lên trước, 20 thông báo mỗi trang (BR-80). Kèm số chưa đọc trên ' +
      'toàn hộp thư để giao diện dựng con số ở chuông (BR-77).',
  })
  @ApiOkResponse({ type: NotificationListDto })
  list(
    @CurrentUser('id') userId: string,
    @Query() query: ListNotificationsQueryDto,
  ): Promise<NotificationListDto> {
    return this.service.list(userId, query);
  }

  @Get('unread-count')
  @ApiOperation({
    summary: 'Số thông báo chưa đọc (BR-77)',
    description:
      'Lượt gọi nhẹ dành riêng cho chuông ở đầu trang, để không phải tải cả danh ' +
      'sách chỉ để biết một con số.',
  })
  @ApiOkResponse({ type: UnreadCountDto })
  unreadCount(@CurrentUser('id') userId: string): Promise<UnreadCountDto> {
    return this.service.unreadCount(userId);
  }

  @Post(':id/read')
  @ApiOperation({
    summary: 'Đánh dấu một thông báo là đã đọc (BR-77)',
    description:
      'Gọi khi người dùng mở một thông báo. Gọi lại trên thông báo đã đọc không ' +
      'phải lỗi, và mốc đã đọc lần đầu được giữ nguyên. Trả về số chưa đọc còn ' +
      'lại để cập nhật chuông ngay, khỏi phải gọi thêm một lượt.',
  })
  @ApiCreatedResponse({ type: MarkReadResultDto })
  @ApiNotFoundResponse({ description: 'Không tìm thấy thông báo của bạn' })
  markRead(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MarkReadResultDto> {
    return this.service.markRead(userId, id);
  }

  @Post('read-all')
  @ApiOperation({
    summary: 'Đánh dấu tất cả đã đọc (BR-77)',
    description: 'Trả về số thông báo vừa được đánh dấu, có thể bằng 0.',
  })
  @ApiCreatedResponse({ type: MarkAllReadResultDto })
  markAllRead(
    @CurrentUser('id') userId: string,
  ): Promise<MarkAllReadResultDto> {
    return this.service.markAllRead(userId);
  }
}
