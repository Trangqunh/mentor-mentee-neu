import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { AUTH_RULES } from '../../config/env.validation';

/** BR-01 · Email luôn được chuẩn hóa về chữ thường và cắt khoảng trắng */
const normalizeEmail = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );

/** BR-02 · Mật khẩu tối thiểu 8 ký tự, phải có cả chữ và số */
const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d).+$/;
const PASSWORD_MESSAGE = 'Mật khẩu phải có cả chữ và số';

export class RegisterDto {
  @ApiProperty({ example: 'nguyenvana@gmail.com' })
  @IsEmail({}, { message: 'Email không đúng định dạng' })
  @MaxLength(255)
  @normalizeEmail()
  email!: string;

  @ApiProperty({
    example: 'MatKhau123',
    minLength: AUTH_RULES.MIN_PASSWORD_LENGTH,
  })
  @IsString()
  @MinLength(AUTH_RULES.MIN_PASSWORD_LENGTH, {
    message: `Mật khẩu phải có ít nhất ${AUTH_RULES.MIN_PASSWORD_LENGTH} ký tự`,
  })
  @MaxLength(72)
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  password!: string;

  @ApiProperty({ example: 'Nguyễn Văn A' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập họ tên' })
  @MaxLength(120)
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value,
  )
  fullName!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'nguyenvana@gmail.com' })
  @IsEmail({}, { message: 'Email không đúng định dạng' })
  @normalizeEmail()
  email!: string;

  @ApiProperty({ example: 'MatKhau123' })
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập mật khẩu' })
  password!: string;
}

export class VerifyEmailDto {
  @ApiProperty({ description: 'Token lấy từ liên kết trong email' })
  @IsString()
  @IsNotEmpty()
  token!: string;
}

export class ResendVerificationDto {
  @ApiProperty({ example: 'nguyenvana@gmail.com' })
  @IsEmail({}, { message: 'Email không đúng định dạng' })
  @normalizeEmail()
  email!: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'nguyenvana@gmail.com' })
  @IsEmail({}, { message: 'Email không đúng định dạng' })
  @normalizeEmail()
  email!: string;
}

export class ResetPasswordDto {
  @ApiProperty({ description: 'Token lấy từ liên kết trong email' })
  @IsString()
  @IsNotEmpty()
  token!: string;

  @ApiProperty({ example: 'MatKhauMoi123' })
  @IsString()
  @MinLength(AUTH_RULES.MIN_PASSWORD_LENGTH, {
    message: `Mật khẩu phải có ít nhất ${AUTH_RULES.MIN_PASSWORD_LENGTH} ký tự`,
  })
  @MaxLength(72)
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  password!: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập mật khẩu hiện tại' })
  currentPassword!: string;

  @ApiProperty({ example: 'MatKhauMoi123' })
  @IsString()
  @MinLength(AUTH_RULES.MIN_PASSWORD_LENGTH, {
    message: `Mật khẩu phải có ít nhất ${AUTH_RULES.MIN_PASSWORD_LENGTH} ký tự`,
  })
  @MaxLength(72)
  @Matches(PASSWORD_PATTERN, { message: PASSWORD_MESSAGE })
  newPassword!: string;
}

// ---------------------------------------------------------------------------
// Kiểu dữ liệu trả về — khai báo để Swagger sinh tài liệu đúng
// ---------------------------------------------------------------------------

export class UserSummaryDto {
  @ApiProperty() id!: string;
  @ApiProperty() email!: string;
  @ApiProperty() fullName!: string;
  @ApiPropertyOptional({ nullable: true }) avatarUrl!: string | null;
  @ApiProperty({ isArray: true, example: ['MENTEE'] }) roles!: string[];
  @ApiProperty({ description: 'Đã xác thực email chưa (BR-03)' })
  emailVerified!: boolean;
}

export class AuthResultDto {
  @ApiProperty({ description: 'Access token, hiệu lực 15 phút (BR-08)' })
  accessToken!: string;

  @ApiProperty({ type: UserSummaryDto })
  user!: UserSummaryDto;
}

export class MessageDto {
  @ApiProperty() message!: string;
}
