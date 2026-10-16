import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  CurrentUser,
  type AuthUser,
} from '../common/decorators/auth.decorators';
import { MenteeProfileForViewerDto } from './dto/mentee-profile.dto';
import { MenteeProfileService } from './mentee-profile.service';

/**
 * Xem hồ sơ của một Mentee (UC-06b, BR-13b).
 *
 * VÌ SAO TÁCH KHỎI `MenteeProfileController`: controller kia là `me/profile` —
 * mọi thứ trong đó lấy mã người dùng từ token và không nhận mã từ đường dẫn.
 * Trộn một endpoint có `:id` vào đó thì ranh giới "chỉ chính chủ" của nó không
 * còn đọc được bằng mắt nữa, mà đó đúng là thứ cần nhìn ra ngay khi đọc code
 * phân quyền.
 *
 * KHÔNG phải endpoint công khai, khác hẳn `GET /mentors/:id`. Mentor công khai
 * hồ sơ là để được tìm thấy; Mentee thì không có nhu cầu đó. Phép kiểm quyền
 * nằm trong {@link MenteeProfileService.getForViewer}.
 */
@ApiTags('Hồ sơ Mentee')
@ApiBearerAuth()
@Controller('mentees')
export class MenteeViewController {
  constructor(private readonly service: MenteeProfileService) {}

  @Get(':id')
  @ApiOperation({
    summary: 'Xem hồ sơ một Mentee (UC-06b)',
    description:
      'Chỉ hai nhóm xem được (BR-13b):\n' +
      '- **Quản trị viên**: xem được bất kỳ ai, chỉ đọc.\n' +
      '- **Mentor đã có buổi hẹn với Mentee này**: xem được kể cả khi buổi còn ' +
      'ở trạng thái Chờ xác nhận — đó chính là lúc Mentor cần thông tin để ' +
      'quyết định có nhận buổi hay không.\n\n' +
      'Trả về kèm **email** của Mentee để hai bên liên lạc được trực tiếp khi ' +
      'có việc gấp. KHÔNG trả về mức hoàn thiện hồ sơ — đó là lời nhắc dành ' +
      'riêng cho chính chủ.',
  })
  @ApiOkResponse({ type: MenteeProfileForViewerDto })
  @ApiForbiddenResponse({
    description:
      'Không phải Quản trị viên, và chưa từng có buổi hẹn với Mentee này',
  })
  @ApiNotFoundResponse({ description: 'Không tìm thấy người dùng' })
  get(
    @CurrentUser() viewer: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MenteeProfileForViewerDto> {
    return this.service.getForViewer(viewer, id);
  }
}
