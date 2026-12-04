import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RoleCode, RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { EncryptionService } from '../crypto/encryption.service';
import { PUBLIC_KEY, ROLES_KEY, PERMISSIONS_KEY, AuthenticatedContextUser } from '../decorators/auth.decorators';

export const SESSION_COOKIE_NAME = 'ccc_portal_session';
export const CSRF_COOKIE_NAME = 'ccc_csrf_token';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken) {
      throw new UnauthorizedException('Authentication required.');
    }

    const tokenHash = this.encryption.hashToken(rawToken);
    const session = await this.prisma.studentSession.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: {
            role: {
              include: { permissions: { include: { permission: true } } },
            },
            studentProfile: { include: { college: true, assignedSandbox: true } },
            trainerProfile: true,
            coordinatorProfile: { include: { college: true } },
          },
        },
        salesforceOrg: true,
      },
    });

    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Session has expired or been revoked.');
    }

    // CSRF validation on state-mutating requests
    const method = (req.method || 'GET').toUpperCase();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
      const headerCsrf = req.headers['x-csrf-token'];
      if (headerCsrf && headerCsrf !== session.csrfToken) {
        throw new ForbiddenException('Invalid CSRF token.');
      }
    }

    const user = session.user;
    if (!user || !user.isActive || user.deletedAt) {
      throw new UnauthorizedException('Account is deactivated.');
    }

    if (session.roleCode === RoleCode.STUDENT) {
      const st = user.studentProfile;
      if (!st || st.status !== RecordStatus.ACTIVE || st.deletedAt) {
        throw new UnauthorizedException('Student account is inactive.');
      }
      if (!st.college || st.college.status !== RecordStatus.ACTIVE) {
        throw new UnauthorizedException('Associated college is inactive.');
      }
      if (!st.assignedSandboxId || st.assignedSandboxId !== session.salesforceOrgId) {
        throw new UnauthorizedException('Sandbox assignment changed. Please sign in again.');
      }
      if (!st.assignedSandbox || st.assignedSandbox.status !== RecordStatus.ACTIVE) {
        throw new UnauthorizedException('Assigned Salesforce Sandbox is inactive.');
      }
    }

    if (session.roleCode === RoleCode.COLLEGE_COORDINATOR) {
      const coord = user.coordinatorProfile;
      if (!coord || coord.status !== RecordStatus.ACTIVE || coord.deletedAt) {
        throw new UnauthorizedException('Coordinator account is inactive.');
      }
    }

    if (session.roleCode === RoleCode.TRAINER) {
      const tr = user.trainerProfile;
      if (!tr || tr.status !== RecordStatus.ACTIVE || tr.deletedAt) {
        throw new UnauthorizedException('Trainer account is inactive.');
      }
    }

    // Update last active timestamp asynchronously (best-effort)
    this.prisma.studentSession
      .update({ where: { id: session.id }, data: { lastActiveAt: new Date() } })
      .catch(() => {});

    const ctxUser: AuthenticatedContextUser = {
      sessionId: session.id,
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      roleCode: session.roleCode,
      permissions: user.role.permissions.map((rp) => rp.permission.code),
      studentId: user.studentProfile?.id ?? null,
      trainerId: user.trainerProfile?.id ?? null,
      coordinatorId: user.coordinatorProfile?.id ?? null,
      collegeId:
        user.studentProfile?.collegeId ??
        user.coordinatorProfile?.collegeId ??
        user.trainerProfile?.collegeId ??
        null,
      assignedSandboxId: user.studentProfile?.assignedSandboxId ?? null,
      verifiedOrgId: session.verifiedOrgId ?? null,
      csrfToken: session.csrfToken,
    };

    req.user = ctxUser;
    return true;
  }
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<RoleCode[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) return true;
    const { user } = context.switchToHttp().getRequest();
    if (!user || !requiredRoles.includes(user.roleCode)) {
      throw new ForbiddenException('You do not have permission to access this resource.');
    }
    return true;
  }
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPerms = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredPerms || requiredPerms.length === 0) return true;
    const { user } = context.switchToHttp().getRequest();
    if (!user) throw new ForbiddenException('Missing user context.');
    if (user.roleCode === RoleCode.SUPER_ADMIN) return true;
    const hasAll = requiredPerms.every((p) => user.permissions.includes(p));
    if (!hasAll) {
      throw new ForbiddenException('Insufficient permissions for this action.');
    }
    return true;
  }
}

/**
 * Rejects any Student request attempting to override their DB-resolved Sandbox via query or body parameters.
 */
@Injectable()
export class StudentSandboxParamGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const user = req.user as AuthenticatedContextUser | undefined;
    if (!user || user.roleCode !== RoleCode.STUDENT) return true;

    const norm = (v: unknown) => String(v || '').trim().slice(0, 15).toLowerCase();
    const checkMismatch = (val: unknown, expected: string | null | undefined, label: string, sfId = false) => {
      if (typeof val !== 'string' || !val.trim()) return;
      const matches = sfId ? norm(val) === norm(expected) : val.trim() === String(expected || '').trim();
      if (!matches) {
        throw new ForbiddenException(
          `Cross-Sandbox access denied: overriding ${label} via request parameters is forbidden.`,
        );
      }
    };

    for (const bag of [req.query || {}, req.body || {}]) {
      checkMismatch(bag.sandboxId, user.assignedSandboxId, 'sandboxId');
      checkMismatch(bag.salesforceOrgId, user.assignedSandboxId, 'salesforceOrgId');
      checkMismatch(bag.orgId, user.verifiedOrgId, 'orgId', true);
      checkMismatch(bag.studentId, user.studentId, 'studentId');
    }
    return true;
  }
}
