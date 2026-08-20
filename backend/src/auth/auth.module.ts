import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { TokenService } from './token.service';

@Module({
  imports: [PassportModule, JwtModule.register({})],
  controllers: [AuthController],
  providers: [AuthService, TokenService, JwtStrategy],
  // AuthService xuất ra cho A-02: Admin gửi được link đặt lại mật khẩu bằng
  // đúng luồng quên mật khẩu mà người dùng tự bấm, thay vì có đường riêng
  exports: [TokenService, AuthService],
})
export class AuthModule {}
