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
import {
  MentorProfileDto,
  UpdateMentorProfileDto,
  UpsertExperienceDto,
  UpsertTopicDto,
} from './dto/mentor-profile.dto';
import { MentorProfileService } from './mentor-profile.service';

/**
 * Hồ sơ Mentor của chính người dùng (M-04, UC-07 … UC-09).
 *
 * KHÔNG yêu cầu vai trò MENTOR: theo BR-14, người dùng phải khai xong hồ sơ
 * Mentor rồi mới được gửi đơn xin làm Mentor. Nên Mentee cũng vào được đây để
 * dựng hồ sơ ở trạng thái DRAFT.
 *
 * Mọi thao tác đều trả về hồ sơ đầy đủ sau khi cập nhật, để frontend không phải
 * gọi thêm một lượt nữa.
 */
@ApiTags('Hồ sơ Mentor')
@ApiBearerAuth()
@Controller('me/mentor-profile')
export class MentorProfileController {
  constructor(private readonly service: MentorProfileService) {}

  @Get()
  @ApiOperation({
    summary: 'Xem hồ sơ Mentor của tôi',
    description:
      'Chưa khai thì trả về khung rỗng với exists = false, không tạo bản ghi.',
  })
  @ApiOkResponse({ type: MentorProfileDto })
  get(@CurrentUser('id') userId: string): Promise<MentorProfileDto> {
    return this.service.get(userId);
  }

  @Patch()
  @ApiOperation({ summary: 'Cập nhật thông tin chung, lĩnh vực và kỹ năng' })
  @ApiOkResponse({ type: MentorProfileDto })
  update(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateMentorProfileDto,
  ): Promise<MentorProfileDto> {
    return this.service.update(userId, dto);
  }

  // --- Kinh nghiệm ---------------------------------------------------------

  @Post('experiences')
  @ApiOperation({
    summary: 'Thêm một kinh nghiệm học tập / làm việc / thực tập',
  })
  @ApiOkResponse({ type: MentorProfileDto })
  addExperience(
    @CurrentUser('id') userId: string,
    @Body() dto: UpsertExperienceDto,
  ): Promise<MentorProfileDto> {
    return this.service.addExperience(userId, dto);
  }

  @Patch('experiences/:id')
  @ApiOperation({ summary: 'Sửa một kinh nghiệm' })
  @ApiOkResponse({ type: MentorProfileDto })
  updateExperience(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertExperienceDto,
  ): Promise<MentorProfileDto> {
    return this.service.updateExperience(userId, id, dto);
  }

  @Delete('experiences/:id')
  @ApiOperation({ summary: 'Xóa một kinh nghiệm' })
  @ApiOkResponse({ type: MentorProfileDto })
  removeExperience(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MentorProfileDto> {
    return this.service.removeExperience(userId, id);
  }

  // --- Chủ đề có thể hỗ trợ -----------------------------------------------

  @Post('topics')
  @ApiOperation({
    summary: 'Thêm một chủ đề có thể hỗ trợ',
    description: 'Tối đa 10 chủ đề mỗi Mentor (BR-16).',
  })
  @ApiOkResponse({ type: MentorProfileDto })
  addTopic(
    @CurrentUser('id') userId: string,
    @Body() dto: UpsertTopicDto,
  ): Promise<MentorProfileDto> {
    return this.service.addTopic(userId, dto);
  }

  @Patch('topics/:id')
  @ApiOperation({ summary: 'Sửa một chủ đề' })
  @ApiOkResponse({ type: MentorProfileDto })
  updateTopic(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertTopicDto,
  ): Promise<MentorProfileDto> {
    return this.service.updateTopic(userId, id, dto);
  }

  @Delete('topics/:id')
  @ApiOperation({
    summary: 'Xóa một chủ đề',
    description:
      'Chủ đề đã được dùng trong buổi hẹn sẽ được ẩn đi thay vì xóa cứng, để ' +
      'không làm hỏng lịch sử.',
  })
  @ApiOkResponse({ type: MentorProfileDto })
  removeTopic(
    @CurrentUser('id') userId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<MentorProfileDto> {
    return this.service.removeTopic(userId, id);
  }
}
