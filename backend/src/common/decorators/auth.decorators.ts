import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
import { RoleCode } from '@prisma/client';

export const PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RoleCode[]) => SetMetadata(ROLES_KEY, roles);

export const PERMISSIONS_KEY = 'permissions';
export const RequirePermissions = (...permissions: string[]) => SetMetadata(PERMISSIONS_KEY, permissions);

export interface AuthenticatedContextUser {
  sessionId: string;
  userId: string;
  email: string;
  fullName: string;
  roleCode: RoleCode;
  permissions: string[];
  studentId?: string | null;
  trainerId?: string | null;
  coordinatorId?: string | null;
  collegeId?: string | null;
  assignedSandboxId?: string | null;
  verifiedOrgId?: string | null;
  csrfToken: string;
}

export const CurrentUser = createParamDecorator(
  (data: keyof AuthenticatedContextUser | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as AuthenticatedContextUser;
    return data ? user?.[data] : user;
  },
);
