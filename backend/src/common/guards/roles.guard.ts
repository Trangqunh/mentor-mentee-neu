import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, type AuthUser } from '../decorators/auth.decorators';
import type { Role } from '../../generated/prisma/enums';

/** Nhãn tiếng Việt của vai trò, dùng trong thông báo lỗi */
const ROLE_LABELS: Record<Role, string> = {
  MENTEE: 'Mentee',
  MENTOR: 'Mentor',
  ADMIN: 'Quản trị viên',
};

/**
 * Kiểm tra vai trò theo decorator `@Roles(...)`.
 * Người dùng chỉ cần có MỘT trong các vai trò được liệt kê, vì một tài khoản có
 * thể vừa là Mentee vừa là Mentor (BR-02).
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!required || required.length === 0) return true;

    const user = context.switchToHttp().getRequest<{ user?: AuthUser }>().user;
    if (!user) return false;

    if (required.some((role) => user.roles.includes(role))) return true;

    const labels = required.map((r) => ROLE_LABELS[r]).join(' hoặc ');
    throw new ForbiddenException(`Chức năng này chỉ dành cho ${labels}.`);
  }
}
