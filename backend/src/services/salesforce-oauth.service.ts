import { BadRequestException, ForbiddenException, UnauthorizedException } from '../lib/errors';
import { InvitationStatus, OrgKind, RecordStatus, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../lib/prisma';
import { EncryptionService } from '../lib/encryption';
import * as crypto from 'crypto';

export function normalizeSfId(id: string | null | undefined): string {
  if (!id) return '';
  return String(id).trim().slice(0, 15).toLowerCase();
}

/**
 * Normalizes Salesforce Lightning UI base URLs (.sandbox.lightning.force.com / .lightning.force.com)
 * to the canonical My Domain OAuth/REST base URL so OAuth2 token, authorize, and API calls succeed.
 */
export function canonicalizeSalesforceUrl(rawUrl: string | null | undefined): string {
  const clean = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!clean) return '';
  return clean
    .replace(/\.sandbox\.lightning\.force\.com$/i, '.sandbox.my.salesforce.com')
    .replace(/\.lightning\.force\.com$/i, '.my.salesforce.com');
}

export interface SalesforceUserIdentity {
  userId: string;
  organizationId: string;
  username: string;
  email: string;
  name: string;
}

export interface SalesforceTokenResult {
  accessToken: string;
  refreshToken: string | null;
  instanceUrl: string;
  scope: string;
  idUrl: string;
  expiresIn?: number | null;
}

export interface AutoTokenRenewalResult {
  renewed: boolean;
  method: 'EXISTING' | 'REFRESH_TOKEN' | 'CLIENT_CREDENTIALS';
  connectionId: string | null;
  accessToken: string;
  instanceUrl: string;
  hasRefreshToken: boolean;
  expiresAt: string | null;
}

export class SalesforceOAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  resolveTokenExpiry(expiresInSeconds?: unknown, defaultTtlMs = 2 * 3600_000): Date {
    const parsed = Number(expiresInSeconds);
    const ttlMs =
      Number.isFinite(parsed) && parsed > 60
        ? Math.min(parsed * 1000, 24 * 3600_000)
        : defaultTtlMs;
    return new Date(Date.now() + ttlMs);
  }

  private normalizeScopesForPkce(rawScopes: string): string {
    const parts = String(rawScopes || '')
      .split(/\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const lower = new Set(parts.map((s) => s.toLowerCase()));
    if (!lower.has('refresh_token') && !lower.has('offline_access')) {
      parts.push('refresh_token');
    }
    return Array.from(new Set(parts)).join(' ') || 'api openid refresh_token';
  }

  generatePkcePair() {
    const codeVerifier = crypto.randomBytes(64).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
    return { codeVerifier, codeChallenge };
  }

  buildAuthorizationUrl(params: {
    loginUrl: string;
    clientId: string;
    callbackUrl: string;
    scopes: string;
    state: string;
    codeChallenge: string;
    loginHint?: string;
  }) {
    const base = canonicalizeSalesforceUrl(params.loginUrl);
    const qs = new URLSearchParams({
      response_type: 'code',
      client_id: params.clientId,
      redirect_uri: params.callbackUrl,
      scope: this.normalizeScopesForPkce(params.scopes),
      state: params.state,
      code_challenge: params.codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'login',
    });
    if (params.loginHint) {
      qs.set('login_hint', params.loginHint);
    }
    return `${base}/services/oauth2/authorize?${qs.toString()}`;
  }

  async exchangeAuthorizationCode(params: {
    loginUrl: string;
    clientId: string;
    clientSecretEnc: string;
    callbackUrl: string;
    code: string;
    codeVerifier: string;
  }): Promise<SalesforceTokenResult> {
    const clientSecret = this.encryption.decrypt(params.clientSecretEnc);
    const tokenEndpoint = `${canonicalizeSalesforceUrl(params.loginUrl)}/services/oauth2/token`;

    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code: params.code,
      client_id: params.clientId,
      client_secret: clientSecret,
      redirect_uri: params.callbackUrl,
      code_verifier: params.codeVerifier,
    });

    const res = await fetch(tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) {
      throw new UnauthorizedException(data.error_description || data.error || 'Salesforce OAuth token exchange failed.');
    }

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || null,
      instanceUrl: String(data.instance_url || '').replace(/\/+$/, ''),
      scope: String(data.scope || ''),
      idUrl: String(data.id || ''),
      expiresIn: Number.isFinite(Number(data.expires_in)) ? Number(data.expires_in) : null,
    };
  }

  async fetchUserIdentity(instanceUrl: string, accessToken: string): Promise<SalesforceUserIdentity> {
    const url = `${canonicalizeSalesforceUrl(instanceUrl)}/services/oauth2/userinfo`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data.user_id || !data.organization_id) {
      throw new UnauthorizedException('Failed to verify Salesforce user identity via userinfo.');
    }
    return {
      userId: String(data.user_id),
      organizationId: String(data.organization_id),
      username: String(data.preferred_username || data.nickname || data.email || '').toLowerCase(),
      email: String(data.email || '').toLowerCase(),
      name: String(data.name || ''),
    };
  }

  async refreshAccessToken(connectionId: string): Promise<string> {
    const conn = await this.prisma.salesforceOAuthConnection.findUnique({
      where: { id: connectionId },
      include: { salesforceOrg: { include: { configuration: true } } },
    });

    if (!conn || conn.isRevoked || !conn.refreshTokenEnc || !conn.salesforceOrg.configuration) {
      throw new UnauthorizedException('Salesforce OAuth session cannot be refreshed. Please sign in again.');
    }

    const cfg = conn.salesforceOrg.configuration;
    const clientSecret = this.encryption.decrypt(cfg.oauthClientSecretEnc);
    const refreshToken = this.encryption.decrypt(conn.refreshTokenEnc);
    const tokenEndpoint = `${canonicalizeSalesforceUrl(conn.salesforceOrg.loginUrl)}/services/oauth2/token`;

    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      client_id: cfg.oauthClientId,
      client_secret: clientSecret,
    });

    const res = await fetch(tokenEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) {
      throw new BadRequestException(data.error_description || 'Salesforce token refresh failed. Please sign in again.');
    }

    const now = new Date();
    const expiresAt = this.resolveTokenExpiry(data.expires_in);
    const nextInstanceUrl = canonicalizeSalesforceUrl(
      data.instance_url || conn.instanceUrl || conn.salesforceOrg.instanceUrl,
    );

    await this.prisma.salesforceOAuthConnection.update({
      where: { id: conn.id },
      data: {
        accessTokenEnc: this.encryption.encrypt(data.access_token),
        ...(data.refresh_token ? { refreshTokenEnc: this.encryption.encrypt(data.refresh_token) } : {}),
        ...(nextInstanceUrl ? { instanceUrl: nextInstanceUrl } : {}),
        ...(data.scope ? { scope: String(data.scope) } : {}),
        expiresAt,
        connectionStatus: 'VERIFIED',
        verificationError: null,
        lastVerifiedAt: now,
        isRevoked: false,
      },
    });

    if (this.prisma.student?.updateMany) {
      await this.prisma.student
        .updateMany({
          where: {
            userId: conn.userId,
            assignedSandboxId: conn.salesforceOrgId,
            deletedAt: null,
            verificationStatus: { notIn: [VerificationStatus.REVOKED, VerificationStatus.MISMATCH] },
          },
          data: {
            verificationStatus: VerificationStatus.VERIFIED,
            lastSuccessfulLoginAt: now,
          },
        })
        .catch(() => {});
    }

    return data.access_token;
  }

  /**
   * Generates and verifies a student's Salesforce Sandbox OAuth token using the
   * Sandbox's configured Connected App client_credentials flow while strictly enforcing
   * Organization ID and Salesforce Username/User ID isolation.
   */
  async generateStudentTokenViaClientCredentials(
    studentId: string,
    opts?: {
      userId?: string;
      requireActiveAssignment?: boolean;
      clearStaleRefreshToken?: boolean;
      onAuditFailure?: (evt: {
        action: 'SANDBOX_ORG_MISMATCH' | 'SALESFORCE_IDENTITY_MISMATCH';
        student: any;
        sandbox: any;
        failureReason: string;
      }) => Promise<void> | void;
    },
  ): Promise<{
    connectionId: string | null;
    student: any;
    sandbox: any;
    identity: SalesforceUserIdentity;
    accessToken: string;
    instanceUrl: string;
    expiresAt: Date;
  }> {
    const student = await this.prisma.student.findFirst({
      where: {
        id: studentId,
        ...(opts?.userId ? { userId: opts.userId } : {}),
        deletedAt: null,
      },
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
    const activeAssign = Array.isArray(student.assignments) ? student.assignments[0] : null;
    if (
      !sandbox ||
      (opts?.requireActiveAssignment !== false &&
        activeAssign &&
        activeAssign.salesforceOrgId !== sandbox.id) ||
      (opts?.requireActiveAssignment === true && !activeAssign)
    ) {
      throw new ForbiddenException('No active Salesforce Sandbox is assigned to this student account.');
    }

    if (
      sandbox.orgKind !== OrgKind.SANDBOX ||
      sandbox.status !== RecordStatus.ACTIVE ||
      !sandbox.configuration?.oauthClientId ||
      !sandbox.configuration?.oauthClientSecretEnc
    ) {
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
        client_id: sandbox.configuration.oauthClientId.trim(),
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

    const instanceUrl = canonicalizeSalesforceUrl(tokenJson.instance_url || sandbox.instanceUrl);
    const identity = await this.fetchUserIdentity(instanceUrl, tokenJson.access_token);

    if (normalizeSfId(identity.organizationId) !== normalizeSfId(sandbox.orgId)) {
      const failureReason = `Expected org ${sandbox.orgId}, got ${identity.organizationId}`;
      await opts?.onAuditFailure?.({
        action: 'SANDBOX_ORG_MISMATCH',
        student,
        sandbox,
        failureReason,
      });
      throw new ForbiddenException('Authenticated Salesforce Organization ID does not match assigned Sandbox.');
    }

    const usernameMismatch =
      Boolean(student.salesforceUsername) &&
      student.salesforceUsername.toLowerCase() !== identity.username.toLowerCase();
    const userIdMismatch =
      Boolean(student.salesforceUserId) &&
      normalizeSfId(student.salesforceUserId) !== normalizeSfId(identity.userId);

    if (usernameMismatch || userIdMismatch) {
      const failureReason = `Connected App identity (${identity.username}) does not match registered student (${student.salesforceUsername})`;
      await opts?.onAuditFailure?.({
        action: 'SALESFORCE_IDENTITY_MISMATCH',
        student,
        sandbox,
        failureReason,
      });
      throw new ForbiddenException(
        `Connected App authenticated as "${identity.username}", which does not match your registered Salesforce Username "${student.salesforceUsername}". Sign in with your own credentials via Salesforce OAuth PKCE.`,
      );
    }

    const now = new Date();
    const expiresAt = this.resolveTokenExpiry(tokenJson.expires_in);
    const encryptedAccess = this.encryption.encrypt(tokenJson.access_token);
    const encryptedRefresh = tokenJson.refresh_token
      ? this.encryption.encrypt(tokenJson.refresh_token)
      : undefined;

    let connectionId: string | null = null;
    const applyWrites = async (tx: any) => {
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
      if (tx.user?.update) {
        await tx.user.update({
          where: { id: student.userId },
          data: { salesforceUserId: identity.userId },
        });
      }
      if (tx.studentSession?.updateMany) {
        await tx.studentSession.updateMany({
          where: { userId: student.userId, revokedAt: null },
          data: { salesforceOrgId: sandbox.id, verifiedOrgId: sandbox.orgId },
        });
      }
      if (tx.invitation?.updateMany) {
        await tx.invitation.updateMany({
          where: { studentId: student.id, status: InvitationStatus.SENT },
          data: { status: InvitationStatus.ACCEPTED, acceptedAt: now },
        });
      }
      if (tx.salesforceOAuthConnection?.upsert) {
        const updateData: Record<string, any> = {
          salesforceUserId: identity.userId,
          salesforceUsername: identity.username,
          salesforceEmail: identity.email || student.salesforceEmail || null,
          salesforceOrgName: sandbox.name,
          environmentType: sandbox.sandboxType || sandbox.orgKind || 'DEVELOPER',
          connectionStatus: 'VERIFIED',
          verificationError: null,
          accessTokenEnc: encryptedAccess,
          instanceUrl,
          scope: String(tokenJson.scope || sandbox.configuration!.scopes),
          expiresAt,
          lastVerifiedAt: now,
          isRevoked: false,
        };
        if (encryptedRefresh !== undefined) {
          updateData.refreshTokenEnc = encryptedRefresh;
        } else if (opts?.clearStaleRefreshToken) {
          updateData.refreshTokenEnc = null;
        }

        const saved = await tx.salesforceOAuthConnection.upsert({
          where: { userId_salesforceOrgId: { userId: student.userId, salesforceOrgId: sandbox.id } },
          update: updateData,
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
            accessTokenEnc: encryptedAccess,
            refreshTokenEnc: encryptedRefresh ?? null,
            instanceUrl,
            scope: String(tokenJson.scope || sandbox.configuration!.scopes),
            expiresAt,
          },
        });
        connectionId = saved?.id || null;
      }
    };

    if (typeof this.prisma.$transaction === 'function') {
      await this.prisma.$transaction(applyWrites);
    } else {
      await applyWrites(this.prisma);
    }

    return {
      connectionId,
      student,
      sandbox,
      identity,
      accessToken: tokenJson.access_token,
      instanceUrl,
      expiresAt,
    };
  }

  /**
   * Automatically ensures a valid, non-expired Salesforce OAuth access token exists for a student.
   * Uses the stored refresh_token first, then automatically falls back to Connected App
   * client_credentials token generation when no refresh token is stored or refresh fails.
   */
  async ensureStudentAccessToken(
    studentId: string,
    opts?: { forceRenew?: boolean; requireActiveAssignment?: boolean },
  ): Promise<AutoTokenRenewalResult> {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, deletedAt: null },
      include: {
        user: true,
        assignedSandbox: { include: { configuration: true } },
      },
    });

    if (!student || student.status !== RecordStatus.ACTIVE || !student.user?.isActive) {
      throw new ForbiddenException('Student account is inactive or not found.');
    }

    const rawVerStatus = String(student.verificationStatus || '').toUpperCase();
    if (rawVerStatus === VerificationStatus.REVOKED) {
      throw new UnauthorizedException('Your Salesforce Sandbox connection has been revoked. Please reconnect via Salesforce PKCE.');
    }
    if (rawVerStatus === VerificationStatus.MISMATCH || rawVerStatus === 'FAILED') {
      throw new ForbiddenException('Salesforce identity mismatch must be resolved before generating a token.');
    }

    const sandbox = student.assignedSandbox;
    if (!sandbox || sandbox.orgKind !== OrgKind.SANDBOX || sandbox.status !== RecordStatus.ACTIVE) {
      throw new ForbiddenException('No active Salesforce Sandbox is assigned to this student.');
    }

    const conn = this.prisma.salesforceOAuthConnection?.findUnique
      ? await this.prisma.salesforceOAuthConnection.findUnique({
          where: {
            userId_salesforceOrgId: {
              userId: student.userId,
              salesforceOrgId: sandbox.id,
            },
          },
        })
      : null;

    if (conn?.isRevoked || String(conn?.connectionStatus || '').toUpperCase() === 'REVOKED') {
      throw new UnauthorizedException('Your Salesforce Sandbox connection has been revoked. Please reconnect via Salesforce PKCE.');
    }

    const isFresh =
      !opts?.forceRenew &&
      Boolean(conn?.accessTokenEnc) &&
      rawVerStatus === VerificationStatus.VERIFIED &&
      (!conn?.expiresAt || new Date(conn.expiresAt).getTime() > Date.now() + 60_000);

    if (isFresh && conn) {
      return {
        renewed: false,
        method: 'EXISTING',
        connectionId: conn.id,
        accessToken: this.encryption.decrypt(conn.accessTokenEnc),
        instanceUrl: canonicalizeSalesforceUrl(conn.instanceUrl || sandbox.instanceUrl),
        hasRefreshToken: Boolean(conn.refreshTokenEnc),
        expiresAt: conn.expiresAt ? new Date(conn.expiresAt).toISOString() : null,
      };
    }

    // Step 1: Try OAuth refresh_token if stored
    if (conn?.id && conn.refreshTokenEnc) {
      try {
        const refreshedAccess = await this.refreshAccessToken(conn.id);
        const updated = this.prisma.salesforceOAuthConnection?.findUnique
          ? await this.prisma.salesforceOAuthConnection.findUnique({ where: { id: conn.id } }).catch(() => null)
          : null;
        return {
          renewed: true,
          method: 'REFRESH_TOKEN',
          connectionId: conn.id,
          accessToken: refreshedAccess,
          instanceUrl: canonicalizeSalesforceUrl(updated?.instanceUrl || conn.instanceUrl || sandbox.instanceUrl),
          hasRefreshToken: Boolean(updated?.refreshTokenEnc || conn.refreshTokenEnc),
          expiresAt: updated?.expiresAt ? new Date(updated.expiresAt).toISOString() : null,
        };
      } catch (refreshErr) {
        // Fall through to client_credentials if configured
        if (!sandbox.configuration?.oauthClientId || !sandbox.configuration?.oauthClientSecretEnc) {
          throw refreshErr;
        }
      }
    }

    // Step 2: Automatically generate token via Sandbox Connected App client_credentials
    const generated = await this.generateStudentTokenViaClientCredentials(studentId, {
      requireActiveAssignment: opts?.requireActiveAssignment ?? false,
      clearStaleRefreshToken: Boolean(conn?.refreshTokenEnc),
    });

    return {
      renewed: true,
      method: 'CLIENT_CREDENTIALS',
      connectionId: generated.connectionId,
      accessToken: generated.accessToken,
      instanceUrl: generated.instanceUrl,
      hasRefreshToken: false,
      expiresAt: generated.expiresAt.toISOString(),
    };
  }
}
