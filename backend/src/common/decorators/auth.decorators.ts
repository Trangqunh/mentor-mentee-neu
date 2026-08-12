import {
  applyDecorators,
  createParamDecorator,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import { ApiBearerAuth, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import type { Role } from '../../generated/prisma/enums';

export const IS_PUBLIC_KEY = 'isPublic';
export const ROLES_KEY = 'roles';
export const REQUIRE_VERIFIED_EMAIL_KEY = 'requireVerifiedEmail';

/** Cho phép truy cập không cần đăng nhập. Mặc định mọi endpoint đều cần đăng nhập. */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/**
 * Giới hạn theo vai trò (BR-02). Người dùng chỉ cần có MỘT trong các vai trò
 * được liệt kê. Xem ma trận phân quyền ở mục 7 của docs/02-dac-ta-nghiep-vu.md.
 */
export const Roles = (...roles: Role[]) =>
  applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({
      description: 'Chưa đăng nhập hoặc token hết hạn',
    }),
  );

/** BR-03 · Bắt buộc đã xác thực email mới dùng được, ví dụ chức năng đặt lịch */
export const RequireVerifiedEmail = () =>
  SetMetadata(REQUIRE_VERIFIED_EMAIL_KEY, true);

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  roles: Role[];
  emailVerified: boolean;
}

/** Lấy người dùng đang đăng nhập trong controller: `@CurrentUser() user: AuthUser` */
export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    const request = ctx
      .switchToHttp()
      .getRequest<Request & { user?: AuthUser }>();
    const user = request.user;
    if (!user) return undefined;
    return data ? user[data] : user;
  },
);
