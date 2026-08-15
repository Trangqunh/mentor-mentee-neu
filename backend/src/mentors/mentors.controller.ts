import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SlotDayDto, SlotRangeDto } from '../availability/dto/availability.dto';
import { Public } from '../common/decorators/auth.decorators';
import {
  ListReviewsDto,
  MentorDetailDto,
  ReviewListDto,
} from './dto/mentor-detail.dto';
import {
  MentorSearchResultDto,
  SearchMentorsDto,
} from './dto/search-mentors.dto';
import { MentorsService } from './mentors.service';

/**
 * Danh sách và hồ sơ công khai của Mentor (M-06, M-07).
 *
 * Toàn bộ công khai, không cần đăng nhập — Mentee cần xem được Mentor trước khi
 * quyết định có tạo tài khoản hay không (ngoại lệ E4 của UC-11).
 */
@ApiTags('Mentor')
@Controller('mentors')
export class MentorsController {
  constructor(private readonly service: MentorsService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Tìm kiếm và lọc Mentor (M-06, UC-11)',
    description:
      'Chỉ trả về Mentor có hồ sơ ACTIVE, tài khoản ACTIVE và đã xác thực email ' +
      '(BR-20). Sắp xếp mặc định theo điểm đánh giá giảm dần (BR-21), ' +
      '20 mentor mỗi trang (BR-22).',
  })
  @ApiOkResponse({ type: MentorSearchResultDto })
  search(@Query() dto: SearchMentorsDto): Promise<MentorSearchResultDto> {
    return this.service.search(dto);
  }

  @Public()
  @Get(':id')
  @ApiOperation({
    summary: 'Xem hồ sơ chi tiết một Mentor (M-07, UC-12)',
    description:
      'Trả về hồ sơ, kinh nghiệm, chủ đề hỗ trợ, điều kiện đặt lịch và 5 đánh ' +
      'giá mới nhất. Mentor chưa được duyệt hoặc đang bị tạm ngưng trả về 404.',
  })
  @ApiOkResponse({ type: MentorDetailDto })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<MentorDetailDto> {
    return this.service.findOne(id);
  }

  @Public()
  @Get(':id/slots')
  @ApiOperation({
    summary: 'Lịch trống của một Mentor (UC-16 bước 2)',
    description:
      'Trả về các buổi đặt được, nhóm theo ngày, giờ Việt Nam. Mặc định 14 ' +
      'ngày kể từ hôm nay, xa nhất 4 tuần (BR-29). Slot đã có người đặt hoặc ' +
      'cách hiện tại dưới 12 giờ (BR-28) vẫn trả về kèm available = false để ' +
      'giao diện hiện dạng gạch mờ.',
  })
  @ApiOkResponse({ type: SlotDayDto, isArray: true })
  slots(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() range: SlotRangeDto,
  ): Promise<SlotDayDto[]> {
    // Endpoint công khai nên không biết người xem là ai. Lượt giữ chỗ của chính
    // mentee được giao diện tự xử lý ở wizard đặt lịch (BR-36c).
    return this.service.slots(id, range.from, range.to);
  }

  @Public()
  @Get(':id/reviews')
  @ApiOperation({
    summary: 'Danh sách đánh giá của một Mentor (UC-13)',
    description: 'Đánh giá bị quản trị viên ẩn không xuất hiện ở đây (BR-61).',
  })
  @ApiOkResponse({ type: ReviewListDto })
  reviews(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() dto: ListReviewsDto,
  ): Promise<ReviewListDto> {
    return this.service.reviews(id, dto.page ?? 1);
  }
}
