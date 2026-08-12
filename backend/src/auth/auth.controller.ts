import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import {
  CurrentUser,
  Public,
  type AuthUser,
} from '../common/decorators/auth.decorators';
import { AuthService } from './auth.service';
import {
  AuthResultDto,
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  MessageDto,
  RegisterDto,
  ResendVerificationDto,
  ResetPasswordDto,
  UserSummaryDto,
  VerifyEmailDto,
} from './dto/auth.dto';

/** Tên cookie chứa refresh token */
const REFRESH_COOKIE = 'neu_mentor_rt';

@ApiTags('Xác thực')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  // -------------------------------------------------------------------------

  @Public()
  @Post('register')
  @ApiOperation({
    summary: 'Đăng ký tài khoản (UC-01)',
    description:
      'Tạo tài khoản mới với vai trò MENTEE và gửi email xác thực. ' +
      'Chưa cấu hình SMTP thì liên kết xác thực được in ra terminal của backend.',
  })
  @ApiOkResponse({ type: AuthResultDto })
  async register(
    @Body() dto: RegisterDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResultDto> {
    const result = await this.auth.register(dto, req.headers['user-agent']);
    this.setRefreshCookie(res, result.refreshToken);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng nhập (UC-03)' })
  @ApiOkResponse({ type: AuthResultDto })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResultDto> {
    const result = await this.auth.login(dto, req.headers['user-agent']);
    this.setRefreshCookie(res, result.refreshToken);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Làm mới phiên đăng nhập (BR-08)',
    description:
      'Đọc refresh token từ cookie httpOnly, thu hồi token cũ và phát token mới.',
  })
  @ApiOkResponse({ type: AuthResultDto })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<AuthResultDto> {
    const raw = this.readRefreshCookie(req);
    if (!raw) {
      throw new UnauthorizedException('Không tìm thấy phiên đăng nhập');
    }
    const result = await this.auth.refresh(raw, req.headers['user-agent']);
    this.setRefreshCookie(res, result.refreshToken);
    return { accessToken: result.accessToken, user: result.user };
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đăng xuất' })
  @ApiOkResponse({ type: MessageDto })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MessageDto> {
    const result = await this.auth.logout(this.readRefreshCookie(req));
    this.clearRefreshCookie(res);
    return result;
  }

  // -------------------------------------------------------------------------

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Xác thực email (UC-02, BR-03)' })
  @ApiBody({ type: VerifyEmailDto })
  @ApiOkResponse({ type: MessageDto })
  verifyEmail(@Body() dto: VerifyEmailDto): Promise<MessageDto> {
    return this.auth.verifyEmail(dto.token);
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Gửi lại email xác thực' })
  @ApiOkResponse({ type: MessageDto })
  resendVerification(@Body() dto: ResendVerificationDto): Promise<MessageDto> {
    return this.auth.resendVerification(dto.email);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Quên mật khẩu (UC-04)',
    description:
      'Luôn trả về cùng một thông báo dù email có tồn tại hay không, ' +
      'để không tiết lộ danh sách tài khoản trong hệ thống.',
  })
  @ApiOkResponse({ type: MessageDto })
  forgotPassword(@Body() dto: ForgotPasswordDto): Promise<MessageDto> {
    return this.auth.forgotPassword(dto.email);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Đặt lại mật khẩu bằng token trong email (BR-04)' })
  @ApiOkResponse({ type: MessageDto })
  resetPassword(@Body() dto: ResetPasswordDto): Promise<MessageDto> {
    return this.auth.resetPassword(dto.token, dto.password);
  }

  // -------------------------------------------------------------------------

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Thông tin người dùng đang đăng nhập' })
  @ApiOkResponse({ type: UserSummaryDto })
  me(@CurrentUser() user: AuthUser): UserSummaryDto {
    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      avatarUrl: null,
      roles: user.roles,
      emailVerified: user.emailVerified,
    };
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đổi mật khẩu (UC-05)' })
  @ApiOkResponse({ type: MessageDto })
  async changePassword(
    @CurrentUser('id') userId: string,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<MessageDto> {
    const result = await this.auth.changePassword(userId, dto);
    this.clearRefreshCookie(res);
    return result;
  }

  // -------------------------------------------------------------------------
  // Quản lý cookie chứa refresh token
  //
  // Đặt trong cookie httoOnly thay vì localStorage: mã JavaScript trên trang
  // không đọc được cookie này, nên nếu có lỗ hổng XSS thì kẻ tấn công vẫn không
  // lấy được refresh token.
  // -------------------------------------------------------------------------

  private setRefreshCookie(res: Response, token: string): void {
    const isProduction = this.config.get<string>('NODE_ENV') === 'production';
    res.cookie(REFRESH_COOKIE, token, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      path: '/api/auth',
      maxAge: 7 * 24 * 3600 * 1000,
    });
  }

  private clearRefreshCookie(res: Response): void {
    res.clearCookie(REFRESH_COOKIE, { path: '/api/auth' });
  }

  private readRefreshCookie(req: Request): string | undefined {
    const cookies: unknown = (req as Request & { cookies?: unknown }).cookies;
    if (cookies === null || typeof cookies !== 'object') return undefined;
    const value = (cookies as Record<string, unknown>)[REFRESH_COOKIE];
    return typeof value === 'string' ? value : undefined;
  }
}
