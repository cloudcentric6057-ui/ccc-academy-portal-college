import type { NextRequest } from 'next/server';
import { RecordStatus, RoleCode } from '@prisma/client';
import type { PrismaClient } from '@prisma/client';
import { EncryptionService } from './encryption';
import { ForbiddenException, UnauthorizedException } from './errors';

export const SESSION_COOKIE_NAME = 'ccc_portal_session';
export const CSRF_COOKIE_NAME = 'ccc_csrf_token';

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

function parseCookieHeader(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export async function authenticateRequest(
  req: NextRequest,
  prisma: PrismaClient,
  encryption: EncryptionService,
): Promise<AuthenticatedContextUser> {
  const rawToken =
    req.cookies?.get?.(SESSION_COOKIE_NAME)?.value ||
    parseCookieHeader(req.headers.get('cookie'), SESSION_COOKIE_NAME);

  if (!rawToken) {
    throw new UnauthorizedException('Authentication required.');
  }

  const tokenHash = encryption.hashToken(rawToken);
  const session = await prisma.studentSession.findUnique({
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

  const method = (req.method || 'GET').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const headerCsrf = req.headers.get('x-csrf-token');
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

  Promise.resolve(
    prisma.studentSession.update({ where: { id: session.id }, data: { lastActiveAt: new Date() } }),
  ).catch(() => {});

  return {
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
}

export function assertRoles(user: AuthenticatedContextUser | null, roles?: RoleCode[]): void {
  if (!roles || roles.length === 0) return;
  if (!user || !roles.includes(user.roleCode)) {
    throw new ForbiddenException('You do not have permission to access this resource.');
  }
}

export function assertPermissions(
  user: AuthenticatedContextUser | null,
  requiredPerms?: string[],
): void {
  if (!requiredPerms || requiredPerms.length === 0) return;
  if (!user) throw new ForbiddenException('Missing user context.');
  if (user.roleCode === RoleCode.SUPER_ADMIN) return;
  const hasAll = requiredPerms.every((p) => user.permissions.includes(p));
  if (!hasAll) {
    throw new ForbiddenException('Insufficient permissions for this action.');
  }
}

export function assertStudentSandboxParams(
  user: AuthenticatedContextUser | null,
  queryBag: Record<string, any> = {},
  bodyBag: Record<string, any> = {},
): void {
  if (!user || user.roleCode !== RoleCode.STUDENT) return;

  const norm = (v: unknown) => String(v || '').trim().slice(0, 15).toLowerCase();
  const checkMismatch = (
    val: unknown,
    expected: string | null | undefined,
    label: string,
    sfId = false,
  ) => {
    if (typeof val !== 'string' || !val.trim()) return;
    const matches = sfId
      ? norm(val) === norm(expected)
      : val.trim() === String(expected || '').trim();
    if (!matches) {
      throw new ForbiddenException(
        `Cross-Sandbox access denied: overriding ${label} via request parameters is forbidden.`,
      );
    }
  };

  for (const bag of [queryBag || {}, bodyBag || {}]) {
    checkMismatch(bag.sandboxId, user.assignedSandboxId, 'sandboxId');
    checkMismatch(bag.salesforceOrgId, user.assignedSandboxId, 'salesforceOrgId');
    checkMismatch(bag.orgId, user.verifiedOrgId, 'orgId', true);
    checkMismatch(bag.studentId, user.studentId, 'studentId');
  }
}
