import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/auth.decorators';
import {
  MenteeProfileDto,
  UpdateMenteeProfileDto,
} from './dto/mentee-profile.dto';
import { MenteeProfileService } from './mentee-profile.service';

/** Hồ sơ cá nhân của người dùng ở vai trò Mentee (M-03, UC-06) */
@ApiTags('Hồ sơ Mentee')
@ApiBearerAuth()
@Controller('me/profile')
export class MenteeProfileController {
  constructor(private readonly service: MenteeProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Xem hồ sơ Mentee của tôi' })
  @ApiOkResponse({ type: MenteeProfileDto })
  get(@CurrentUser('id') userId: string): Promise<MenteeProfileDto> {
    return this.service.get(userId);
  }

  @Patch()
  @ApiOperation({
    summary: 'Cập nhật hồ sơ Mentee của tôi',
    description:
      'Chỉ gửi những trường muốn đổi. Khóa và chuyên ngành không bắt buộc và ' +
      'không được xác thực (QĐ-08, BR-13).',
  })
  @ApiOkResponse({ type: MenteeProfileDto })
  update(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateMenteeProfileDto,
  ): Promise<MenteeProfileDto> {
    return this.service.update(userId, dto);
  }
}
