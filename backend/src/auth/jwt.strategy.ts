import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AuthUser } from '../common/decorators/auth.decorators';
import { PrismaService } from '../prisma/prisma.service';
import type { AccessTokenPayload } from './token.service';

/**
 * Kiểm tra access token và nạp lại thông tin người dùng từ database.
 *
 * VÌ SAO ĐỌC LẠI DATABASE thay vì tin hoàn toàn vào nội dung token: access
 * token sống 15 phút. Nếu Admin khóa một tài khoản (BR-70), người đó vẫn còn
 * token hợp lệ trong tối đa 15 phút. Đọc lại trạng thái mỗi lượt gọi giúp việc
 * khóa có hiệu lực ngay lập tức.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('JWT_ACCESS_SECRET')!,
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        status: true,
        emailVerifiedAt: true,
        roles: { select: { role: true } },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Tài khoản không tồn tại');
    }

    // BR-07 · Tài khoản bị khóa thì không dùng được hệ thống
    if (user.status === 'LOCKED') {
      throw new UnauthorizedException(
        'Tài khoản đã bị khóa. Vui lòng liên hệ quản trị viên.',
      );
    }

    return {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roles: user.roles.map((r) => r.role),
      emailVerified: user.emailVerifiedAt !== null,
    };
  }
}
