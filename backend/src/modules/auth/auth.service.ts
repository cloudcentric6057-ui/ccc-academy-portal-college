import {
  Injectable,
  UnauthorizedException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  InvitationStatus,
  LoginStatus,
  OAuthFlowType,
  OrgKind,
  RecordStatus,
  RoleCode,
  VerificationStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { EncryptionService } from '../../common/crypto/encryption.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import {
  throwFieldError,
  validateAndHashPortalPassword,
} from '../../common/validation/field-validators';
import {
  SalesforceOAuthService,
  canonicalizeSalesforceUrl,
  normalizeSfId,
} from '../salesforce-oauth/salesforce-oauth.service';

@Injectable()
export class AuthService {
  private readonly consumedHandoffNonces = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly encryption: EncryptionService,
    private readonly auditLogs: AuditLogsService,
    private readonly sfOAuth: SalesforceOAuthService,
  ) {}

  private async getSessionTtlMs(): Promise<number> {
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'session_policy' } });
    const hours = Number((setting?.value as any)?.ttlHours) || Number(this.config.get('SESSION_TTL_HOURS')) || 12;
    return hours * 3600_000;
  }

  private async createSessionRecord(params: {
    userId: string;
    roleCode: RoleCode;
    studentId?: string | null;
    salesforceOrgId?: string | null;
    verifiedOrgId?: string | null;
    ipAddress?: string;
    userAgent?: string;
  }) {
    const rawToken = this.encryption.generateRandomToken(32);
    const tokenHash = this.encryption.hashToken(rawToken);
    const csrfToken = this.encryption.generateRandomToken(24);
    const expiresAt = new Date(Date.now() + (await this.getSessionTtlMs()));

    const created = await this.prisma.studentSession.create({
      data: {
        tokenHash,
        csrfToken,
        userId: params.userId,
        studentId: params.studentId || null,
        salesforceOrgId: params.salesforceOrgId || null,
        verifiedOrgId: params.verifiedOrgId || null,
        roleCode: params.roleCode,
        ipAddress: params.ipAddress || null,
        userAgent: params.userAgent || null,
        expiresAt,
      },
    });

    return { sessionId: created.id, rawToken, csrfToken, expiresAt };
  }

  createOAuthHandoffToken(params: {
    sessionId: string;
    rawToken: string;
    csrfToken: string;
    expiresAt: Date;
    targetOrigin: string;
  }): string {
    const nonce = this.encryption.generateRandomToken(16);
    const exp = Date.now() + 90_000;
    return this.encryption.encrypt(
      JSON.stringify({
        nonce,
        sessionId: params.sessionId,
        rawToken: params.rawToken,
        csrfToken: params.csrfToken,
        expiresAt: params.expiresAt.toISOString(),
        targetOrigin: params.targetOrigin.replace(/\/+$/, ''),
        exp,
      }),
    );
  }

  async consumeOAuthHandoffToken(handoff: string, requestOrigin?: string) {
    let payload: any;
    try {
      payload = JSON.parse(this.encryption.decrypt(handoff));
    } catch {
      throw new UnauthorizedException('Invalid OAuth handoff token.');
    }

    const now = Date.now();
    for (const [k, exp] of this.consumedHandoffNonces.entries()) {
      if (exp <= now) this.consumedHandoffNonces.delete(k);
    }

    if (!payload?.nonce || !payload?.rawToken || !payload?.exp || now > Number(payload.exp)) {
      throw new UnauthorizedException('OAuth handoff token has expired.');
    }
    if (this.consumedHandoffNonces.has(payload.nonce)) {
      throw new UnauthorizedException('OAuth handoff token has already been used.');
    }
    if (
      requestOrigin &&
      payload.targetOrigin &&
      requestOrigin.replace(/\/+$/, '').toLowerCase() !== String(payload.targetOrigin).toLowerCase()
    ) {
      throw new ForbiddenException('OAuth handoff origin mismatch.');
    }

    this.consumedHandoffNonces.set(payload.nonce, Number(payload.exp));

    const tokenHash = this.encryption.hashToken(String(payload.rawToken));
    const session = await this.prisma.studentSession.findUnique({ where: { tokenHash } });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) {
      throw new UnauthorizedException('Authenticated session is no longer active.');
    }

    return {
      rawToken: String(payload.rawToken),
      csrfToken: String(payload.csrfToken),
      expiresAt: new Date(payload.expiresAt),
    };
  }

  async loginAdmin(
    email: string,
    password: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const normalized = email.trim().toLowerCase();
    const user = await this.prisma.user.findFirst({
      where: { email: normalized, deletedAt: null },
      include: { role: true },
    });

    const adminRoles: RoleCode[] = [RoleCode.SUPER_ADMIN, RoleCode.ADMIN];
    if (!user || !user.passwordHash || !adminRoles.includes(user.role.code)) {
      await this.auditLogs.logLogin({
        identifier: normalized,
        authFlow: 'ADMIN_PASSWORD',
        status: LoginStatus.FAILED,
        failureReason: 'Invalid admin credentials',
        ...meta,
      });
      throw new UnauthorizedException('Invalid administrator email or password.');
    }

    if (!user.isActive) {
      await this.auditLogs.logLogin({
        userId: user.id,
        identifier: normalized,
        authFlow: 'ADMIN_PASSWORD',
        status: LoginStatus.FAILED,
        failureReason: 'Admin account deactivated',
        ...meta,
      });
      throw new ForbiddenException('Administrator account is deactivated.');
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      await this.auditLogs.logLogin({
        userId: user.id,
        identifier: normalized,
        authFlow: 'ADMIN_PASSWORD',
        status: LoginStatus.FAILED,
        failureReason: 'Incorrect password',
        ...meta,
      });
      throw new UnauthorizedException('Invalid administrator email or password.');
    }

    await this.prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });

    const session = await this.createSessionRecord({
      userId: user.id,
      roleCode: user.role.code,
      ...meta,
    });

    await this.auditLogs.logLogin({
      userId: user.id,
      identifier: normalized,
      authFlow: 'ADMIN_PASSWORD',
      status: LoginStatus.SUCCESS,
      ...meta,
    });
    await this.auditLogs.logAction({
      userId: user.id,
      action: 'LOGIN_SUCCESS',
      metadata: { role: user.role.code },
      ...meta,
    });

    return {
      session,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        roleCode: user.role.code,
      },
    };
  }

  async loginStudentWithPassword(
    identifier: string,
    password: string,
    meta?: { ipAddress?: string; userAgent?: string; expectedEmail?: string },
  ) {
    const clean = identifier.trim();
    const student = await this.prisma.student.findFirst({
      where: {
        deletedAt: null,
        OR: [
          { studentId: clean.toUpperCase() },
          { email: clean.toLowerCase() },
          { salesforceUsername: clean.toLowerCase() },
          { salesforceEmail: clean.toLowerCase() },
        ],
      },
      include: {
        user: true,
        college: true,
        assignedSandbox: true,
        assignments: { where: { isActive: true }, take: 1 },
      },
    });

    if (!student || !student.user) {
      await this.auditLogs.logLogin({
        identifier: clean,
        authFlow: 'STUDENT_PORTAL_PASSWORD',
        status: LoginStatus.FAILED,
        failureReason: 'Student account not found',
        ...meta,
      });
      throw new UnauthorizedException('Invalid Student Username/Email or Password.');
    }

    if (meta?.expectedEmail && student.email.toLowerCase() !== meta.expectedEmail.trim().toLowerCase()) {
      await this.auditLogs.logLogin({
        userId: student.userId,
        studentId: student.id,
        collegeId: student.collegeId,
        identifier: clean,
        authFlow: 'STUDENT_PORTAL_PASSWORD',
        status: LoginStatus.FAILED,
        failureReason: 'Registered email did not match student record',
        ...meta,
      });
      throw new UnauthorizedException('Username and Email address do not match the same student record.');
    }

    await this.prisma.student
      .update({
        where: { id: student.id },
        data: { lastLoginAttemptAt: new Date() },
      })
      .catch(() => {});

    if (student.status !== RecordStatus.ACTIVE || !student.user.isActive) {
      await this.auditLogs.logLogin({
        userId: student.userId,
        studentId: student.id,
        collegeId: student.collegeId,
        identifier: clean,
        authFlow: 'STUDENT_PORTAL_PASSWORD',
        status: LoginStatus.FAILED,
        failureReason: 'Student account is inactive',
        ...meta,
      });
      throw new ForbiddenException('Your student account is inactive. Contact your coordinator or administrator.');
    }

    const collegePolicy = await this.prisma.systemSetting.findUnique({
      where: { key: 'inactive_college_login_policy' },
    });
    const rejectInactiveCollege = (collegePolicy?.value as any)?.rejectInactiveCollege !== false;
    if (rejectInactiveCollege && student.college.status !== RecordStatus.ACTIVE) {
      throw new ForbiddenException('Your college is currently inactive.');
    }

    if (!student.user.passwordHash) {
      throw new UnauthorizedException(
        'Portal password is not configured for this student yet. Sign in via Assigned Sandbox OAuth or ask an Administrator to set your portal password.',
      );
    }

    const ok = await bcrypt.compare(password, student.user.passwordHash);
    if (!ok) {
      await this.auditLogs.logLogin({
        userId: student.userId,
        studentId: student.id,
        collegeId: student.collegeId,
        identifier: clean,
        authFlow: 'STUDENT_PORTAL_PASSWORD',
        status: LoginStatus.FAILED,
        failureReason: 'Incorrect portal password',
        ...meta,
      });
      throw new UnauthorizedException('Invalid Student Username/Email or Password.');
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: student.userId }, data: { lastLoginAt: now } }),
      this.prisma.student.update({
        where: { id: student.id },
        data: { lastSuccessfulLoginAt: now, lastLoginAttemptAt: now },
      }),
    ]);

    const sandbox = student.assignedSandbox;
    const activeAssign = student.assignments[0];
    const verifiedSandbox =
      sandbox && activeAssign && activeAssign.salesforceOrgId === sandbox.id ? sandbox : null;

    const session = await this.createSessionRecord({
      userId: student.userId,
      roleCode: RoleCode.STUDENT,
      studentId: student.id,
      salesforceOrgId: verifiedSandbox?.id || null,
      verifiedOrgId: verifiedSandbox?.orgId || null,
      ...meta,
    });

    await this.auditLogs.logLogin({
      userId: student.userId,
      studentId: student.id,
      collegeId: student.collegeId,
      salesforceOrgId: verifiedSandbox?.id || null,
      identifier: student.email,
      authFlow: 'STUDENT_PORTAL_PASSWORD',
      status: LoginStatus.SUCCESS,
      ...meta,
    });
    await this.auditLogs.logAction({
      userId: student.userId,
      action: 'LOGIN_SUCCESS',
      collegeId: student.collegeId,
      studentId: student.id,
      sandboxOrgId: verifiedSandbox?.id || null,
      metadata: { role: RoleCode.STUDENT, authFlow: 'STUDENT_PORTAL_PASSWORD' },
      ...meta,
    });

    return {
      session,
      user: {
        id: student.userId,
        email: student.email,
        fullName: student.fullName,
        roleCode: RoleCode.STUDENT,
      },
    };
  }

  private async verifyStaffPasswordAndEstablishSession(params: {
    roleCode: RoleCode;
    authFlow: 'TRAINER_PORTAL_PASSWORD' | 'COORDINATOR_PORTAL_PASSWORD';
    identifier: string;
    password: string;
    staff: {
      id: string;
      userId: string;
      email: string;
      fullName: string;
      collegeId: string | null;
      status: RecordStatus;
      salesforceProductionUsername: string;
      user: {
        id: string;
        isActive: boolean;
        deletedAt: Date | null;
        passwordHash: string | null;
        role: { code: RoleCode };
      } | null;
    } | null;
    collegeStatusError?: string | null;
    meta?: { ipAddress?: string; userAgent?: string };
  }) {
    const label = params.roleCode === RoleCode.TRAINER ? 'Trainer' : 'Coordinator';
    const staff = params.staff;

    if (!staff || !staff.user || staff.user.deletedAt || staff.user.role?.code !== params.roleCode) {
      await this.auditLogs.logLogin({
        identifier: params.identifier,
        authFlow: params.authFlow,
        status: LoginStatus.FAILED,
        failureReason: `No matching ${label} account`,
        ...params.meta,
      });
      throw new UnauthorizedException('Invalid Salesforce Production Username or Portal Password.');
    }

    if (staff.status !== RecordStatus.ACTIVE || !staff.user.isActive) {
      await this.auditLogs.logLogin({
        userId: staff.userId,
        collegeId: staff.collegeId,
        identifier: params.identifier,
        authFlow: params.authFlow,
        status: LoginStatus.FAILED,
        failureReason: `${label} account is inactive`,
        ...params.meta,
      });
      throw new ForbiddenException(`Your ${label.toLowerCase()} account is inactive. Contact your administrator.`);
    }

    if (params.collegeStatusError) {
      await this.auditLogs.logLogin({
        userId: staff.userId,
        collegeId: staff.collegeId,
        identifier: params.identifier,
        authFlow: params.authFlow,
        status: LoginStatus.FAILED,
        failureReason: params.collegeStatusError,
        ...params.meta,
      });
      throw new ForbiddenException(params.collegeStatusError);
    }

    if (!staff.user.passwordHash) {
      await this.auditLogs.logLogin({
        userId: staff.userId,
        collegeId: staff.collegeId,
        identifier: params.identifier,
        authFlow: params.authFlow,
        status: LoginStatus.FAILED,
        failureReason: 'Portal password not configured',
        ...params.meta,
      });
      throw new UnauthorizedException(
        `Portal password is not configured for this ${label.toLowerCase()} yet. Ask an Administrator to reset your password or use Salesforce Production OAuth.`,
      );
    }

    const ok = await bcrypt.compare(params.password, staff.user.passwordHash);
    if (!ok) {
      await this.auditLogs.logLogin({
        userId: staff.userId,
        collegeId: staff.collegeId,
        identifier: params.identifier,
        authFlow: params.authFlow,
        status: LoginStatus.FAILED,
        failureReason: 'Incorrect portal password',
        ...params.meta,
      });
      throw new UnauthorizedException('Invalid Salesforce Production Username or Portal Password.');
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: staff.userId }, data: { lastLoginAt: now } });
      if (params.roleCode === RoleCode.TRAINER) {
        await tx.trainer.update({ where: { id: staff.id }, data: { lastLoginAt: now } });
      } else {
        await tx.coordinator.update({ where: { id: staff.id }, data: { lastLoginAt: now } });
      }
    });

    const session = await this.createSessionRecord({
      userId: staff.userId,
      roleCode: params.roleCode,
      ...params.meta,
    });

    await this.auditLogs.logLogin({
      userId: staff.userId,
      collegeId: staff.collegeId,
      identifier: staff.salesforceProductionUsername,
      authFlow: params.authFlow,
      status: LoginStatus.SUCCESS,
      ...params.meta,
    });
    await this.auditLogs.logAction({
      userId: staff.userId,
      action: 'LOGIN_SUCCESS',
      collegeId: staff.collegeId,
      metadata: {
        role: params.roleCode,
        authFlow: params.authFlow,
        salesforceUsername: staff.salesforceProductionUsername,
      },
      ...params.meta,
    });

    return {
      session,
      user: {
        id: staff.userId,
        email: staff.email,
        fullName: staff.fullName,
        roleCode: params.roleCode,
      },
    };
  }

  async loginTrainerWithPassword(
    salesforceProductionUsername: string,
    password: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const sfUsername = salesforceProductionUsername.trim().toLowerCase();
    const trainer = await this.prisma.trainer.findFirst({
      where: {
        deletedAt: null,
        salesforceProductionUsername: { equals: sfUsername, mode: 'insensitive' },
      },
      include: {
        user: { include: { role: true } },
        college: true,
        batches: { where: { deletedAt: null }, include: { college: true } },
      },
    });

    let collegeStatusError: string | null = null;
    if (trainer) {
      const collegePolicy = await this.prisma.systemSetting.findUnique({
        where: { key: 'inactive_college_login_policy' },
      });
      const rejectInactiveCollege = (collegePolicy?.value as any)?.rejectInactiveCollege !== false;
      if (rejectInactiveCollege) {
        if (trainer.college && trainer.college.status !== RecordStatus.ACTIVE) {
          collegeStatusError = 'Your assigned college is currently inactive.';
        } else if (
          trainer.batches.length > 0 &&
          trainer.batches.every((b) => b.college?.status !== RecordStatus.ACTIVE)
        ) {
          collegeStatusError = 'All colleges linked to your assigned batches are inactive.';
        }
      }
    }

    return this.verifyStaffPasswordAndEstablishSession({
      roleCode: RoleCode.TRAINER,
      authFlow: 'TRAINER_PORTAL_PASSWORD',
      identifier: sfUsername,
      password,
      staff: trainer,
      collegeStatusError,
      meta,
    });
  }

  async loginCoordinatorWithPassword(
    salesforceProductionUsername: string,
    password: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const sfUsername = salesforceProductionUsername.trim().toLowerCase();
    const coord = await this.prisma.coordinator.findFirst({
      where: {
        deletedAt: null,
        salesforceProductionUsername: { equals: sfUsername, mode: 'insensitive' },
      },
      include: {
        user: { include: { role: true } },
        college: true,
      },
    });

    let collegeStatusError: string | null = null;
    if (coord && (!coord.college || coord.college.status !== RecordStatus.ACTIVE)) {
      collegeStatusError = 'Your assigned college is currently inactive.';
    }

    return this.verifyStaffPasswordAndEstablishSession({
      roleCode: RoleCode.COLLEGE_COORDINATOR,
      authFlow: 'COORDINATOR_PORTAL_PASSWORD',
      identifier: sfUsername,
      password,
      staff: coord,
      collegeStatusError,
      meta,
    });
  }

  async changeOwnPassword(
    userId: string,
    currentSessionId: string,
    dto: { currentPassword?: string; newPassword: string; confirmNewPassword?: string },
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, isActive: true },
      include: { role: true, trainerProfile: true, coordinatorProfile: true },
    });
    if (!user) throw new UnauthorizedException('User account not found or deactivated.');

    if (user.passwordHash) {
      if (!dto.currentPassword) {
        throwFieldError('currentPassword', 'Current password is required.');
      }
      const matches = await bcrypt.compare(dto.currentPassword, user.passwordHash);
      if (!matches) {
        throwFieldError('currentPassword', 'Current password is incorrect.');
      }
    }

    const nextHash = await validateAndHashPortalPassword(
      dto.newPassword,
      dto.confirmNewPassword,
      'newPassword',
      'confirmNewPassword',
    );
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash: nextHash } });
      if (user.trainerProfile) {
        await tx.trainer.update({ where: { id: user.trainerProfile.id }, data: { passwordUpdatedAt: now } });
      }
      if (user.coordinatorProfile) {
        await tx.coordinator.update({ where: { id: user.coordinatorProfile.id }, data: { passwordUpdatedAt: now } });
      }
      await tx.studentSession.updateMany({
        where: { userId, id: { not: currentSessionId }, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'Password changed by user' },
      });
    });

    await this.auditLogs.logAction({
      userId,
      action: 'PASSWORD_CHANGED',
      metadata: { role: user.role.code },
      ...meta,
    });

    return { ok: true, passwordUpdatedAt: now };
  }

  async updateOwnTrailblazerUsername(
    userId: string,
    trailblazerUsername: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null, isActive: true },
      include: { role: true },
    });
    if (!user) throw new UnauthorizedException('User account not found or deactivated.');

    const clean = String(trailblazerUsername || '').trim();
    if (!/^[A-Za-z0-9._-]{2,80}$/.test(clean)) {
      throwFieldError(
        'trailblazerUsername',
        'Enter only the handle after trailblazer/ (2–80 letters, numbers, dots, hyphens, or underscores).',
      );
    }

    if (this.prisma.user.findFirst) {
      const conflictUser = await this.prisma.user
        .findFirst({
          where: {
            trailblazerUsername: { equals: clean, mode: 'insensitive' },
            id: { not: userId },
            deletedAt: null,
          },
          select: { id: true },
        })
        .catch(() => null);
      if (conflictUser && conflictUser.id !== userId) {
        throwFieldError('trailblazerUsername', 'This Trailblazer username is already linked to another user.');
      }
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { trailblazerUsername: clean },
    });

    if (this.prisma.student?.findFirst && this.prisma.studentTrailheadProfile?.upsert) {
      const stu = await this.prisma.student
        .findFirst({ where: { userId, deletedAt: null }, select: { id: true } })
        .catch(() => null);
      if (stu) {
        await this.prisma.studentTrailheadProfile
          .upsert({
            where: { studentId: stu.id },
            create: {
              studentId: stu.id,
              trailblazerUsername: clean,
              profileUrl: `https://www.salesforce.com/trailblazer/${encodeURIComponent(clean)}`,
              verificationStatus: 'CONNECTED',
              syncStatus: 'MANUAL_IMPORT_ONLY',
              syncSource: 'NONE',
              lastVerifiedAt: new Date(),
            },
            update: {
              trailblazerUsername: clean,
              profileUrl: `https://www.salesforce.com/trailblazer/${encodeURIComponent(clean)}`,
              verificationStatus: 'CONNECTED',
              lastVerifiedAt: new Date(),
            },
          })
          .catch(() => null);
      }
    }

    await this.auditLogs.logAction({
      userId,
      action: 'TRAILHEAD_USERNAME_UPDATED',
      metadata: { role: user.role.code, trailblazerUsername: clean },
      ...meta,
    });

    return { ok: true, trailblazerUsername: clean };
  }

  /**
   * Verifies & connects the currently signed-in student's assigned Sandbox via Connected App OAuth
   * (`client_credentials`), strictly confirming both Organization ID and that Salesforce userinfo
   * matches the student's registered Salesforce Username / User ID.
   */
  async connectStudentSandboxApp(
    userId: string,
    studentId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, userId, deletedAt: null },
      include: {
        user: true,
        college: true,
        assignedSandbox: { include: { configuration: true } },
        assignments: { where: { isActive: true }, take: 1 },
      },
    });
    if (!student || student.status !== RecordStatus.ACTIVE || !student.user?.isActive) {
      throw new ForbiddenException('Student account is inactive or not found.');
    }

    const sandbox = student.assignedSandbox;
    const activeAssign = student.assignments[0];
    if (!sandbox || !activeAssign || activeAssign.salesforceOrgId !== sandbox.id) {
      throw new ForbiddenException('No active Salesforce Sandbox is assigned to your account.');
    }
    if (sandbox.orgKind !== OrgKind.SANDBOX || sandbox.status !== RecordStatus.ACTIVE || !sandbox.configuration) {
      throw new BadRequestException('Assigned Salesforce Sandbox is inactive or missing OAuth configuration.');
    }

    const clientSecret = this.encryption.decrypt(sandbox.configuration.oauthClientSecretEnc);
    const tokenRes = await fetch(`${canonicalizeSalesforceUrl(sandbox.loginUrl)}/services/oauth2/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: sandbox.configuration.oauthClientId,
        client_secret: clientSecret,
      }).toString(),
    });

    const tokenJson: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new UnauthorizedException(
        tokenJson.error_description ||
          tokenJson.error ||
          'Connected App client_credentials authentication failed. Use Salesforce OAuth PKCE instead.',
      );
    }

    const instanceUrl = (tokenJson.instance_url || sandbox.instanceUrl).replace(/\/+$/, '');
    const identity = await this.sfOAuth.fetchUserIdentity(instanceUrl, tokenJson.access_token);

    if (normalizeSfId(identity.organizationId) !== normalizeSfId(sandbox.orgId)) {
      await this.auditLogs.logAction({
        userId: student.userId,
        action: 'SANDBOX_ORG_MISMATCH',
        status: 'FAILED',
        studentId: student.id,
        sandboxOrgId: sandbox.id,
        failureReason: `Expected org ${sandbox.orgId}, got ${identity.organizationId}`,
        ...meta,
      });
      throw new ForbiddenException('Authenticated Salesforce Organization ID does not match assigned Sandbox.');
    }

    const usernameMismatch = student.salesforceUsername.toLowerCase() !== identity.username.toLowerCase();
    const userIdMismatch =
      Boolean(student.salesforceUserId) &&
      normalizeSfId(student.salesforceUserId) !== normalizeSfId(identity.userId);

    if (usernameMismatch || userIdMismatch) {
      await this.auditLogs.logAction({
        userId: student.userId,
        action: 'SALESFORCE_IDENTITY_MISMATCH',
        status: 'FAILED',
        collegeId: student.collegeId,
        studentId: student.id,
        sandboxOrgId: sandbox.id,
        failureReason: `Connected App identity (${identity.username}) does not match registered student (${student.salesforceUsername})`,
        ...meta,
      });
      throw new ForbiddenException(
        `Connected App authenticated as "${identity.username}", which does not match your registered Salesforce Username "${student.salesforceUsername}". Sign in with your own credentials via Salesforce OAuth PKCE.`,
      );
    }

    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.student.update({
        where: { id: student.id },
        data: {
          salesforceUserId: identity.userId,
          salesforceOrganizationId: identity.organizationId,
          salesforceSandboxName: sandbox.name,
          salesforceEmail: student.salesforceEmail || identity.email || null,
          verificationStatus: VerificationStatus.VERIFIED,
          lastSuccessfulLoginAt: now,
          lastLoginAttemptAt: now,
        },
      });
      await tx.user.update({
        where: { id: student.userId },
        data: { salesforceUserId: identity.userId },
      });
      await tx.studentSession.updateMany({
        where: { userId: student.userId, revokedAt: null },
        data: { salesforceOrgId: sandbox.id, verifiedOrgId: sandbox.orgId },
      });
      await tx.invitation.updateMany({
        where: { studentId: student.id, status: InvitationStatus.SENT },
        data: { status: InvitationStatus.ACCEPTED, acceptedAt: now },
      });
      await tx.salesforceOAuthConnection.upsert({
        where: { userId_salesforceOrgId: { userId: student.userId, salesforceOrgId: sandbox.id } },
        update: {
          salesforceUserId: identity.userId,
          salesforceUsername: identity.username,
          salesforceEmail: identity.email || student.salesforceEmail || null,
          salesforceOrgName: sandbox.name,
          environmentType: sandbox.sandboxType || sandbox.orgKind || 'DEVELOPER',
          connectionStatus: 'VERIFIED',
          verificationError: null,
          accessTokenEnc: this.encryption.encrypt(tokenJson.access_token),
          refreshTokenEnc: tokenJson.refresh_token ? this.encryption.encrypt(tokenJson.refresh_token) : null,
          instanceUrl,
          scope: String(tokenJson.scope || sandbox.configuration!.scopes),
          expiresAt: new Date(now.getTime() + 2 * 3600_000),
          lastVerifiedAt: now,
          isRevoked: false,
        },
        create: {
          userId: student.userId,
          salesforceOrgId: sandbox.id,
          salesforceUserId: identity.userId,
          salesforceUsername: identity.username,
          salesforceEmail: identity.email || student.salesforceEmail || null,
          salesforceOrgName: sandbox.name,
          environmentType: sandbox.sandboxType || sandbox.orgKind || 'DEVELOPER',
          connectionStatus: 'VERIFIED',
          verificationError: null,
          accessTokenEnc: this.encryption.encrypt(tokenJson.access_token),
          refreshTokenEnc: tokenJson.refresh_token ? this.encryption.encrypt(tokenJson.refresh_token) : null,
          instanceUrl,
          scope: String(tokenJson.scope || sandbox.configuration!.scopes),
          expiresAt: new Date(now.getTime() + 2 * 3600_000),
        },
      });
    });

    await this.auditLogs.logAction({
      userId: student.userId,
      action: 'STUDENT_SANDBOX_APP_VERIFIED',
      collegeId: student.collegeId,
      studentId: student.id,
      sandboxOrgId: sandbox.id,
      metadata: { salesforceUserId: identity.userId, salesforceUsername: identity.username, orgId: sandbox.orgId },
      ...meta,
    });

    return {
      connected: true,
      sandbox: { id: sandbox.id, name: sandbox.name, orgId: sandbox.orgId, instanceUrl },
      verifiedIdentity: { userId: identity.userId, username: identity.username },
    };
  }

  async initiateStudentSandboxLogin(
    identifier: string,
    meta?: { ipAddress?: string; userAgent?: string; frontendOrigin?: string },
  ) {
    const clean = identifier.trim();
    const student = await this.prisma.student.findFirst({
      where: {
        deletedAt: null,
        OR: [
          { studentId: clean.toUpperCase() },
          { email: clean.toLowerCase() },
          { salesforceUsername: clean.toLowerCase() },
          { salesforceEmail: clean.toLowerCase() },
        ],
      },
      include: {
        user: true,
        college: true,
        assignedSandbox: { include: { configuration: true } },
        assignments: { where: { isActive: true }, take: 1 },
      },
    });

    if (!student) {
      await this.auditLogs.logLogin({
        identifier: clean,
        authFlow: 'STUDENT_SANDBOX_OAUTH',
        status: LoginStatus.FAILED,
        failureReason: 'Student not found',
        ...meta,
      });
      throw new UnauthorizedException('No student account found for this Student ID, Email, or Salesforce Username.');
    }

    if (student.status !== RecordStatus.ACTIVE || !student.user?.isActive) {
      await this.auditLogs.logLogin({
        userId: student.userId,
        studentId: student.id,
        collegeId: student.collegeId,
        identifier: clean,
        authFlow: 'STUDENT_SANDBOX_OAUTH',
        status: LoginStatus.FAILED,
        failureReason: 'Student account is inactive',
        ...meta,
      });
      throw new ForbiddenException('Your student account is inactive. Contact your coordinator or administrator.');
    }

    const collegePolicy = await this.prisma.systemSetting.findUnique({
      where: { key: 'inactive_college_login_policy' },
    });
    const rejectInactiveCollege = (collegePolicy?.value as any)?.rejectInactiveCollege !== false;
    if (rejectInactiveCollege && student.college.status !== RecordStatus.ACTIVE) {
      await this.auditLogs.logLogin({
        userId: student.userId,
        studentId: student.id,
        collegeId: student.collegeId,
        identifier: clean,
        authFlow: 'STUDENT_SANDBOX_OAUTH',
        status: LoginStatus.FAILED,
        failureReason: 'College is inactive',
        ...meta,
      });
      throw new ForbiddenException('Your college is currently inactive.');
    }

    const activeAssignment = student.assignments[0];
    const sandbox = student.assignedSandbox;
    if (!sandbox || !activeAssignment || activeAssignment.salesforceOrgId !== sandbox.id) {
      await this.auditLogs.logLogin({
        userId: student.userId,
        studentId: student.id,
        collegeId: student.collegeId,
        identifier: clean,
        authFlow: 'STUDENT_SANDBOX_OAUTH',
        status: LoginStatus.FAILED,
        failureReason: 'No active Sandbox assignment',
        ...meta,
      });
      throw new ForbiddenException('No active Salesforce Sandbox is assigned to your account yet.');
    }

    if (sandbox.orgKind !== OrgKind.SANDBOX || sandbox.status !== RecordStatus.ACTIVE || !sandbox.configuration) {
      throw new BadRequestException('Your assigned Salesforce Sandbox is inactive or missing OAuth configuration.');
    }

    const { codeVerifier, codeChallenge } = this.sfOAuth.generatePkcePair();
    const state = this.encryption.generateRandomToken(32);

    await this.prisma.student.update({
      where: { id: student.id },
      data: { lastLoginAttemptAt: new Date() },
    }).catch(() => {});

    await this.prisma.oAuthState.create({
      data: {
        state,
        codeVerifier,
        flowType: OAuthFlowType.STUDENT_SANDBOX,
        studentId: student.id,
        expectedUserId: student.userId,
        salesforceOrgId: sandbox.id,
        frontendOrigin: meta?.frontendOrigin || null,
        redirectPath: '/student/dashboard',
        ipAddress: meta?.ipAddress || null,
        userAgent: meta?.userAgent || null,
        expiresAt: new Date(Date.now() + 10 * 60_000),
      },
    });

    const authorizationUrl = this.sfOAuth.buildAuthorizationUrl({
      loginUrl: sandbox.loginUrl,
      clientId: sandbox.configuration.oauthClientId,
      callbackUrl: sandbox.configuration.callbackUrl,
      scopes: sandbox.configuration.scopes,
      state,
      codeChallenge,
      loginHint: student.salesforceUsername,
    });

    return {
      authorizationUrl,
      sandboxName: sandbox.name,
      orgId: sandbox.orgId,
    };
  }

  async initiateStaffProductionLogin(
    identifier: string,
    role: 'TRAINER' | 'COORDINATOR',
    meta?: { ipAddress?: string; userAgent?: string; frontendOrigin?: string },
  ) {
    const clean = identifier.trim();
    const lower = clean.toLowerCase();

    const prodOrg = await this.prisma.salesforceOrg.findFirst({
      where: { orgKind: OrgKind.PRODUCTION, status: RecordStatus.ACTIVE, deletedAt: null },
      include: { configuration: true },
    });

    if (!prodOrg || !prodOrg.configuration) {
      throw new BadRequestException(
        'Salesforce Production Org OAuth configuration is not set up. Contact Super Admin.',
      );
    }

    let userId: string;
    let collegeId: string | null = null;
    let sfUsernameHint = '';
    if (role === 'TRAINER') {
      const trainer = await this.prisma.trainer.findFirst({
        where: {
          deletedAt: null,
          OR: [
            { email: lower },
            { trainerId: clean.toUpperCase() },
            { salesforceProductionUsername: lower },
          ],
        },
        include: {
          user: true,
          college: true,
          batches: { where: { deletedAt: null }, include: { college: true } },
        },
      });
      if (!trainer || trainer.status !== RecordStatus.ACTIVE || !trainer.user?.isActive) {
        await this.auditLogs.logLogin({
          identifier: clean,
          authFlow: 'TRAINER_PRODUCTION_OAUTH',
          status: LoginStatus.FAILED,
          failureReason: trainer ? 'Trainer account is inactive' : 'Trainer not found',
          ...meta,
        });
        throw new UnauthorizedException('Active Trainer account not found for this Email or Trainer ID.');
      }
      if (trainer.college && trainer.college.status !== RecordStatus.ACTIVE) {
        throw new ForbiddenException('Your assigned college is currently inactive.');
      }
      userId = trainer.userId;
      collegeId = trainer.collegeId;
      sfUsernameHint = trainer.salesforceProductionUsername;
    } else {
      const coord = await this.prisma.coordinator.findFirst({
        where: {
          deletedAt: null,
          OR: [
            { email: lower },
            { coordinatorCode: clean.toUpperCase() },
            { salesforceProductionUsername: lower },
          ],
        },
        include: { user: true, college: true },
      });
      if (!coord || coord.status !== RecordStatus.ACTIVE || !coord.user?.isActive) {
        await this.auditLogs.logLogin({
          identifier: clean,
          authFlow: 'COORDINATOR_PRODUCTION_OAUTH',
          status: LoginStatus.FAILED,
          failureReason: coord ? 'Coordinator account is inactive' : 'Coordinator not found',
          ...meta,
        });
        throw new UnauthorizedException('Active Coordinator account not found for this Email or Coordinator ID.');
      }
      if (!coord.college || coord.college.status !== RecordStatus.ACTIVE) {
        throw new ForbiddenException('Your assigned college is currently inactive.');
      }
      userId = coord.userId;
      collegeId = coord.collegeId;
      sfUsernameHint = coord.salesforceProductionUsername;
    }

    const { codeVerifier, codeChallenge } = this.sfOAuth.generatePkcePair();
    const state = this.encryption.generateRandomToken(32);

    await this.prisma.oAuthState.create({
      data: {
        state,
        codeVerifier,
        flowType:
          role === 'TRAINER' ? OAuthFlowType.TRAINER_PRODUCTION : OAuthFlowType.COORDINATOR_PRODUCTION,
        expectedUserId: userId,
        salesforceOrgId: prodOrg.id,
        frontendOrigin: meta?.frontendOrigin || null,
        redirectPath: role === 'TRAINER' ? '/trainer/dashboard' : '/coordinator/dashboard',
        ipAddress: meta?.ipAddress || null,
        userAgent: meta?.userAgent || null,
        expiresAt: new Date(Date.now() + 10 * 60_000),
      },
    });

    const authorizationUrl = this.sfOAuth.buildAuthorizationUrl({
      loginUrl: prodOrg.loginUrl,
      clientId: prodOrg.configuration.oauthClientId,
      callbackUrl: prodOrg.configuration.callbackUrl,
      scopes: prodOrg.configuration.scopes,
      state,
      codeChallenge,
      loginHint: sfUsernameHint || undefined,
    });

    return { authorizationUrl, orgName: prodOrg.name, userId, collegeId };
  }

  async initiateAdminSandboxPkce(
    actorUserId: string,
    roleCode: RoleCode,
    sandboxId: string,
    meta?: { ipAddress?: string; userAgent?: string; frontendOrigin?: string },
  ) {
    if (roleCode !== RoleCode.SUPER_ADMIN && roleCode !== RoleCode.ADMIN) {
      throw new ForbiddenException('Only Administrators can authorize a Sandbox integration.');
    }

    const sandbox = await this.prisma.salesforceOrg.findFirst({
      where: { id: sandboxId, deletedAt: null, orgKind: OrgKind.SANDBOX, status: RecordStatus.ACTIVE },
      include: { configuration: true },
    });
    if (!sandbox || !sandbox.configuration) {
      throw new BadRequestException('Target Salesforce Sandbox is inactive or missing OAuth configuration.');
    }

    const { codeVerifier, codeChallenge } = this.sfOAuth.generatePkcePair();
    const state = this.encryption.generateRandomToken(32);

    await this.prisma.oAuthState.create({
      data: {
        state,
        codeVerifier,
        flowType: OAuthFlowType.ADMIN_SANDBOX,
        expectedUserId: actorUserId,
        salesforceOrgId: sandbox.id,
        frontendOrigin: meta?.frontendOrigin || null,
        redirectPath: '/admin/sandboxes',
        ipAddress: meta?.ipAddress || null,
        userAgent: meta?.userAgent || null,
        expiresAt: new Date(Date.now() + 10 * 60_000),
      },
    });

    const authorizationUrl = this.sfOAuth.buildAuthorizationUrl({
      loginUrl: sandbox.loginUrl,
      clientId: sandbox.configuration.oauthClientId,
      callbackUrl: sandbox.configuration.callbackUrl,
      scopes: sandbox.configuration.scopes,
      state,
      codeChallenge,
    });

    return {
      authorizationUrl,
      sandboxName: sandbox.name,
      orgId: sandbox.orgId,
    };
  }

  async handleSalesforceCallback(
    params: { code?: string; state?: string; error?: string; errorDescription?: string },
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    if (params.error) {
      throw new UnauthorizedException(params.errorDescription || params.error);
    }
    if (!params.code || !params.state) {
      throw new BadRequestException('Missing authorization code or state parameter.');
    }

    const oauthState = await this.prisma.oAuthState.findUnique({
      where: { state: params.state },
      include: {
        salesforceOrg: { include: { configuration: true } },
        student: {
          include: {
            college: true,
            assignments: { where: { isActive: true }, take: 1 },
          },
        },
      },
    });

    if (!oauthState || oauthState.usedAt || oauthState.expiresAt <= new Date()) {
      throw new UnauthorizedException('OAuth state is invalid, already used, or expired.');
    }

    // Mark state as consumed immediately
    await this.prisma.oAuthState.update({
      where: { id: oauthState.id },
      data: { usedAt: new Date() },
    });

    const org = oauthState.salesforceOrg;
    if (!org || !org.configuration || org.status !== RecordStatus.ACTIVE) {
      throw new UnauthorizedException('Target Salesforce organization is inactive or unconfigured.');
    }

    const tokenRes = await this.sfOAuth.exchangeAuthorizationCode({
      loginUrl: org.loginUrl,
      clientId: org.configuration.oauthClientId,
      clientSecretEnc: org.configuration.oauthClientSecretEnc,
      callbackUrl: org.configuration.callbackUrl,
      code: params.code,
      codeVerifier: oauthState.codeVerifier,
    });

    const identity = await this.sfOAuth.fetchUserIdentity(tokenRes.instanceUrl || org.instanceUrl, tokenRes.accessToken);

    // 1. Admin PKCE authorization for a specific Sandbox org (never touches student tokens or production auth)
    if (oauthState.flowType === OAuthFlowType.ADMIN_SANDBOX) {
      if (org.orgKind !== OrgKind.SANDBOX) {
        throw new ForbiddenException('Admin Sandbox PKCE must target a Sandbox org.');
      }
      const adminUser = oauthState.expectedUserId
        ? await this.prisma.user.findFirst({
            where: { id: oauthState.expectedUserId, isActive: true, deletedAt: null },
            include: { role: true },
          })
        : null;
      if (!adminUser || (adminUser.role?.code !== RoleCode.SUPER_ADMIN && adminUser.role?.code !== RoleCode.ADMIN)) {
        throw new ForbiddenException('Admin authorization context is invalid or inactive.');
      }

      if (org.orgId.startsWith('PENDING_')) {
        await this.prisma.$transaction([
          this.prisma.salesforceOrg.update({
            where: { id: org.id },
            data: { orgId: identity.organizationId },
          }),
          this.prisma.student.updateMany({
            where: { assignedSandboxId: org.id, deletedAt: null },
            data: { salesforceOrganizationId: identity.organizationId },
          }),
        ]);
      } else if (normalizeSfId(identity.organizationId) !== normalizeSfId(org.orgId)) {
        throw new ForbiddenException(
          `Authenticated Salesforce org (${identity.organizationId}) does not match configured Sandbox org (${org.orgId}).`,
        );
      }

      const now = new Date();
      await this.prisma.salesforceOAuthConnection.upsert({
        where: { userId_salesforceOrgId: { userId: adminUser.id, salesforceOrgId: org.id } },
        update: {
          salesforceUserId: identity.userId,
          salesforceUsername: identity.username,
          accessTokenEnc: this.encryption.encrypt(tokenRes.accessToken),
          refreshTokenEnc: tokenRes.refreshToken ? this.encryption.encrypt(tokenRes.refreshToken) : null,
          instanceUrl: tokenRes.instanceUrl || org.instanceUrl,
          scope: tokenRes.scope,
          expiresAt: new Date(now.getTime() + 45 * 60_000),
          lastVerifiedAt: now,
          isRevoked: false,
        },
        create: {
          userId: adminUser.id,
          salesforceOrgId: org.id,
          salesforceUserId: identity.userId,
          salesforceUsername: identity.username,
          accessTokenEnc: this.encryption.encrypt(tokenRes.accessToken),
          refreshTokenEnc: tokenRes.refreshToken ? this.encryption.encrypt(tokenRes.refreshToken) : null,
          instanceUrl: tokenRes.instanceUrl || org.instanceUrl,
          scope: tokenRes.scope,
          expiresAt: new Date(now.getTime() + 45 * 60_000),
        },
      });

      await this.prisma.sandboxConfiguration.update({
        where: { salesforceOrgId: org.id },
        data: {
          lastTestedAt: now,
          lastTestStatus: 'Connected',
          lastTestMessage: `Verified Admin PKCE OAuth connection to ${org.name} (${identity.organizationId}) as ${identity.username}.`,
        },
      });

      await this.auditLogs.logAction({
        userId: adminUser.id,
        action: 'ADMIN_SANDBOX_PKCE_CONNECTED',
        sandboxOrgId: org.id,
        metadata: { organizationId: identity.organizationId, username: identity.username },
        ...meta,
      });

      return {
        session: null,
        redirectPath: oauthState.redirectPath || '/admin/sandboxes',
        frontendOrigin: oauthState.frontendOrigin || null,
      };
    }

    // 2. Validate Organization ID strictly matches expected org for Student / Staff flows
    if (org.orgId.startsWith('PENDING_')) {
      throw new ForbiddenException(
        `Sandbox "${org.name}" Organization ID has not been verified yet. Ask an Admin to connect Admin PKCE or set Client Credentials Run-As first.`,
      );
    }
    if (normalizeSfId(identity.organizationId) !== normalizeSfId(org.orgId)) {
      await this.auditLogs.logLogin({
        studentId: oauthState.studentId,
        collegeId: oauthState.student?.collegeId,
        salesforceOrgId: org.id,
        identifier: identity.username,
        authFlow: oauthState.flowType,
        status: LoginStatus.FAILED,
        failureReason: `Sandbox org mismatch: expected ${org.orgId}, got ${identity.organizationId}`,
        ...meta,
      });
      await this.auditLogs.logAction({
        action: 'SANDBOX_ORG_MISMATCH',
        status: 'FAILED',
        studentId: oauthState.studentId,
        sandboxOrgId: org.id,
        failureReason: `Authenticated org ${identity.organizationId} does not match assigned org ${org.orgId}`,
        ...meta,
      });
      throw new ForbiddenException(
        'Authenticated Salesforce user belongs to a different organization than your assigned Sandbox.',
      );
    }

    // 2. Flow-specific validation
    if (oauthState.flowType === OAuthFlowType.STUDENT_SANDBOX) {
      if (org.orgKind !== OrgKind.SANDBOX) {
        throw new ForbiddenException('Students may only authenticate against an assigned Salesforce Sandbox org.');
      }
      const student = oauthState.student;
      if (!student || student.status !== RecordStatus.ACTIVE || student.deletedAt) {
        throw new ForbiddenException('Student account is inactive.');
      }
      if (oauthState.expectedUserId && student.userId !== oauthState.expectedUserId) {
        throw new ForbiddenException('OAuth session user mismatch.');
      }
      if (student.college.status !== RecordStatus.ACTIVE) {
        throw new ForbiddenException('Associated college is inactive.');
      }
      const activeAssign = student.assignments[0];
      if (!activeAssign || !activeAssign.isActive || student.assignedSandboxId !== org.id) {
        throw new ForbiddenException('Student Sandbox assignment is inactive or invalid.');
      }

      const usernameMismatch =
        student.salesforceUsername.toLowerCase() !== identity.username.toLowerCase();
      const userIdMismatch =
        Boolean(student.salesforceUserId) &&
        normalizeSfId(student.salesforceUserId) !== normalizeSfId(identity.userId);

      if (usernameMismatch || userIdMismatch) {
        await this.prisma.student.update({
          where: { id: student.id },
          data: {
            verificationStatus: VerificationStatus.MISMATCH,
            lastLoginAttemptAt: new Date(),
          },
        });
        await this.auditLogs.logLogin({
          userId: student.userId,
          studentId: student.id,
          collegeId: student.collegeId,
          salesforceOrgId: org.id,
          identifier: identity.username,
          authFlow: oauthState.flowType,
          status: LoginStatus.FAILED,
          failureReason: `Salesforce identity mismatch: expected ${student.salesforceUsername}, got ${identity.username}`,
          ...meta,
        });
        await this.auditLogs.logAction({
          userId: student.userId,
          action: 'SALESFORCE_IDENTITY_MISMATCH',
          status: 'FAILED',
          collegeId: student.collegeId,
          studentId: student.id,
          sandboxOrgId: org.id,
          failureReason: `Expected ${student.salesforceUsername} (${student.salesforceUserId || 'unverified'}), received ${identity.username} (${identity.userId})`,
          ...meta,
        });
        throw new ForbiddenException(
          `Salesforce identity mismatch: signed in as "${identity.username}", expected "${student.salesforceUsername}".`,
        );
      }

      // Valid student identity: update verification, store encrypted tokens, create session
      const now = new Date();
      await this.prisma.$transaction(async (tx) => {
        await tx.student.update({
          where: { id: student.id },
          data: {
            salesforceUserId: identity.userId,
            salesforceOrganizationId: identity.organizationId,
            salesforceSandboxName: org.name,
            salesforceEmail: student.salesforceEmail || identity.email || null,
            verificationStatus: VerificationStatus.VERIFIED,
            lastSuccessfulLoginAt: now,
            lastLoginAttemptAt: now,
          },
        });
        await tx.user.update({
          where: { id: student.userId },
          data: {
            salesforceUserId: identity.userId,
            lastLoginAt: new Date(),
          },
        });
        await tx.invitation.updateMany({
          where: { studentId: student.id, status: InvitationStatus.SENT },
          data: { status: InvitationStatus.ACCEPTED, acceptedAt: new Date() },
        });
        await tx.salesforceOAuthConnection.upsert({
          where: { userId_salesforceOrgId: { userId: student.userId, salesforceOrgId: org.id } },
          update: {
            salesforceUserId: identity.userId,
            salesforceUsername: identity.username,
            salesforceEmail: identity.email || student.salesforceEmail || null,
            salesforceOrgName: org.name,
            environmentType: org.sandboxType || org.orgKind || 'DEVELOPER',
            connectionStatus: 'VERIFIED',
            verificationError: null,
            accessTokenEnc: this.encryption.encrypt(tokenRes.accessToken),
            refreshTokenEnc: tokenRes.refreshToken ? this.encryption.encrypt(tokenRes.refreshToken) : null,
            instanceUrl: tokenRes.instanceUrl || org.instanceUrl,
            scope: tokenRes.scope,
            expiresAt: new Date(now.getTime() + 2 * 3600_000),
            lastVerifiedAt: new Date(),
            isRevoked: false,
          },
          create: {
            userId: student.userId,
            salesforceOrgId: org.id,
            salesforceUserId: identity.userId,
            salesforceUsername: identity.username,
            salesforceEmail: identity.email || student.salesforceEmail || null,
            salesforceOrgName: org.name,
            environmentType: org.sandboxType || org.orgKind || 'DEVELOPER',
            connectionStatus: 'VERIFIED',
            verificationError: null,
            accessTokenEnc: this.encryption.encrypt(tokenRes.accessToken),
            refreshTokenEnc: tokenRes.refreshToken ? this.encryption.encrypt(tokenRes.refreshToken) : null,
            instanceUrl: tokenRes.instanceUrl || org.instanceUrl,
            scope: tokenRes.scope,
            expiresAt: new Date(now.getTime() + 2 * 3600_000),
          },
        });
      });

      const session = await this.createSessionRecord({
        userId: student.userId,
        roleCode: RoleCode.STUDENT,
        studentId: student.id,
        salesforceOrgId: org.id,
        verifiedOrgId: org.orgId,
        ...meta,
      });

      await this.auditLogs.logLogin({
        userId: student.userId,
        studentId: student.id,
        collegeId: student.collegeId,
        salesforceOrgId: org.id,
        identifier: identity.username,
        authFlow: oauthState.flowType,
        status: LoginStatus.SUCCESS,
        ...meta,
      });
      await this.auditLogs.logAction({
        userId: student.userId,
        action: 'LOGIN_SUCCESS',
        collegeId: student.collegeId,
        studentId: student.id,
        sandboxOrgId: org.id,
        ...meta,
      });

      return {
        session,
        redirectPath: oauthState.redirectPath || '/student/dashboard',
        frontendOrigin: oauthState.frontendOrigin || null,
      };
    }

    // 3. Trainer or Coordinator via Salesforce Production Org
    if (org.orgKind !== OrgKind.PRODUCTION) {
      throw new ForbiddenException('Trainers and Coordinators must authenticate against the Salesforce Production org.');
    }

    const isTrainer = oauthState.flowType === OAuthFlowType.TRAINER_PRODUCTION;
    const staffUser = isTrainer
      ? await this.prisma.trainer.findFirst({
          where: {
            salesforceProductionUsername: { equals: identity.username, mode: 'insensitive' },
            deletedAt: null,
          },
          include: {
            user: true,
            college: true,
            batches: { where: { deletedAt: null }, include: { college: true } },
          },
        })
      : await this.prisma.coordinator.findFirst({
          where: {
            salesforceProductionUsername: { equals: identity.username, mode: 'insensitive' },
            deletedAt: null,
          },
          include: {
            user: true,
            college: true,
          },
        });

    if (!staffUser || staffUser.status !== RecordStatus.ACTIVE || !staffUser.user?.isActive) {
      await this.auditLogs.logLogin({
        userId: staffUser?.userId,
        collegeId: staffUser?.collegeId,
        salesforceOrgId: org.id,
        identifier: identity.username,
        authFlow: oauthState.flowType,
        status: LoginStatus.FAILED,
        failureReason: staffUser
          ? `${isTrainer ? 'Trainer' : 'Coordinator'} account is inactive`
          : `No registered ${isTrainer ? 'Trainer' : 'Coordinator'} matched Salesforce username ${identity.username}`,
        ...meta,
      });
      throw new ForbiddenException(
        staffUser
          ? `Your ${isTrainer ? 'Trainer' : 'Coordinator'} account is inactive.`
          : `No active ${isTrainer ? 'Trainer' : 'Coordinator'} record matches Salesforce Production username "${identity.username}".`,
      );
    }

    if (oauthState.expectedUserId && staffUser.userId !== oauthState.expectedUserId) {
      await this.auditLogs.logLogin({
        userId: staffUser.userId,
        collegeId: staffUser.collegeId,
        salesforceOrgId: org.id,
        identifier: identity.username,
        authFlow: oauthState.flowType,
        status: LoginStatus.FAILED,
        failureReason: `Authenticated Salesforce user (${identity.username}) does not match initiated ${isTrainer ? 'Trainer' : 'Coordinator'} account`,
        ...meta,
      });
      await this.auditLogs.logAction({
        userId: staffUser.userId,
        action: 'STAFF_IDENTITY_MISMATCH',
        status: 'FAILED',
        collegeId: staffUser.collegeId,
        sandboxOrgId: org.id,
        failureReason: `Expected user ${oauthState.expectedUserId}, received ${staffUser.userId} (${identity.username})`,
        ...meta,
      });
      throw new ForbiddenException(
        `Salesforce identity mismatch: authenticated user "${identity.username}" does not match the account that initiated sign-in.`,
      );
    }

    if (
      staffUser.salesforceUserId &&
      normalizeSfId(staffUser.salesforceUserId) !== normalizeSfId(identity.userId)
    ) {
      await this.auditLogs.logLogin({
        userId: staffUser.userId,
        collegeId: staffUser.collegeId,
        salesforceOrgId: org.id,
        identifier: identity.username,
        authFlow: oauthState.flowType,
        status: LoginStatus.FAILED,
        failureReason: `Salesforce User ID mismatch: expected ${staffUser.salesforceUserId}, got ${identity.userId}`,
        ...meta,
      });
      throw new ForbiddenException('Salesforce User ID does not match the linked Production user.');
    }

    if (staffUser.college && staffUser.college.status !== RecordStatus.ACTIVE) {
      throw new ForbiddenException('Your assigned college is currently inactive.');
    }

    if (isTrainer) {
      const trainer = staffUser as typeof staffUser & {
        batches?: Array<{ id: string; code: string; collegeId: string; college: { status: RecordStatus } }>;
      };
      const batches = trainer.batches || [];
      if (batches.length > 0 && batches.every((b) => b.college?.status !== RecordStatus.ACTIVE)) {
        throw new ForbiddenException('All colleges linked to your assigned batches are inactive.');
      }
    } else if (!staffUser.college) {
      throw new ForbiddenException('Coordinator must be assigned to an active college.');
    }

    await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      if (isTrainer) {
        await tx.trainer.update({
          where: { id: staffUser.id },
          data: { salesforceUserId: identity.userId, lastLoginAt: now },
        });
      } else {
        await tx.coordinator.update({
          where: { id: staffUser.id },
          data: { salesforceUserId: identity.userId, lastLoginAt: now },
        });
      }
      await tx.user.update({
        where: { id: staffUser.userId },
        data: { salesforceUserId: identity.userId, lastLoginAt: now },
      });
      await tx.salesforceOAuthConnection.upsert({
        where: { userId_salesforceOrgId: { userId: staffUser.userId, salesforceOrgId: org.id } },
        update: {
          salesforceUserId: identity.userId,
          salesforceUsername: identity.username,
          accessTokenEnc: this.encryption.encrypt(tokenRes.accessToken),
          refreshTokenEnc: tokenRes.refreshToken ? this.encryption.encrypt(tokenRes.refreshToken) : null,
          instanceUrl: tokenRes.instanceUrl || org.instanceUrl,
          scope: tokenRes.scope,
          lastVerifiedAt: new Date(),
          isRevoked: false,
        },
        create: {
          userId: staffUser.userId,
          salesforceOrgId: org.id,
          salesforceUserId: identity.userId,
          salesforceUsername: identity.username,
          accessTokenEnc: this.encryption.encrypt(tokenRes.accessToken),
          refreshTokenEnc: tokenRes.refreshToken ? this.encryption.encrypt(tokenRes.refreshToken) : null,
          instanceUrl: tokenRes.instanceUrl || org.instanceUrl,
          scope: tokenRes.scope,
        },
      });
    });

    const session = await this.createSessionRecord({
      userId: staffUser.userId,
      roleCode: isTrainer ? RoleCode.TRAINER : RoleCode.COLLEGE_COORDINATOR,
      salesforceOrgId: org.id,
      verifiedOrgId: org.orgId,
      ...meta,
    });

    await this.auditLogs.logLogin({
      userId: staffUser.userId,
      collegeId: staffUser.collegeId,
      salesforceOrgId: org.id,
      identifier: identity.username,
      authFlow: oauthState.flowType,
      status: LoginStatus.SUCCESS,
      ...meta,
    });
    await this.auditLogs.logAction({
      userId: staffUser.userId,
      action: 'LOGIN_SUCCESS',
      collegeId: staffUser.collegeId,
      sandboxOrgId: org.id,
      metadata: {
        role: isTrainer ? 'TRAINER' : 'COORDINATOR',
        email: staffUser.email,
        salesforceUsername: identity.username,
        assignedBatchCount: isTrainer ? ((staffUser as any).batches?.length || 0) : undefined,
      },
      ...meta,
    });

    return {
      session,
      redirectPath: isTrainer ? '/trainer/dashboard' : '/coordinator/dashboard',
      frontendOrigin: oauthState.frontendOrigin || null,
    };
  }

  async getSessionProfile(userId: string) {
    const profile = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        salesforceUserId: true,
        salesforceUsername: true,
        trailblazerUsername: true,
        lastLoginAt: true,
        role: {
          select: {
            code: true,
            name: true,
            permissions: { select: { permission: { select: { code: true } } } },
          },
        },
        studentProfile: {
          include: {
            college: { select: { id: true, name: true, code: true, status: true } },
            course: { select: { id: true, name: true, code: true } },
            batch: { select: { id: true, name: true, code: true } },
            trainer: { select: { id: true, fullName: true, email: true } },
            assignedSandbox: {
              select: {
                id: true,
                name: true,
                orgId: true,
                instanceUrl: true,
                sandboxType: true,
                status: true,
                configuration: { select: { apiVersion: true } },
              },
            },
          },
        },
        trainerProfile: {
          include: {
            college: { select: { id: true, name: true, code: true } },
          },
        },
        coordinatorProfile: {
          include: {
            college: { select: { id: true, name: true, code: true } },
          },
        },
      },
    });
    if (!profile) return null;
    const { passwordHash, ...safeProfile } = profile;
    return {
      ...safeProfile,
      hasPassword: Boolean(passwordHash),
    };
  }

  async logoutSession(sessionId: string, userId: string, meta?: { ipAddress?: string; userAgent?: string }) {
    await this.prisma.studentSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date(), revokeReason: 'User signed out' },
    });
    await this.auditLogs.logAction({
      userId,
      action: 'LOGOUT',
      ...meta,
    });
    return { ok: true };
  }

  async revokeUserSessions(targetUserId: string, actorUserId: string, reason?: string) {
    await this.prisma.studentSession.updateMany({
      where: { userId: targetUserId, revokedAt: null },
      data: { revokedAt: new Date(), revokeReason: reason || 'Revoked by administrator' },
    });
    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'SESSION_REVOKED',
      metadata: { targetUserId, reason },
    });
    return { ok: true };
  }
}
