import {
  Controller,
  Delete,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/auth.decorators';
import {
  AVATAR_EXTENSIONS,
  AVATAR_MAX_BYTES,
  AvatarService,
  type UploadedImage,
} from './avatar.service';

/**
 * Ảnh đại diện (BR-11).
 *
 * Không gắn `@RequireVerifiedEmail()`: đổi ảnh của chính mình là việc vô hại,
 * không tạo dữ liệu ảnh hưởng tới người khác như đặt lịch hay gửi đơn. Chỉ cần
 * đăng nhập là đủ.
 */
@ApiTags('Ảnh đại diện')
@ApiBearerAuth()
@Controller('me/avatar')
export class AvatarController {
  constructor(private readonly service: AvatarService) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', {
      // Giữ trong bộ nhớ để kiểm chữ ký nhị phân trước khi ghi ra đĩa. Ảnh tối
      // đa 2 MB nên không đáng lo về bộ nhớ, và tránh được việc tệp lạ đã nằm
      // trên đĩa rồi mới bị phát hiện.
      limits: { fileSize: AVATAR_MAX_BYTES, files: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: `Ảnh ${AVATAR_EXTENSIONS.join(' / ')}, tối đa ${
            AVATAR_MAX_BYTES / 1024 / 1024
          } MB`,
        },
      },
    },
  })
  @ApiOperation({
    summary: 'Tải ảnh đại diện lên',
    description:
      'Định dạng được kiểm bằng chữ ký nhị phân của tệp, không tin phần mở rộng ' +
      'hay Content-Type do client khai. Tải ảnh mới thì ảnh cũ bị xóa khỏi đĩa. ' +
      'Trả về đường dẫn tương đối, giao diện tự ghép với gốc của API.',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        avatarUrl: {
          type: 'string',
          example: '/uploads/avatars/abc-1f2e3d.jpg',
        },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Không phải ảnh, hoặc vượt quá dung lượng cho phép',
  })
  upload(
    @CurrentUser('id') userId: string,
    @UploadedFile() file: UploadedImage | undefined,
  ): Promise<{ avatarUrl: string }> {
    return this.service.replace(userId, file);
  }

  @Delete()
  @ApiOperation({
    summary: 'Xóa ảnh đại diện',
    description:
      'Sau khi xóa, giao diện quay về hiện chữ cái đầu của tên. Ảnh không bắt ' +
      'buộc nên đây là trạng thái hợp lệ (BR-11).',
  })
  @ApiOkResponse({
    schema: {
      type: 'object',
      properties: {
        avatarUrl: { type: 'string', nullable: true, example: null },
      },
    },
  })
  remove(@CurrentUser('id') userId: string): Promise<{ avatarUrl: null }> {
    return this.service.remove(userId);
  }
}
