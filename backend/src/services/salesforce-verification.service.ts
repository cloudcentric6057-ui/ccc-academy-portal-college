import {
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
} from '../lib/errors';
import { OrgKind, RecordStatus, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../lib/prisma';
import { AuthenticatedContextUser } from '../lib/auth';
import { canonicalizeSalesforceUrl, normalizeSfId, SalesforceOAuthService } from './salesforce-oauth.service';

export type CanonicalSfStatus =
  | 'NOT_CONNECTED'
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'CONNECTION_EXPIRED'
  | 'REVOKED'
  | 'VERIFICATION_FAILED'
  | 'CONNECTION_ERROR';

export const SF_STATUS_LABELS: Record<CanonicalSfStatus, string> = {
  NOT_CONNECTED: 'Not Connected',
  PENDING_VERIFICATION: 'Pending Verification',
  VERIFIED: 'Verified',
  CONNECTION_EXPIRED: 'Connection Expired',
  REVOKED: 'Revoked',
  VERIFICATION_FAILED: 'Verification Failed',
  CONNECTION_ERROR: 'Connection Error',
};

export const UNVERIFIED_STUDENT_NOTICE =
  'Your Salesforce Sandbox account has not been verified yet. Please connect and verify your Salesforce account to access your Salesforce performance data.';

export interface SalesforceConnectionStatusDto {
  verified: boolean;
  status: CanonicalSfStatus;
  statusLabel: string;
  message: string;
  studentId: string | null;
  orgId: string | null;
  orgName: string | null;
  salesforceUsername: string | null;
  salesforceEmail: string | null;
  salesforceUserId: string | null;
  instanceUrl: string | null;
  environmentType: string | null;
  connectionStatus: CanonicalSfStatus;
  verificationStatus: string;
  lastVerifiedAt: string | null;
  lastSyncedAt: string | null;
  tokenExpiresAt: string | null;
  hasRefreshToken: boolean;
  errorMessage: string | null;
}

export class SalesforceVerificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sfOAuth?: SalesforceOAuthService,
  ) {}

  /**
   * Evaluates a single student's Salesforce Sandbox verification & connection state.
   * Never exposes OAuth tokens or client secrets.
   */
  evaluateStudentConnection(
    student: any,
    conn?: any | null,
    latestSync?: any | null,
    opts?: { oauthLookupSupported?: boolean },
  ): SalesforceConnectionStatusDto {
    const now = new Date();
    const sandbox = student?.assignedSandbox || conn?.salesforceOrg || null;
    const rawVerStatus = String(student?.verificationStatus || 'PENDING').toUpperCase();
    const environmentType =
      conn?.environmentType ||
      sandbox?.sandboxType ||
      sandbox?.orgKind ||
      null;
    const instanceUrl =
      conn?.instanceUrl || sandbox?.instanceUrl
        ? canonicalizeSalesforceUrl(conn?.instanceUrl || sandbox?.instanceUrl)
        : null;
    const orgId = sandbox?.orgId || student?.salesforceOrganizationId || null;
    const orgName =
      conn?.salesforceOrgName ||
      sandbox?.name ||
      student?.salesforceSandboxName ||
      null;
    const sfUsername = conn?.salesforceUsername || student?.salesforceUsername || null;
    const sfEmail = conn?.salesforceEmail || student?.salesforceEmail || null;
    const sfUserId = conn?.salesforceUserId || student?.salesforceUserId || null;
    const lastVerifiedAt = conn?.lastVerifiedAt
      ? new Date(conn.lastVerifiedAt).toISOString()
      : null;
    const lastSyncedAt =
      conn?.lastSyncedAt || latestSync?.completedAt || latestSync?.startedAt
        ? new Date(
            conn?.lastSyncedAt || latestSync?.completedAt || latestSync?.startedAt,
          ).toISOString()
        : null;
    const tokenExpiresAt = conn?.expiresAt
      ? new Date(conn.expiresAt).toISOString()
      : null;
    const hasRefreshToken = Boolean(conn?.refreshTokenEnc);
    const oauthLookupSupported = opts?.oauthLookupSupported !== false;

    const build = (
      status: CanonicalSfStatus,
      message: string,
      errorMessage: string | null = null,
    ): SalesforceConnectionStatusDto => ({
      verified: status === 'VERIFIED',
      status,
      statusLabel: SF_STATUS_LABELS[status],
      message,
      studentId: student?.id || null,
      orgId,
      orgName,
      salesforceUsername: sfUsername,
      salesforceEmail: sfEmail,
      salesforceUserId: sfUserId,
      instanceUrl,
      environmentType: environmentType ? String(environmentType) : null,
      connectionStatus: status,
      verificationStatus: rawVerStatus,
      lastVerifiedAt,
      lastSyncedAt,
      tokenExpiresAt,
      hasRefreshToken,
      errorMessage,
    });

    if (!student?.assignedSandboxId || !sandbox) {
      return build('NOT_CONNECTED', UNVERIFIED_STUDENT_NOTICE);
    }

    if (rawVerStatus === VerificationStatus.REVOKED || conn?.isRevoked) {
      return build(
        'REVOKED',
        'Your Salesforce Sandbox connection has been revoked. Please reconnect via Salesforce PKCE.',
        conn?.verificationError || 'Salesforce OAuth connection revoked.',
      );
    }

    if (rawVerStatus === VerificationStatus.MISMATCH || rawVerStatus === 'FAILED') {
      return build(
        'VERIFICATION_FAILED',
        conn?.verificationError ||
          'Salesforce Sandbox identity verification failed. Please verify with your assigned Sandbox credentials.',
        conn?.verificationError || 'Salesforce user or organization mismatch.',
      );
    }

    if (rawVerStatus === 'EXPIRED') {
      return build(
        'CONNECTION_EXPIRED',
        'Your Salesforce Sandbox connection has expired. Please reconnect via Salesforce PKCE.',
        conn?.verificationError || 'OAuth token expired.',
      );
    }

    if (rawVerStatus === 'ERROR') {
      return build(
        'CONNECTION_ERROR',
        conn?.verificationError ||
          'Salesforce Sandbox connection encountered an error. Please retry verification.',
        conn?.verificationError || 'Sandbox connection error.',
      );
    }

    if (sandbox.orgKind && sandbox.orgKind !== OrgKind.SANDBOX) {
      return build(
        'CONNECTION_ERROR',
        'Sandbox isolation error: assigned org is not a Salesforce Sandbox.',
        'Assigned org is not a Sandbox.',
      );
    }

    if (sandbox.status && sandbox.status !== RecordStatus.ACTIVE) {
      return build(
        'CONNECTION_ERROR',
        'Your assigned Salesforce Sandbox organization is currently inactive.',
        'Assigned Sandbox org is inactive.',
      );
    }

    // Check explicit OAuth connection when present (or required in real DB mode)
    if (conn) {
      const connStatus = String(conn.connectionStatus || '').toUpperCase();
      if (connStatus === 'REVOKED') {
        return build(
          'REVOKED',
          'Your Salesforce Sandbox connection has been revoked. Please reconnect via Salesforce PKCE.',
          conn.verificationError || 'Connection revoked.',
        );
      }
      if (connStatus === 'FAILED' || connStatus === 'VERIFICATION_FAILED') {
        return build(
          'VERIFICATION_FAILED',
          conn.verificationError || 'Salesforce identity verification failed.',
          conn.verificationError || 'Verification failed.',
        );
      }
      if (connStatus === 'ERROR' || connStatus === 'CONNECTION_ERROR') {
        return build(
          'CONNECTION_ERROR',
          conn.verificationError || 'Unable to reach Salesforce Sandbox.',
          conn.verificationError || 'Connection error.',
        );
      }

      if (conn.expiresAt && new Date(conn.expiresAt) <= now && !conn.refreshTokenEnc) {
        return build(
          'CONNECTION_EXPIRED',
          'Your Salesforce Sandbox connection has expired. Please reconnect via Salesforce PKCE.',
          'OAuth access token expired and no refresh token is available.',
        );
      }

      if (sandbox.orgId && String(sandbox.orgId).startsWith('PENDING_')) {
        return build(
          'PENDING_VERIFICATION',
          UNVERIFIED_STUDENT_NOTICE,
          'Target Sandbox Org ID is still pending verification.',
        );
      }

      if (
        sandbox.orgId &&
        student.salesforceOrganizationId &&
        normalizeSfId(sandbox.orgId) !== normalizeSfId(student.salesforceOrganizationId)
      ) {
        return build(
          'VERIFICATION_FAILED',
          'Connected Salesforce Org ID does not match your assigned Sandbox.',
          'Organization ID mismatch.',
        );
      }

      if (
        conn.salesforceUsername &&
        student.salesforceUsername &&
        conn.salesforceUsername.toLowerCase() !== student.salesforceUsername.toLowerCase()
      ) {
        return build(
          'VERIFICATION_FAILED',
          'Connected Salesforce username does not match your registered Sandbox username.',
          'Salesforce username mismatch.',
        );
      }

      if (rawVerStatus === VerificationStatus.VERIFIED) {
        return build(
          'VERIFIED',
          'Salesforce Sandbox account is connected and verified.',
        );
      }

      return build('PENDING_VERIFICATION', UNVERIFIED_STUDENT_NOTICE);
    }

    // No SalesforceOAuthConnection record found for this student + assignedSandboxId
    if (!oauthLookupSupported && rawVerStatus === VerificationStatus.VERIFIED) {
      return build(
        'VERIFIED',
        'Salesforce Sandbox account is connected and verified.',
      );
    }

    if (
      rawVerStatus === VerificationStatus.PENDING ||
      rawVerStatus === VerificationStatus.VERIFIED ||
      student.lastLoginAttemptAt
    ) {
      return build('PENDING_VERIFICATION', UNVERIFIED_STUDENT_NOTICE);
    }

    return build('NOT_CONNECTED', UNVERIFIED_STUDENT_NOTICE);
  }

  private async tryAutoRenewStudent(studentId: string): Promise<boolean> {
    if (!this.sfOAuth || typeof this.sfOAuth.ensureStudentAccessToken !== 'function') {
      return false;
    }
    try {
      const res = await this.sfOAuth.ensureStudentAccessToken(studentId);
      return Boolean(res?.accessToken);
    } catch {
      return false;
    }
  }

  private async loadStudentVerificationInputs(studentId: string) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, deletedAt: null },
      include: {
        assignedSandbox: {
          select: {
            id: true,
            name: true,
            orgId: true,
            instanceUrl: true,
            orgKind: true,
            sandboxType: true,
            status: true,
            configuration: { select: { oauthClientId: true } },
          },
        },
      },
    });
    if (!student) {
      throw new NotFoundException('Student profile not found.');
    }

    const oauthLookupSupported = Boolean(
      this.prisma.salesforceOAuthConnection?.findUnique ||
        this.prisma.salesforceOAuthConnection?.findFirst,
    );

    let conn: any = null;
    if (student.assignedSandboxId && student.userId) {
      if (this.prisma.salesforceOAuthConnection?.findUnique) {
        conn = await this.prisma.salesforceOAuthConnection
          .findUnique({
            where: {
              userId_salesforceOrgId: {
                userId: student.userId,
                salesforceOrgId: student.assignedSandboxId,
              },
            },
            include: {
              salesforceOrg: {
                select: {
                  id: true,
                  name: true,
                  orgId: true,
                  instanceUrl: true,
                  orgKind: true,
                  sandboxType: true,
                  status: true,
                },
              },
            },
          })
          .catch(() => null);
      } else if (this.prisma.salesforceOAuthConnection?.findFirst) {
        conn = await this.prisma.salesforceOAuthConnection
          .findFirst({
            where: {
              userId: student.userId,
              salesforceOrgId: student.assignedSandboxId,
            },
          })
          .catch(() => null);
      }
    }

    const latestSync =
      student.assignedSandboxId && this.prisma.metadataSyncHistory?.findFirst
        ? await this.prisma.metadataSyncHistory
            .findFirst({
              where: { salesforceOrgId: student.assignedSandboxId, status: 'SUCCESS' },
              orderBy: { completedAt: 'desc' },
              select: { startedAt: true, completedAt: true },
            })
            .catch(() => null)
        : null;

    return { student, conn, latestSync, oauthLookupSupported };
  }

  async resolveForStudent(studentId: string): Promise<SalesforceConnectionStatusDto> {
    let inputs = await this.loadStudentVerificationInputs(studentId);
    const evaluated = this.evaluateStudentConnection(
      inputs.student,
      inputs.conn,
      inputs.latestSync,
      { oauthLookupSupported: inputs.oauthLookupSupported },
    );

    const canAutoGenerate =
      evaluated.status === 'CONNECTION_EXPIRED' ||
      (evaluated.status === 'PENDING_VERIFICATION' &&
        Boolean(inputs.student.assignedSandbox?.configuration?.oauthClientId));

    if (canAutoGenerate && (await this.tryAutoRenewStudent(studentId))) {
      inputs = await this.loadStudentVerificationInputs(studentId);
      return this.evaluateStudentConnection(
        inputs.student,
        inputs.conn,
        inputs.latestSync,
        { oauthLookupSupported: inputs.oauthLookupSupported },
      );
    }

    return evaluated;
  }

  async batchAutoRenewExpiredStudents(
    evaluations: Map<string, SalesforceConnectionStatusDto>,
    maxBatch = 5,
  ): Promise<void> {
    if (!this.sfOAuth || typeof this.sfOAuth.ensureStudentAccessToken !== 'function') {
      return;
    }
    const expiredIds: string[] = [];
    for (const [studentId, status] of evaluations.entries()) {
      if (status?.status === 'CONNECTION_EXPIRED') {
        expiredIds.push(studentId);
        if (expiredIds.length >= maxBatch) break;
      }
    }
    if (expiredIds.length === 0) return;

    await Promise.all(
      expiredIds.map(async (studentId) => {
        try {
          const updated = await this.resolveForStudent(studentId);
          evaluations.set(studentId, updated);
        } catch {
          // Leave existing evaluation unchanged if auto-renewal cannot succeed
        }
      }),
    );
  }

  /**
   * Efficiently evaluates verification states across a list of students in O(1) DB round-trips.
   */
  async batchEvaluateStudents(students: any[]): Promise<Map<string, SalesforceConnectionStatusDto>> {
    const result = new Map<string, SalesforceConnectionStatusDto>();
    if (!Array.isArray(students) || students.length === 0) return result;

    const userIds = Array.from(new Set(students.map((s) => s.userId).filter(Boolean)));
    const orgIds = Array.from(new Set(students.map((s) => s.assignedSandboxId).filter(Boolean)));

    const oauthLookupSupported = Boolean(this.prisma.salesforceOAuthConnection?.findMany);

    const [conns, syncs] = await Promise.all([
      oauthLookupSupported && userIds.length > 0 && orgIds.length > 0
        ? this.prisma.salesforceOAuthConnection
            .findMany({
              where: {
                userId: { in: userIds },
                salesforceOrgId: { in: orgIds },
              },
              include: {
                salesforceOrg: {
                  select: {
                    id: true,
                    name: true,
                    orgId: true,
                    instanceUrl: true,
                    orgKind: true,
                    sandboxType: true,
                    status: true,
                  },
                },
              },
            })
            .catch(() => [])
        : Promise.resolve([]),
      orgIds.length > 0 && this.prisma.metadataSyncHistory?.findMany
        ? this.prisma.metadataSyncHistory
            .findMany({
              where: { salesforceOrgId: { in: orgIds }, status: 'SUCCESS' },
              orderBy: { completedAt: 'desc' },
              distinct: ['salesforceOrgId'],
              select: { salesforceOrgId: true, startedAt: true, completedAt: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const connByPair = new Map<string, any>();
    for (const c of conns) {
      connByPair.set(`${c.userId}:${c.salesforceOrgId}`, c);
    }

    const syncByOrg = new Map<string, any>();
    for (const s of syncs) {
      if (!syncByOrg.has(s.salesforceOrgId)) {
        syncByOrg.set(s.salesforceOrgId, s);
      }
    }

    for (const student of students) {
      const conn = student.assignedSandboxId
        ? connByPair.get(`${student.userId}:${student.assignedSandboxId}`) || null
        : null;
      const sync = student.assignedSandboxId
        ? syncByOrg.get(student.assignedSandboxId) || null
        : null;
      result.set(
        student.id,
        this.evaluateStudentConnection(student, conn, sync, { oauthLookupSupported }),
      );
    }

    return result;
  }

  /**
   * Reusable guard check for student-facing Salesforce & Trailhead endpoints.
   */
  async assertStudentVerified(user: AuthenticatedContextUser): Promise<SalesforceConnectionStatusDto> {
    if (!user?.studentId) {
      throw new ForbiddenException('Only authenticated students can access Salesforce Sandbox status.');
    }
    const status = await this.resolveForStudent(user.studentId);
    if (!status.verified) {
      if (status.status === 'CONNECTION_EXPIRED' || status.status === 'REVOKED') {
        throw new UnauthorizedException(status.message);
      }
      throw new ForbiddenException(status.message);
    }
    return status;
  }
}
