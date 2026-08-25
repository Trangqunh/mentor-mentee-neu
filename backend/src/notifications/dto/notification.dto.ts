import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';
import { NotificationType } from '../../generated/prisma/enums';

/** BR-80 · Mọi danh sách trong hệ thống phân trang 20 bản ghi mỗi trang */
export const NOTIFICATION_PAGE_SIZE = 20;

export class ListNotificationsQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: 'true = chỉ lấy thông báo chưa đọc',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean({ message: 'Giá trị lọc trạng thái đã đọc không hợp lệ' })
  unreadOnly?: boolean;
}

export class NotificationDto {
  @ApiProperty() id!: string;

  @ApiProperty({
    enum: NotificationType,
    description:
      'Một trong 7 mốc của BR-75. Giao diện chọn biểu tượng theo giá trị này, ' +
      'không dựa vào nội dung tiêu đề',
  })
  type!: NotificationType;

  @ApiProperty() title!: string;
  @ApiProperty({ nullable: true }) body!: string | null;

  @ApiProperty({
    nullable: true,
    description:
      'Đường dẫn nội bộ, bấm vào là tới đúng chỗ. Ví dụ /me/sessions/<id>',
  })
  linkUrl!: string | null;

  @ApiProperty({ description: 'Đã đọc chưa (BR-77)' }) isRead!: boolean;
  @ApiProperty({ nullable: true }) readAt!: string | null;
  @ApiProperty() createdAt!: string;
}

export class NotificationListDto {
  @ApiProperty({ type: NotificationDto, isArray: true })
  items!: NotificationDto[];

  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() pageSize!: number;
  @ApiProperty() totalPages!: number;

  @ApiProperty({
    description:
      'Số thông báo chưa đọc trên TOÀN bộ hộp thư, không phụ thuộc bộ lọc hay ' +
      'trang đang xem. Đây là con số cho chuông ở đầu trang (BR-77)',
  })
  unreadCount!: number;
}

export class UnreadCountDto {
  @ApiProperty({ example: 3 }) unreadCount!: number;
}

export class MarkReadResultDto {
  @ApiProperty({ type: NotificationDto }) notification!: NotificationDto;

  @ApiProperty({ description: 'Số chưa đọc còn lại, để cập nhật chuông ngay' })
  unreadCount!: number;
}

export class MarkAllReadResultDto {
  @ApiProperty({ description: 'Số thông báo vừa được đánh dấu đã đọc' })
  markedCount!: number;

  @ApiProperty({ example: 0 }) unreadCount!: number;
}
