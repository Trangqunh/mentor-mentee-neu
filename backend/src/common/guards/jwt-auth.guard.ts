import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import {
  IS_PUBLIC_KEY,
  REQUIRE_VERIFIED_EMAIL_KEY,
  type AuthUser,
} from '../decorators/auth.decorators';

/**
 * Guard toàn cục: mọi endpoint đều yêu cầu đăng nhập, trừ những endpoint có
 * decorator `@Public()`.
 *
 * Chọn cách "mặc định là kín, mở ra từng cái" thay vì "mặc định mở, khóa từng
 * cái" — vì quên thêm `@Public()` chỉ gây bất tiện, còn quên khóa một endpoint
 * là lỗ hổng bảo mật.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    // Chạy xác thực JWT của Passport
    await super.canActivate(context);

    const requireVerified = this.reflector.getAllAndOverride<boolean>(
      REQUIRE_VERIFIED_EMAIL_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requireVerified) {
      const user = context
        .switchToHttp()
        .getRequest<{ user?: AuthUser }>().user;
      if (!user?.emailVerified) {
        // BR-03 · Chưa xác thực email thì chưa được dùng chức năng đặt lịch
        throw new ForbiddenException(
          'Bạn cần xác thực email trước khi dùng chức năng này.',
        );
      }
    }

    return true;
  }
}
