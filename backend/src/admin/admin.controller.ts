import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser, Roles } from '../common/decorators/auth.decorators';
import { AdminCatalogService } from './admin-catalog.service';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminMentorsService } from './admin-mentors.service';
import { AdminReviewsService } from './admin-reviews.service';
import { AdminSessionsService } from './admin-sessions.service';
import { AdminUsersService } from './admin-users.service';
import {
  AdminCatalogItemDto,
  AdminDashboardDto,
  AdminMentorDto,
  AdminMentorListDto,
  AdminReasonDto,
  AdminReviewDto,
  AdminReviewListDto,
  AdminSessionDto,
  AdminSessionListDto,
  AdminUserDto,
  AdminUserListDto,
  CatalogKind,
  ListAdminSessionsQueryDto,
  ListMentorsQueryDto,
  ListReviewsQueryDto,
  ListUsersQueryDto,
  LockUserResultDto,
  UpsertCatalogItemDto,
} from './dto/admin.dto';

/**
 * Sáu màn hình quản trị của M-15: A-01, A-02, A-03, A-05, A-06, A-07.
 *
 * Gom vào một tệp controller vì cả sáu chỉ là lớp vỏ mỏng: kiểm vai trò, ép kiểu
 * tham số, gọi service. Tách thành sáu tệp chỉ thêm chỗ phải mở ra đọc (QĐ-15).
 *
 * Mọi lớp ở đây đều mang `@Roles('ADMIN')`, và mọi hành động đổi trạng thái đều
 * nhận `AdminReasonDto` — BR-74 không cho phép ngoại lệ nào bỏ trống lý do.
 */

// ---------------------------------------------------------------------------
// A-01 · Bảng điều khiển
// ---------------------------------------------------------------------------

@ApiTags('Quản trị · Bảng điều khiển')
@Roles('ADMIN')
@Controller('admin/dashboard')
export class AdminDashboardController {
  constructor(private readonly service: AdminDashboardService) {}

  @Get()
  @ApiOperation({
    summary: 'Số liệu tổng hợp cho bảng điều khiển (A-01)',
    description:
      'Gồm hai phần: danh sách việc đang chờ xử lý kèm đường dẫn tới màn hình ' +
      'đã lọc sẵn, và số liệu tình hình chung. Chỉ đọc, không có hành động nào ' +
      'ở đây (QĐ-12). Cảnh báo hủy muộn của BR-51 nằm ở màn hình này vì trước ' +
      'đó nó chỉ hiện rải rác trên từng dòng của A-02 nên thực tế không ai thấy.',
  })
  @ApiOkResponse({ type: AdminDashboardDto })
  get(): Promise<AdminDashboardDto> {
    return this.service.get();
  }
}

// ---------------------------------------------------------------------------
// A-02 · Quản lý người dùng
// ---------------------------------------------------------------------------

@ApiTags('Quản trị · Người dùng')
@Roles('ADMIN')
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly service: AdminUsersService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách người dùng (A-02)',
    description:
      'Tìm theo tên hoặc email, lọc theo vai trò và trạng thái tài khoản. Mỗi ' +
      'dòng kèm số buổi đã tham gia ở cả hai vai và vết khóa tài khoản nếu có.',
  })
  @ApiOkResponse({ type: AdminUserListDto })
  list(
    @CurrentUser('id') adminId: string,
    @Query() query: ListUsersQueryDto,
  ): Promise<AdminUserListDto> {
    return this.service.list(adminId, query);
  }

  @Post(':id/lock')
  @ApiOperation({
    summary: 'Khóa tài khoản (BR-70)',
    description:
      'Bắt buộc nêu lý do. Kéo theo: thu hồi toàn bộ phiên đăng nhập, hủy mọi ' +
      'buổi hẹn trong tương lai ở cả hai vai kèm thông báo cho bên còn lại, và ' +
      'hồ sơ Mentor biến khỏi tìm kiếm. Trả về số buổi đã bị hủy.',
  })
  @ApiCreatedResponse({ type: LockUserResultDto })
  @ApiForbiddenResponse({
    description: 'Tự khóa chính mình (BR-10), hoặc khóa một Quản trị viên khác',
  })
  @ApiConflictResponse({ description: 'Tài khoản đã bị khóa trước đó' })
  lock(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminReasonDto,
  ): Promise<LockUserResultDto> {
    return this.service.lock(adminId, id, dto);
  }

  @Post(':id/unlock')
  @ApiOperation({
    summary: 'Mở khóa tài khoản',
    description:
      'Các buổi hẹn đã bị hủy lúc khóa không được phục hồi — khung giờ có thể đã ' +
      'có người khác đặt. Người dùng đặt lại là cách duy nhất đúng.',
  })
  @ApiCreatedResponse({ type: AdminUserDto })
  @ApiConflictResponse({ description: 'Tài khoản đang hoạt động bình thường' })
  unlock(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AdminUserDto> {
    return this.service.unlock(adminId, id);
  }

  @Post(':id/send-password-reset')
  @ApiOperation({
    summary: 'Gửi link đặt lại mật khẩu cho người dùng',
    description:
      'BR-73 · Admin không xem và không đổi mật khẩu của ai. Việc duy nhất làm ' +
      'được là kích hoạt đúng luồng quên mật khẩu; link đi vào email của người ' +
      'dùng, Admin không thấy nội dung link.',
  })
  @ApiCreatedResponse({ schema: { example: { message: 'Đã gửi link…' } } })
  @ApiNotFoundResponse({ description: 'Không tìm thấy người dùng' })
  sendPasswordReset(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ message: string }> {
    return this.service.sendPasswordReset(id);
  }
}

// ---------------------------------------------------------------------------
// A-03 · Quản lý Mentor
// ---------------------------------------------------------------------------

@ApiTags('Quản trị · Mentor')
@Roles('ADMIN')
@Controller('admin/mentors')
export class AdminMentorsController {
  constructor(private readonly service: AdminMentorsService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách Mentor (A-03)',
    description:
      'Lọc theo trạng thái hồ sơ, loại Mentor và điểm tối thiểu. Mỗi dòng kèm số ' +
      'buổi đang chờ hoặc đã xác nhận, để cân nhắc trước khi tạm ngưng hay thu hồi.',
  })
  @ApiOkResponse({ type: AdminMentorListDto })
  list(@Query() query: ListMentorsQueryDto): Promise<AdminMentorListDto> {
    return this.service.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Chi tiết trạng thái một Mentor' })
  @ApiOkResponse({ type: AdminMentorDto })
  @ApiNotFoundResponse({ description: 'Không tìm thấy hồ sơ Mentor' })
  get(@Param('id', ParseUUIDPipe) id: string): Promise<AdminMentorDto> {
    return this.service.get(id);
  }

  @Post(':id/suspend')
  @ApiOperation({
    summary: 'Tạm ngưng Mentor (BR-71)',
    description:
      'Mentor biến khỏi tìm kiếm và không nhận yêu cầu mới, nhưng các buổi đã ' +
      'xác nhận VẪN GIỮ NGUYÊN — cam kết đã có với Mentee phải được tôn trọng. ' +
      'Trạng thái này có thể kích hoạt lại.',
  })
  @ApiCreatedResponse({ type: AdminMentorDto })
  @ApiConflictResponse({
    description: 'Mentor không ở trạng thái đang hoạt động',
  })
  suspend(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminReasonDto,
  ): Promise<AdminMentorDto> {
    return this.service.suspend(adminId, id, dto);
  }

  @Post(':id/activate')
  @ApiOperation({ summary: 'Kích hoạt lại Mentor đang bị tạm ngưng' })
  @ApiCreatedResponse({ type: AdminMentorDto })
  @ApiConflictResponse({ description: 'Mentor không ở trạng thái tạm ngưng' })
  activate(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AdminMentorDto> {
    return this.service.activate(adminId, id);
  }

  @Post(':id/revoke')
  @ApiOperation({
    summary: 'Thu hồi vai trò Mentor',
    description:
      'Trạng thái CUỐI, không quay lại được. Bỏ vai trò MENTOR khỏi tài khoản và ' +
      'hủy mọi buổi trong tương lai kèm thông báo cho Mentee. Vai trò MENTEE giữ ' +
      'nguyên: người này vẫn đặt lịch với Mentor khác được.',
  })
  @ApiCreatedResponse({ type: AdminMentorDto })
  @ApiConflictResponse({ description: 'Vai trò đã bị thu hồi trước đó' })
  revoke(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminReasonDto,
  ): Promise<AdminMentorDto> {
    return this.service.revoke(adminId, id, dto);
  }
}

// ---------------------------------------------------------------------------
// A-05 · Quản lý đánh giá
// ---------------------------------------------------------------------------

@ApiTags('Quản trị · Đánh giá')
@Roles('ADMIN')
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly service: AdminReviewsService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách đánh giá (A-05)',
    description:
      'Lọc theo số sao, theo Mentor, và theo việc đang bị ẩn hay đang hiện. Kèm ' +
      'tổng số đánh giá đang bị ẩn trên toàn hệ thống.',
  })
  @ApiOkResponse({ type: AdminReviewListDto })
  list(@Query() query: ListReviewsQueryDto): Promise<AdminReviewListDto> {
    return this.service.list(query);
  }

  @Post(':id/hide')
  @ApiOperation({
    summary: 'Ẩn đánh giá (BR-61, BR-62)',
    description:
      'Ẩn mềm, giữ bản gốc để đối chiếu nếu có tranh chấp; chủ đánh giá vẫn thấy ' +
      'đánh giá của mình kèm nhãn đã bị ẩn. Điểm trung bình của Mentor được tính ' +
      'lại ngay trong cùng giao dịch.',
  })
  @ApiCreatedResponse({ type: AdminReviewDto })
  @ApiConflictResponse({ description: 'Đánh giá đã bị ẩn trước đó' })
  hide(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminReasonDto,
  ): Promise<AdminReviewDto> {
    return this.service.hide(adminId, id, dto);
  }

  @Post(':id/unhide')
  @ApiOperation({
    summary: 'Hiện lại đánh giá đã bị ẩn',
    description:
      'Điểm trung bình của Mentor được tính lại trong cùng giao dịch.',
  })
  @ApiCreatedResponse({ type: AdminReviewDto })
  @ApiConflictResponse({ description: 'Đánh giá đang hiện bình thường' })
  unhide(@Param('id', ParseUUIDPipe) id: string): Promise<AdminReviewDto> {
    return this.service.unhide(id);
  }
}

// ---------------------------------------------------------------------------
// A-06 · Theo dõi buổi mentoring
// ---------------------------------------------------------------------------

@ApiTags('Quản trị · Buổi mentoring')
@Roles('ADMIN')
@Controller('admin/sessions')
export class AdminSessionsController {
  constructor(private readonly service: AdminSessionsService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách buổi mentoring toàn hệ thống (A-06)',
    description:
      'Lọc theo trạng thái, theo Mentor và theo khoảng ngày (giờ Việt Nam). Kèm ' +
      'số buổi theo từng trạng thái trên toàn hệ thống. Không trả về mục tiêu, ' +
      'nội dung cần hỗ trợ hay lời nhắn của Mentee — Admin theo dõi hoạt động, ' +
      'không đọc nội dung riêng giữa hai người.',
  })
  @ApiOkResponse({ type: AdminSessionListDto })
  list(
    @Query() query: ListAdminSessionsQueryDto,
  ): Promise<AdminSessionListDto> {
    return this.service.list(query);
  }

  @Post(':id/cancel')
  @ApiOperation({
    summary: 'Hủy buổi mentoring khi có vi phạm (BR-72)',
    description:
      'Bắt buộc nêu lý do. KHÔNG áp điều kiện còn 24 giờ như khi hai bên tự hủy — ' +
      'vi phạm có thể bị phát hiện sát giờ hẹn, mà lúc đó mới là lúc cần hủy nhất. ' +
      'Thông báo cho cả hai bên.',
  })
  @ApiCreatedResponse({ type: AdminSessionDto })
  @ApiNotFoundResponse({ description: 'Không tìm thấy buổi hẹn' })
  @ApiConflictResponse({ description: 'Buổi hẹn đã kết thúc hoặc đã bị hủy' })
  cancel(
    @CurrentUser('id') adminId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminReasonDto,
  ): Promise<AdminSessionDto> {
    return this.service.cancel(adminId, id, dto);
  }
}

// ---------------------------------------------------------------------------
// A-07 · Quản lý danh mục
// ---------------------------------------------------------------------------

@ApiTags('Quản trị · Danh mục')
@Roles('ADMIN')
@ApiParam({
  name: 'kind',
  enum: CatalogKind,
  description: 'Loại danh mục: lĩnh vực, kỹ năng hoặc chuyên ngành',
})
@Controller('admin/catalog/:kind')
export class AdminCatalogController {
  constructor(private readonly service: AdminCatalogService) {}

  @Get()
  @ApiOperation({
    summary: 'Danh sách một loại danh mục, gồm cả mục đã ngưng dùng (A-07)',
    description:
      'Khác `GET /catalog` công khai (chỉ trả mục đang dùng): Admin cần thấy mục ' +
      'đã ngưng để bật lại được. Mỗi mục kèm số hồ sơ đang chọn nó.',
  })
  @ApiOkResponse({ type: AdminCatalogItemDto, isArray: true })
  list(
    @Param('kind', new ParseEnumPipe(CatalogKind)) kind: CatalogKind,
  ): Promise<AdminCatalogItemDto[]> {
    return this.service.list(kind);
  }

  @Post()
  @ApiOperation({
    summary: 'Thêm mục mới',
    description: 'Mã tra cứu (slug) tự sinh từ tên, không dấu.',
  })
  @ApiCreatedResponse({ type: AdminCatalogItemDto })
  @ApiConflictResponse({ description: 'Đã có mục cùng tên' })
  create(
    @Param('kind', new ParseEnumPipe(CatalogKind)) kind: CatalogKind,
    @Body() dto: UpsertCatalogItemDto,
  ): Promise<AdminCatalogItemDto> {
    return this.service.create(kind, dto);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Sửa tên, thứ tự hiển thị, hoặc ngưng/bật sử dụng (BR-18, BR-19)',
    description:
      'Ngưng sử dụng không bị chặn dù mục đang được dùng: hồ sơ đã chọn vẫn giữ ' +
      'nguyên, chỉ là mục đó không còn hiện để chọn mới và không hiện trong bộ ' +
      'lọc. Mã tra cứu giữ nguyên khi đổi tên.',
  })
  @ApiOkResponse({ type: AdminCatalogItemDto })
  @ApiNotFoundResponse({ description: 'Không tìm thấy mục' })
  @ApiConflictResponse({ description: 'Trùng tên với mục khác' })
  update(
    @Param('kind', new ParseEnumPipe(CatalogKind)) kind: CatalogKind,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpsertCatalogItemDto,
  ): Promise<AdminCatalogItemDto> {
    return this.service.update(kind, id, dto);
  }

  @Delete(':id')
  @ApiOperation({
    summary: 'Xóa mục chưa ai dùng',
    description:
      'Chỉ mở khi số hồ sơ đang chọn bằng 0, để sửa được mục vừa tạo sai chính ' +
      'tả. Mục đang được dùng thì phải ngưng sử dụng, không xóa (BR-18).',
  })
  @ApiOkResponse({ schema: { example: { message: 'Đã xóa lĩnh vực "…".' } } })
  @ApiNotFoundResponse({ description: 'Không tìm thấy mục' })
  @ApiConflictResponse({ description: 'Mục đang được hồ sơ khác sử dụng' })
  remove(
    @Param('kind', new ParseEnumPipe(CatalogKind)) kind: CatalogKind,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<{ message: string }> {
    return this.service.remove(kind, id);
  }
}
