import {
  Logger,
  ForbiddenException,
  UnauthorizedException,
  BadRequestException,
} from '../lib/errors';
import * as crypto from 'crypto';
import { OrgKind, RoleCode } from '@prisma/client';
import { PrismaService } from '../lib/prisma';
import { EncryptionService } from '../lib/encryption';
import {
  SalesforceOAuthService,
  canonicalizeSalesforceUrl,
  normalizeSfId,
} from './salesforce-oauth.service';
import { AuthenticatedContextUser } from '../lib/auth';

const SAFE_API_NAME = /^[A-Za-z][A-Za-z0-9_]*(__[A-Za-z0-9_]+)?$/;
const SAFE_SF_ID = /^[A-Za-z0-9]{15,18}$/;
const CACHE_TTL_MS = 15 * 60_000;

export function assertSafeApiName(name: string): string {
  if (!SAFE_API_NAME.test(name)) {
    throw new BadRequestException(`Invalid Salesforce API name: ${name}`);
  }
  return name;
}

export function assertSafeSfId(id: string): string {
  if (!SAFE_SF_ID.test(id)) {
    throw new BadRequestException(`Invalid Salesforce Record ID: ${id}`);
  }
  return id;
}

export function escapeSoqlLiteral(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export interface SalesforceSandboxContext {
  correlationId?: string;
  connectionId: string | null;
  userId: string;
  studentId?: string | null;
  salesforceUserId?: string | null;
  tokenStatus?: string;
  isAdminContext?: boolean;
  hasRefreshToken?: boolean;
  sandboxOrg: any;
  apiVersion: string;
  instanceUrl: string;
  accessToken: string;
  endpoints: {
    sobjects: string;
    query: string;
    tooling: string;
  };
}

export class SalesforceApiService {
  private readonly logger = new Logger(SalesforceApiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly sfOAuth: SalesforceOAuthService,
  ) {}

  /**
   * Resolves the authenticated student's strictly isolated Salesforce Sandbox connection.
   * Never trusts any Sandbox Org ID from frontend parameters and never mixes Production org configs.
   */
  async resolveStudentSandboxContext(user: AuthenticatedContextUser): Promise<SalesforceSandboxContext> {
    const correlationId = crypto.randomUUID().slice(0, 12);

    if (user.roleCode && user.roleCode !== RoleCode.STUDENT) {
      throw new ForbiddenException('Only authenticated students can access isolated Sandbox APIs.');
    }
    if (!user.assignedSandboxId || !user.verifiedOrgId) {
      this.logger.warn(
        JSON.stringify({
          event: 'SF_STUDENT_CONTEXT_FAILED',
          correlationId,
          studentId: user.studentId || null,
          assignedSandboxId: user.assignedSandboxId || null,
          salesforceOrganizationId: user.verifiedOrgId || null,
          tokenStatus: 'NOT_ASSIGNED',
        }),
      );
      throw new ForbiddenException('No verified Salesforce Sandbox session is active.');
    }

    let conn = await this.prisma.salesforceOAuthConnection.findUnique({
      where: {
        userId_salesforceOrgId: {
          userId: user.userId,
          salesforceOrgId: user.assignedSandboxId,
        },
      },
      include: {
        salesforceOrg: {
          include: { configuration: true, apiConfig: true },
        },
      },
    });

    if (!conn && user.studentId && typeof this.sfOAuth?.ensureStudentAccessToken === 'function') {
      try {
        await this.sfOAuth.ensureStudentAccessToken(user.studentId);
        conn = await this.prisma.salesforceOAuthConnection.findUnique({
          where: {
            userId_salesforceOrgId: {
              userId: user.userId,
              salesforceOrgId: user.assignedSandboxId,
            },
          },
          include: {
            salesforceOrg: {
              include: { configuration: true, apiConfig: true },
            },
          },
        });
      } catch {
        // Fall through to verification pending / revoked check below
      }
    }

    if (!conn || conn.isRevoked) {
      this.logger.warn(
        JSON.stringify({
          event: 'SF_STUDENT_CONTEXT_FAILED',
          correlationId,
          studentId: user.studentId || null,
          assignedSandboxId: user.assignedSandboxId,
          salesforceOrganizationId: user.verifiedOrgId,
          tokenStatus: conn?.isRevoked ? 'REVOKED' : 'VERIFICATION_PENDING',
        }),
      );
      throw new UnauthorizedException('Salesforce OAuth connection has not been verified or was revoked.');
    }

    if (conn.salesforceOrg.orgKind !== OrgKind.SANDBOX) {
      throw new ForbiddenException('Sandbox isolation violation: non-Sandbox org rejected.');
    }

    if (conn.salesforceOrg.status && conn.salesforceOrg.status !== 'ACTIVE') {
      throw new ForbiddenException('Assigned Salesforce Sandbox is currently inactive.');
    }

    if (normalizeSfId(conn.salesforceOrg.orgId) !== normalizeSfId(user.verifiedOrgId)) {
      this.logger.warn(
        JSON.stringify({
          event: 'SF_CROSS_SANDBOX_DENIED',
          correlationId,
          studentId: user.studentId || null,
          assignedSandboxId: conn.salesforceOrg.id,
          expectedOrgId: conn.salesforceOrg.orgId,
          sessionOrgId: user.verifiedOrgId,
        }),
      );
      throw new ForbiddenException('Cross-Sandbox access denied: organization mismatch.');
    }

    let resolvedAccessToken: string | null = null;
    let resolvedInstanceUrl: string | null = null;
    let resolvedHasRefreshToken = Boolean(conn.refreshTokenEnc);

    if (conn.expiresAt && conn.expiresAt <= new Date()) {
      if (user.studentId && typeof this.sfOAuth?.ensureStudentAccessToken === 'function') {
        try {
          const renewed = await this.sfOAuth.ensureStudentAccessToken(user.studentId);
          resolvedAccessToken = renewed.accessToken;
          resolvedInstanceUrl = renewed.instanceUrl;
          resolvedHasRefreshToken = renewed.hasRefreshToken;
        } catch {
          // Fall through to expiration handling below if renewal cannot complete
        }
      } else if (conn.refreshTokenEnc && typeof this.sfOAuth?.refreshAccessToken === 'function') {
        try {
          resolvedAccessToken = await this.sfOAuth.refreshAccessToken(conn.id);
        } catch {
          // Fall through
        }
      }

      if (!resolvedAccessToken && !conn.refreshTokenEnc) {
        this.logger.warn(
          JSON.stringify({
            event: 'SF_STUDENT_TOKEN_EXPIRED',
            correlationId,
            studentId: user.studentId || null,
            assignedSandboxId: conn.salesforceOrg.id,
            salesforceOrganizationId: conn.salesforceOrg.orgId,
            salesforceUserId: conn.salesforceUserId,
            tokenStatus: 'EXPIRED',
          }),
        );
        throw new UnauthorizedException('Salesforce connection expired. Reconnect via Salesforce PKCE or Verify Sandbox Identity.');
      }
    }

    const rawVer = conn.salesforceOrg.configuration?.apiVersion || 'v66.0';
    const apiVersion = rawVer.startsWith('v') ? rawVer : `v${rawVer}`;
    const instanceUrl = canonicalizeSalesforceUrl(
      resolvedInstanceUrl || conn.instanceUrl || conn.salesforceOrg.instanceUrl,
    );
    const accessToken = resolvedAccessToken || this.encryption.decrypt(conn.accessTokenEnc);
    const apiConfig = conn.salesforceOrg.apiConfig;

    const expandEndpoint = (template: string | undefined, fallback: string) =>
      (template || fallback).replace(/\{\{version\}\}/gi, apiVersion).replace(/\/+$/, '/');

    this.logger.debug(
      JSON.stringify({
        event: 'SF_STUDENT_CONTEXT_RESOLVED',
        correlationId,
        studentId: user.studentId || null,
        assignedSandboxId: conn.salesforceOrg.id,
        salesforceOrganizationId: conn.salesforceOrg.orgId,
        salesforceUserId: conn.salesforceUserId,
        instanceUrl,
        apiVersion,
        tokenStatus: 'ACTIVE',
      }),
    );

    return {
      correlationId,
      connectionId: conn.id,
      userId: user.userId,
      studentId: user.studentId || null,
      salesforceUserId: conn.salesforceUserId,
      tokenStatus: 'ACTIVE',
      isAdminContext: false,
      hasRefreshToken: resolvedHasRefreshToken,
      sandboxOrg: conn.salesforceOrg,
      apiVersion,
      instanceUrl: instanceUrl.replace(/\/+$/, ''),
      accessToken,
      endpoints: {
        sobjects: expandEndpoint(apiConfig?.sobjectsEndpoint, `/services/data/${apiVersion}/sobjects/`),
        query: expandEndpoint(apiConfig?.queryEndpoint, `/services/data/${apiVersion}/query/`),
        tooling: expandEndpoint(apiConfig?.toolingEndpoint, `/services/data/${apiVersion}/tooling/query/`),
      },
    };
  }

  private buildSandboxEndpoints(sandboxOrg: any) {
    const rawVer = sandboxOrg.configuration?.apiVersion || 'v66.0';
    const apiVersion = rawVer.startsWith('v') ? rawVer : `v${rawVer}`;
    const apiConfig = sandboxOrg.apiConfig;
    const expandEndpoint = (template: string | undefined, fallback: string) =>
      (template || fallback).replace(/\{\{version\}\}/gi, apiVersion).replace(/\/+$/, '/');
    return {
      apiVersion,
      endpoints: {
        sobjects: expandEndpoint(apiConfig?.sobjectsEndpoint, `/services/data/${apiVersion}/sobjects/`),
        query: expandEndpoint(apiConfig?.queryEndpoint, `/services/data/${apiVersion}/query/`),
        tooling: expandEndpoint(apiConfig?.toolingEndpoint, `/services/data/${apiVersion}/tooling/query/`),
      },
    };
  }

  /**
   * Acquires or validates an Admin-scoped Salesforce OAuth token strictly for the target Sandbox org.
   * Never borrows a student's OAuth token and never mixes Production credentials across Sandbox orgs.
   */
  private async acquireAdminTokenForSandbox(actorUserId: string, sandboxOrg: any): Promise<{
    connectionId: string | null;
    accessToken: string;
    instanceUrl: string;
    hasRefreshToken: boolean;
  }> {
    const existing = this.prisma?.salesforceOAuthConnection?.findUnique
      ? await this.prisma.salesforceOAuthConnection.findUnique({
          where: { userId_salesforceOrgId: { userId: actorUserId, salesforceOrgId: sandboxOrg.id } },
        })
      : null;

    if (
      existing &&
      !existing.isRevoked &&
      (!existing.expiresAt || existing.expiresAt.getTime() > Date.now() + 60_000)
    ) {
      return {
        connectionId: existing.id,
        accessToken: this.encryption.decrypt(existing.accessTokenEnc),
        instanceUrl: (existing.instanceUrl || sandboxOrg.instanceUrl).replace(/\/+$/, ''),
        hasRefreshToken: Boolean(existing.refreshTokenEnc),
      };
    }

    const cfg = sandboxOrg.configuration;
    if (!cfg?.oauthClientId || !cfg?.oauthClientSecretEnc) {
      throw new UnauthorizedException(
        `Sandbox "${sandboxOrg.name}" is missing OAuth Client ID/Secret configuration for Admin integration.`,
      );
    }

    const clientSecret = this.encryption.decrypt(cfg.oauthClientSecretEnc);
    const loginBase = canonicalizeSalesforceUrl(sandboxOrg.loginUrl || sandboxOrg.instanceUrl);
    const tokenRes = await fetch(`${loginBase}/services/oauth2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: cfg.oauthClientId.trim(),
        client_secret: clientSecret,
      }).toString(),
    });
    const tokenJson: any = await tokenRes.json().catch(() => ({}));
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new UnauthorizedException(
        tokenJson.error_description ||
          tokenJson.error ||
          `Unable to authenticate Admin Connected App integration for Sandbox "${sandboxOrg.name}".`,
      );
    }

    const resolvedInstanceUrl = (tokenJson.instance_url || sandboxOrg.instanceUrl).replace(/\/+$/, '');
    const identity = await this.sfOAuth.fetchUserIdentity(resolvedInstanceUrl, tokenJson.access_token);
    if (normalizeSfId(identity.organizationId) !== normalizeSfId(sandboxOrg.orgId)) {
      throw new ForbiddenException(
        `Salesforce Organization ID mismatch for Sandbox "${sandboxOrg.name}": expected ${sandboxOrg.orgId}, got ${identity.organizationId}.`,
      );
    }

    let connectionId: string | null = null;
    if (this.prisma?.salesforceOAuthConnection?.upsert) {
      const saved = await this.prisma.salesforceOAuthConnection.upsert({
        where: { userId_salesforceOrgId: { userId: actorUserId, salesforceOrgId: sandboxOrg.id } },
        update: {
          salesforceUserId: identity.userId,
          salesforceUsername: identity.username,
          accessTokenEnc: this.encryption.encrypt(tokenJson.access_token),
          instanceUrl: resolvedInstanceUrl,
          scope: tokenJson.scope || cfg.scopes || 'api',
          expiresAt: new Date(Date.now() + 30 * 60_000),
          lastVerifiedAt: new Date(),
          isRevoked: false,
        },
        create: {
          userId: actorUserId,
          salesforceOrgId: sandboxOrg.id,
          salesforceUserId: identity.userId,
          salesforceUsername: identity.username,
          accessTokenEnc: this.encryption.encrypt(tokenJson.access_token),
          instanceUrl: resolvedInstanceUrl,
          scope: tokenJson.scope || cfg.scopes || 'api',
          expiresAt: new Date(Date.now() + 30 * 60_000),
        },
      });
      connectionId = saved.id;
    }

    return {
      connectionId,
      accessToken: tokenJson.access_token,
      instanceUrl: resolvedInstanceUrl,
      hasRefreshToken: false,
    };
  }

  /**
   * Resolves an Admin-authorized, org-isolated Salesforce Sandbox context for a selected student or sandbox.
   */
  async resolveAdminSandboxContext(
    actor: AuthenticatedContextUser,
    opts: { studentId?: string; sandboxId?: string; allowCachedOnly?: boolean },
  ): Promise<SalesforceSandboxContext> {
    if (actor.roleCode !== RoleCode.SUPER_ADMIN && actor.roleCode !== RoleCode.ADMIN) {
      throw new ForbiddenException('Only Admins can inspect student-wise Sandbox metadata.');
    }

    let sandboxOrg: any = null;
    let resolvedStudentId: string | null = null;

    if (opts.studentId) {
      const student = await this.prisma.student.findFirst({
        where: { id: opts.studentId, deletedAt: null },
        include: {
          assignedSandbox: { include: { configuration: true, apiConfig: true } },
        },
      });
      if (!student) {
        throw new BadRequestException('Selected student was not found.');
      }
      if (!student.assignedSandboxId || !student.assignedSandbox) {
        throw new BadRequestException(`Student "${student.fullName}" has no assigned Salesforce Sandbox.`);
      }
      if (opts.sandboxId && opts.sandboxId !== student.assignedSandboxId) {
        throw new ForbiddenException('Requested Sandbox does not match the student’s assigned Sandbox.');
      }
      sandboxOrg = student.assignedSandbox;
      resolvedStudentId = student.id;
    } else if (opts.sandboxId) {
      sandboxOrg = await this.prisma.salesforceOrg.findFirst({
        where: { id: opts.sandboxId, deletedAt: null },
        include: { configuration: true, apiConfig: true },
      });
      if (!sandboxOrg) {
        throw new BadRequestException('Selected Salesforce Sandbox was not found.');
      }
    } else {
      throw new BadRequestException('Either studentId or sandboxId is required.');
    }

    if (sandboxOrg.orgKind !== OrgKind.SANDBOX) {
      throw new ForbiddenException('Cross-org guard: only Sandbox orgs are permitted in Sandbox Inspector.');
    }

    const { apiVersion, endpoints } = this.buildSandboxEndpoints(sandboxOrg);

    let tokenInfo: { connectionId: string | null; accessToken: string; instanceUrl: string; hasRefreshToken: boolean } = {
      connectionId: null,
      accessToken: '',
      instanceUrl: canonicalizeSalesforceUrl(sandboxOrg.instanceUrl),
      hasRefreshToken: false,
    };

    try {
      tokenInfo = await this.acquireAdminTokenForSandbox(actor.userId, sandboxOrg);
    } catch (err) {
      if (!opts.allowCachedOnly) {
        throw err;
      }
    }

    return {
      connectionId: tokenInfo.connectionId,
      userId: actor.userId,
      studentId: resolvedStudentId,
      isAdminContext: true,
      hasRefreshToken: tokenInfo.hasRefreshToken,
      sandboxOrg,
      apiVersion,
      instanceUrl: tokenInfo.instanceUrl,
      accessToken: tokenInfo.accessToken,
      endpoints,
    };
  }

  private async resolveContext(
    user: AuthenticatedContextUser,
    existingCtx?: SalesforceSandboxContext,
  ): Promise<SalesforceSandboxContext> {
    return existingCtx || this.resolveStudentSandboxContext(user);
  }

  private async logApiCall(params: {
    ctx: SalesforceSandboxContext;
    endpoint: string;
    httpMethod?: string;
    statusCode?: number;
    success: boolean;
    durationMs: number;
    errorMessage?: string;
  }) {
    if (!this.prisma?.salesforceApiLog?.create) return;
    await this.prisma.salesforceApiLog
      .create({
        data: {
          salesforceOrgId: params.ctx.sandboxOrg.id,
          salesforceOrganizationId: params.ctx.sandboxOrg.orgId,
          userId: params.ctx.userId,
          studentId: params.ctx.studentId || null,
          endpoint: params.endpoint.slice(0, 500),
          httpMethod: params.httpMethod || 'GET',
          statusCode: params.statusCode ?? null,
          success: params.success,
          durationMs: params.durationMs,
          errorMessage: params.errorMessage ? params.errorMessage.slice(0, 1000) : null,
        },
      })
      .catch(() => {});
  }

  async sfFetch<T = any>(
    user: AuthenticatedContextUser,
    relativePath: string,
    existingCtx?: SalesforceSandboxContext,
  ): Promise<T> {
    const ctx = await this.resolveContext(user, existingCtx);
    if (!ctx.accessToken) {
      throw new UnauthorizedException(
        `No active Salesforce OAuth integration token is available for Sandbox "${ctx.sandboxOrg?.name || ctx.sandboxOrg?.orgId}".`,
      );
    }
    const cleanPath = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
    const url = `${ctx.instanceUrl}${cleanPath}`;
    const started = Date.now();

    let res: Response;
    try {
      res = await fetch(url, {
        headers: {
          Authorization: `Bearer ${ctx.accessToken}`,
          Accept: 'application/json',
        },
      });

      if (res.status === 401) {
        let refreshedToken = '';
        if (!ctx.isAdminContext && ctx.studentId && typeof this.sfOAuth?.ensureStudentAccessToken === 'function') {
          try {
            const renewed = await this.sfOAuth.ensureStudentAccessToken(ctx.studentId, { forceRenew: true });
            refreshedToken = renewed.accessToken;
            ctx.accessToken = renewed.accessToken;
            ctx.hasRefreshToken = renewed.hasRefreshToken;
          } catch {
            if (ctx.connectionId && ctx.hasRefreshToken) {
              refreshedToken = await this.sfOAuth.refreshAccessToken(ctx.connectionId);
            }
          }
        } else if (ctx.connectionId && ctx.hasRefreshToken) {
          refreshedToken = await this.sfOAuth.refreshAccessToken(ctx.connectionId);
        } else if (ctx.isAdminContext) {
          if (ctx.connectionId && this.prisma?.salesforceOAuthConnection?.update) {
            await this.prisma.salesforceOAuthConnection
              .update({ where: { id: ctx.connectionId }, data: { expiresAt: new Date(0) } })
              .catch(() => {});
          }
          const fresh = await this.acquireAdminTokenForSandbox(ctx.userId, ctx.sandboxOrg);
          refreshedToken = fresh.accessToken;
          ctx.accessToken = fresh.accessToken;
        }
        if (refreshedToken) {
          res = await fetch(url, {
            headers: {
              Authorization: `Bearer ${refreshedToken}`,
              Accept: 'application/json',
            },
          });
        }
      }
    } catch (err: any) {
      await this.logApiCall({
        ctx,
        endpoint: cleanPath.split('?')[0],
        success: false,
        durationMs: Date.now() - started,
        errorMessage: err?.message || 'Network request to Salesforce failed',
      });
      throw new BadRequestException(err?.message || 'Network error while contacting Salesforce Sandbox.');
    }

    const data: any = await res.json().catch(() => ({}));
    const durationMs = Date.now() - started;

    if (!res.ok) {
      const sfMsg = Array.isArray(data) ? data[0]?.message : data?.message || data?.error_description;
      const errMsg =
        res.status === 429
          ? 'Salesforce API rate limit reached. Try again shortly.'
          : res.status === 401
          ? 'Salesforce connection expired. Please reconnect via Salesforce PKCE or Verify Sandbox Identity.'
          : res.status === 403
          ? `Insufficient Salesforce permissions: ${sfMsg || 'Access denied by Salesforce user profile.'}`
          : sfMsg || `Salesforce API request failed (HTTP ${res.status}).`;
      this.logger.warn(
        JSON.stringify({
          event: 'SF_API_ERROR',
          correlationId: ctx.correlationId || null,
          studentId: ctx.studentId || null,
          assignedSandboxId: ctx.sandboxOrg?.id || null,
          salesforceOrganizationId: ctx.sandboxOrg?.orgId || null,
          salesforceUserId: ctx.salesforceUserId || null,
          endpoint: cleanPath.split('?')[0],
          httpStatusCode: res.status,
          apiResponseError: errMsg,
        }),
      );
      await this.logApiCall({
        ctx,
        endpoint: cleanPath.split('?')[0],
        statusCode: res.status,
        success: false,
        durationMs,
        errorMessage: errMsg,
      });
      if (res.status === 401) throw new UnauthorizedException(errMsg);
      if (res.status === 403) throw new ForbiddenException(errMsg);
      throw new BadRequestException(errMsg);
    }

    await this.logApiCall({
      ctx,
      endpoint: cleanPath.split('?')[0],
      statusCode: res.status,
      success: true,
      durationMs,
    });

    return data as T;
  }

  async soqlQuery<T = any>(
    user: AuthenticatedContextUser,
    soql: string,
    tooling = false,
    existingCtx?: SalesforceSandboxContext,
  ): Promise<{ records: T[]; totalSize: number; done?: boolean; nextRecordsUrl?: string }> {
    const ctx = existingCtx || (await this.resolveStudentSandboxContext(user));
    const base = tooling ? ctx.endpoints.tooling : ctx.endpoints.query;
    const qs = new URLSearchParams({ q: soql });
    return this.sfFetch(user, `${base}?${qs.toString()}`, ctx);
  }

  /**
   * Executes a REST or Tooling SOQL query and follows Salesforce `nextRecordsUrl` pagination automatically.
   */
  async soqlQueryAll<T = any>(
    user: AuthenticatedContextUser,
    soql: string,
    tooling = false,
    maxPages = 15,
    existingCtx?: SalesforceSandboxContext,
  ): Promise<{ records: T[]; totalSize: number; done: boolean; pagesFetched: number }> {
    const ctx = existingCtx || (await this.resolveStudentSandboxContext(user));
    const first = await this.soqlQuery<T>(user, soql, tooling, ctx);
    const allRecords: T[] = [...(first.records || [])];
    let current = first;
    let pagesFetched = 1;

    while (!current.done && current.nextRecordsUrl && pagesFetched < maxPages) {
      const nextPage = await this.sfFetch<{
        records: T[];
        totalSize: number;
        done: boolean;
        nextRecordsUrl?: string;
      }>(user, current.nextRecordsUrl, ctx);
      allRecords.push(...(nextPage.records || []));
      current = nextPage;
      pagesFetched += 1;
    }

    return {
      records: allRecords,
      totalSize: first.totalSize ?? allRecords.length,
      done: Boolean(current.done),
      pagesFetched,
    };
  }

  private async getCachedModule<T>(
    ctx: SalesforceSandboxContext,
    moduleKey: string,
    forceRefresh: boolean,
  ): Promise<{ data: T; syncedAt: Date } | null> {
    if (forceRefresh || !this.prisma?.sandboxMetadataCache?.findUnique) return null;
    const cached = await this.prisma.sandboxMetadataCache
      .findUnique({
        where: {
          salesforceOrgId_moduleKey: {
            salesforceOrgId: ctx.sandboxOrg.id,
            moduleKey,
          },
        },
      })
      .catch(() => null);

    if (!cached) return null;
    if (normalizeSfId(cached.salesforceOrganizationId) !== normalizeSfId(ctx.sandboxOrg.orgId)) return null;
    if (cached.expiresAt && cached.expiresAt <= new Date()) return null;

    return {
      data: cached.payloadJson as T,
      syncedAt: cached.syncedAt,
    };
  }

  private async saveCachedModule(
    ctx: SalesforceSandboxContext,
    moduleKey: string,
    payloadJson: any,
    recordCount: number,
  ) {
    if (!this.prisma?.sandboxMetadataCache?.upsert) return;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + CACHE_TTL_MS);
    await this.prisma.sandboxMetadataCache
      .upsert({
        where: {
          salesforceOrgId_moduleKey: {
            salesforceOrgId: ctx.sandboxOrg.id,
            moduleKey,
          },
        },
        update: {
          salesforceOrganizationId: ctx.sandboxOrg.orgId,
          payloadJson,
          recordCount,
          syncedAt: now,
          expiresAt,
        },
        create: {
          salesforceOrgId: ctx.sandboxOrg.id,
          salesforceOrganizationId: ctx.sandboxOrg.orgId,
          moduleKey,
          payloadJson,
          recordCount,
          syncedAt: now,
          expiresAt,
        },
      })
      .catch(() => {});
  }

  /* =====================  OBJECTS & METADATA EXPLORER  ===================== */
  async listObjects(
    user: AuthenticatedContextUser,
    search?: string,
    type: 'all' | 'standard' | 'custom' = 'all',
    opts?: { sortBy?: 'name' | 'label' | 'custom'; sortDir?: 'ASC' | 'DESC'; page?: number; limit?: number; refresh?: boolean },
    overrideCtx?: SalesforceSandboxContext,
  ) {
    const ctx = await this.resolveContext(user, overrideCtx);
    const forceRefresh = Boolean(opts?.refresh);
    const cached = await this.getCachedModule<{ objects: any[] }>(ctx, 'sobjects', forceRefresh);

    let fullObjects: any[];
    let source: 'LIVE' | 'CACHE' = 'LIVE';
    let syncedAt = new Date();

    if (cached) {
      fullObjects = cached.data.objects || [];
      source = 'CACHE';
      syncedAt = cached.syncedAt;
    } else {
      const data = await this.sfFetch<{ sobjects: any[] }>(user, ctx.endpoints.sobjects, ctx);
      fullObjects = (data.sobjects || []).map((o) => ({
        name: o.name,
        label: o.label,
        labelPlural: o.labelPlural,
        custom: Boolean(o.custom),
        keyPrefix: o.keyPrefix || null,
        objectUrl: o.urls?.sobject || null,
        describeUrl: o.urls?.describe || null,
        queryable: Boolean(o.queryable),
        createable: Boolean(o.createable),
        updateable: Boolean(o.updateable),
        deletable: Boolean(o.deletable),
        searchable: Boolean(o.searchable),
      }));
      await this.saveCachedModule(ctx, 'sobjects', { objects: fullObjects }, fullObjects.length);
    }

    const totalObjects = fullObjects.length;
    const customObjectsCount = fullObjects.filter((o) => o.custom).length;
    const standardObjectsCount = totalObjects - customObjectsCount;

    let list = [...fullObjects];
    if (type === 'standard') list = list.filter((o) => !o.custom);
    else if (type === 'custom') list = list.filter((o) => o.custom);

    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (o) =>
          o.name.toLowerCase().includes(q) ||
          o.label.toLowerCase().includes(q) ||
          String(o.keyPrefix || '').toLowerCase().includes(q),
      );
    }

    if (opts?.sortBy) {
      const dir = opts.sortDir === 'DESC' ? -1 : 1;
      list.sort((a, b) => {
        if (opts.sortBy === 'custom') return (Number(a.custom) - Number(b.custom)) * dir;
        const av = String(a[opts.sortBy!] || '').toLowerCase();
        const bv = String(b[opts.sortBy!] || '').toLowerCase();
        return av.localeCompare(bv) * dir;
      });
    }

    const filteredTotal = list.length;
    const page = Math.max(1, Number(opts?.page) || 1);
    const limit = opts?.limit !== undefined ? Math.max(1, Number(opts.limit)) : 5000;
    const pages = Math.max(1, Math.ceil(filteredTotal / limit));
    const sliced = limit >= 5000 ? list : list.slice((page - 1) * limit, page * limit);

    return {
      sandbox: { id: ctx.sandboxOrg.id, name: ctx.sandboxOrg.name, orgId: ctx.sandboxOrg.orgId },
      source,
      syncedAt: syncedAt.toISOString(),
      total: filteredTotal,
      totalObjects,
      standardObjectsCount,
      customObjectsCount,
      page,
      limit,
      pages,
      objects: sliced,
    };
  }

  async describeObject(
    user: AuthenticatedContextUser,
    apiName: string,
    forceRefresh = false,
    overrideCtx?: SalesforceSandboxContext,
  ) {
    const safeName = assertSafeApiName(apiName);
    const ctx = await this.resolveContext(user, overrideCtx);
    const cacheKey = `describe:${safeName}`;

    const cached = await this.getCachedModule<any>(ctx, cacheKey, forceRefresh);
    if (cached) {
      return {
        ...cached.data,
        source: 'CACHE',
        syncedAt: cached.syncedAt.toISOString(),
      };
    }

    const [describe, entityRes, rtRes] = await Promise.all([
      this.sfFetch<any>(user, `${ctx.endpoints.sobjects}${safeName}/describe/`, ctx),
      this.soqlQuery<any>(
        user,
        `SELECT QualifiedApiName,Label,DurableId,KeyPrefix FROM EntityDefinition WHERE QualifiedApiName='${escapeSoqlLiteral(safeName)}'`,
        true,
        ctx,
      ).catch(() => ({ records: [] })),
      this.soqlQuery<any>(
        user,
        `SELECT Id,Name,SobjectType,IsActive FROM RecordType WHERE SobjectType='${escapeSoqlLiteral(safeName)}'`,
        true,
        ctx,
      ).catch(() => ({ records: [] })),
    ]);

    const fields = (describe.fields || []).map((f: any) => ({
      name: f.name,
      label: f.label,
      type: f.type,
      length: f.length,
      required: !f.nillable && !f.defaultedOnCreate && f.createable,
      nillable: Boolean(f.nillable),
      custom: Boolean(f.custom),
      unique: Boolean(f.unique),
      externalId: Boolean(f.externalId),
      relationshipName: f.relationshipName || null,
      referenceTo: f.referenceTo || [],
      picklistValues: (f.picklistValues || []).map((p: any) => ({
        label: p.label,
        value: p.value,
        active: Boolean(p.active),
        defaultValue: Boolean(p.defaultValue),
      })),
    }));

    const payload = {
      name: describe.name,
      label: describe.label,
      labelPlural: describe.labelPlural,
      custom: Boolean(describe.custom),
      keyPrefix: describe.keyPrefix || entityRes.records?.[0]?.KeyPrefix || null,
      durableId: entityRes.records?.[0]?.DurableId || null,
      entityDefinition: entityRes.records?.[0] || null,
      queryable: Boolean(describe.queryable),
      createable: Boolean(describe.createable),
      updateable: Boolean(describe.updateable),
      fields,
      recordTypes: rtRes.records?.length ? rtRes.records : describe.recordTypeInfos || [],
      childRelationships: (describe.childRelationships || []).slice(0, 50).map((c: any) => ({
        childSObject: c.childSObject,
        field: c.field,
        relationshipName: c.relationshipName,
      })),
    };

    await this.saveCachedModule(ctx, cacheKey, payload, fields.length);

    return {
      ...payload,
      source: 'LIVE',
      syncedAt: new Date().toISOString(),
    };
  }

  async getObjectsCounts(
    user: AuthenticatedContextUser,
    rawNames: string[],
    forceRefresh = false,
    overrideCtx?: SalesforceSandboxContext,
  ) {
    const names = Array.from(
      new Set(
        (rawNames || [])
          .map((n) => String(n || '').trim())
          .filter(Boolean)
          .slice(0, 50)
          .map((n) => assertSafeApiName(n)),
      ),
    );
    const ctx = await this.resolveContext(user, overrideCtx);

    if (names.length === 0) {
      return {
        sandbox: { id: ctx.sandboxOrg.id, name: ctx.sandboxOrg.name, orgId: ctx.sandboxOrg.orgId },
        source: forceRefresh ? 'LIVE' : 'CACHE',
        counts: {},
      };
    }

    const [entitySettled, rtSettled, apexSettled, trigSettled, flowSettled, valSettled] = await Promise.allSettled([
      this.getEntityDefinitionsMap(user, forceRefresh, ctx),
      this.getRecordTypes(user, undefined, forceRefresh, ctx),
      this.getApexClasses(user, forceRefresh, ctx),
      this.getApexTriggers(user, forceRefresh, ctx),
      this.getFlows(user, forceRefresh, ctx),
      this.getValidationRules(user, forceRefresh, ctx),
    ]);

    const entityMap =
      entitySettled.status === 'fulfilled'
        ? entitySettled.value
        : { durableToApi: {}, apiToDurable: {} };
    const rtRecords = rtSettled.status === 'fulfilled' ? rtSettled.value.records || [] : null;
    const apexRecords = apexSettled.status === 'fulfilled' ? apexSettled.value.records || [] : [];
    const trigRecords = trigSettled.status === 'fulfilled' ? trigSettled.value.records || [] : [];
    const flowRecords = flowSettled.status === 'fulfilled' ? flowSettled.value.records || [] : [];
    const valRecords = valSettled.status === 'fulfilled' ? valSettled.value.records || [] : [];

    // Describe objects in small batches for exact Fields counts (utilizing 15-min describe cache)
    const describeByObj: Record<string, { fieldsCount: number; recordTypesCount: number }> = {};
    const batchSize = 5;
    for (let i = 0; i < names.length; i += batchSize) {
      const slice = names.slice(i, i + batchSize);
      const settled = await Promise.allSettled(
        slice.map((name) => this.describeObject(user, name, forceRefresh, ctx)),
      );
      settled.forEach((res, idx) => {
        const objName = slice[idx];
        if (res.status === 'fulfilled' && res.value) {
          describeByObj[objName] = {
            fieldsCount: Array.isArray(res.value.fields) ? res.value.fields.length : 0,
            recordTypesCount: Array.isArray(res.value.recordTypes) ? res.value.recordTypes.length : 0,
          };
        } else {
          describeByObj[objName] = { fieldsCount: 0, recordTypesCount: 0 };
        }
      });
    }

    const counts: Record<
      string,
      {
        fieldsCount: number;
        recordTypesCount: number;
        apexClassesCount: number;
        apexTriggersCount: number;
        flowsCount: number;
        validationRulesCount: number;
      }
    > = {};

    for (const objName of names) {
      const targetDurableId = entityMap.apiToDurable[objName.toLowerCase()];
      const descCounts = describeByObj[objName] || { fieldsCount: 0, recordTypesCount: 0 };

      const recordTypesCount = rtRecords
        ? rtRecords.filter((r: any) =>
            this.matchesTargetObject('record-types', r, objName, targetDurableId, entityMap.durableToApi),
          ).length
        : descCounts.recordTypesCount;

      counts[objName] = {
        fieldsCount: descCounts.fieldsCount,
        recordTypesCount,
        apexClassesCount: apexRecords.filter((r: any) =>
          this.matchesTargetObject('apex-classes', r, objName, targetDurableId, entityMap.durableToApi),
        ).length,
        apexTriggersCount: trigRecords.filter((r: any) =>
          this.matchesTargetObject('apex-triggers', r, objName, targetDurableId, entityMap.durableToApi),
        ).length,
        flowsCount: flowRecords.filter((r: any) =>
          this.matchesTargetObject('flows', r, objName, targetDurableId, entityMap.durableToApi),
        ).length,
        validationRulesCount: valRecords.filter((r: any) =>
          this.matchesTargetObject('validation-rules', r, objName, targetDurableId, entityMap.durableToApi),
        ).length,
      };
    }

    return {
      sandbox: { id: ctx.sandboxOrg.id, name: ctx.sandboxOrg.name, orgId: ctx.sandboxOrg.orgId },
      source: forceRefresh ? 'LIVE' : 'CACHE',
      counts,
    };
  }

  /* =====================  RECORDS EXPLORER  ===================== */
  async queryRecords(
    user: AuthenticatedContextUser,
    apiName: string,
    query: {
      search?: string;
      filterField?: string;
      filterValue?: string;
      sortBy?: string;
      sortDir?: 'ASC' | 'DESC';
      page?: number;
      limit?: number;
    },
    overrideCtx?: SalesforceSandboxContext,
  ) {
    const safeName = assertSafeApiName(apiName);
    const ctx = await this.resolveContext(user, overrideCtx);
    const describe = await this.sfFetch<any>(user, `${ctx.endpoints.sobjects}${safeName}/describe/`, ctx);

    if (!describe.queryable) {
      throw new BadRequestException(`Object "${safeName}" is not queryable.`);
    }

    const allFields = (describe.fields || []) as any[];
    const preferredNames = [
      'Id',
      'Name',
      'Subject',
      'CaseNumber',
      'Email',
      'Status',
      'StageName',
      'CreatedDate',
      'LastModifiedDate',
    ];
    const selectedFields = allFields
      .filter((f) => preferredNames.includes(f.name) || f.nameField || (f.custom && f.type !== 'base64'))
      .slice(0, 12);

    if (!selectedFields.some((f) => f.name === 'Id') && allFields.some((f) => f.name === 'Id')) {
      selectedFields.unshift(allFields.find((f) => f.name === 'Id'));
    }

    const fieldNames = selectedFields.map((f) => f.name);
    const stringFields = selectedFields.filter((f) => ['string', 'email', 'phone', 'url'].includes(f.type));

    const conditions: string[] = [];
    if (query.search && stringFields.length > 0) {
      const esc = escapeSoqlLiteral(query.search.trim());
      conditions.push(`(${stringFields.slice(0, 4).map((f) => `${f.name} LIKE '%${esc}%'`).join(' OR ')})`);
    }
    if (query.filterField && query.filterValue) {
      const safeFilterField = assertSafeApiName(query.filterField);
      if (allFields.some((f) => f.name === safeFilterField)) {
        conditions.push(`${safeFilterField} = '${escapeSoqlLiteral(query.filterValue)}'`);
      }
    }

    const whereClause = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));
    const offset = (page - 1) * limit;

    let orderClause = '';
    if (query.sortBy && allFields.some((f) => f.name === query.sortBy)) {
      const safeSort = assertSafeApiName(query.sortBy);
      const dir = query.sortDir === 'ASC' ? 'ASC' : 'DESC';
      orderClause = ` ORDER BY ${safeSort} ${dir}`;
    } else if (allFields.some((f) => f.name === 'LastModifiedDate')) {
      orderClause = ' ORDER BY LastModifiedDate DESC';
    }

    const countSoql = `SELECT COUNT() FROM ${safeName}${whereClause}`;
    const dataSoql = `SELECT ${fieldNames.join(', ')} FROM ${safeName}${whereClause}${orderClause} LIMIT ${limit} OFFSET ${offset}`;

    const [countRes, dataRes] = await Promise.all([
      this.soqlQuery(user, countSoql, false, ctx),
      this.soqlQuery(user, dataSoql, false, ctx),
    ]);

    const total = countRes.totalSize || 0;
    return {
      object: { name: describe.name, label: describe.label, custom: Boolean(describe.custom) },
      columns: selectedFields.map((f) => ({ name: f.name, label: f.label, type: f.type })),
      records: dataRes.records || [],
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async getRecordDetail(
    user: AuthenticatedContextUser,
    apiName: string,
    recordId: string,
    overrideCtx?: SalesforceSandboxContext,
  ) {
    const safeName = assertSafeApiName(apiName);
    const safeId = assertSafeSfId(recordId);
    const ctx = await this.resolveContext(user, overrideCtx);

    const [describe, record] = await Promise.all([
      this.sfFetch<any>(user, `${ctx.endpoints.sobjects}${safeName}/describe/`, ctx),
      this.sfFetch<any>(user, `${ctx.endpoints.sobjects}${safeName}/${safeId}`, ctx),
    ]);

    const fields = (describe.fields || []).map((f: any) => ({
      name: f.name,
      label: f.label,
      type: f.type,
      value: record[f.name] ?? null,
    }));

    return {
      object: { name: describe.name, label: describe.label },
      record,
      fields,
    };
  }

  /* =====================  TOOLING & METADATA COMPONENTS  ===================== */
  private extractApexClassTokens(body?: string | null): string[] {
    if (!body || typeof body !== 'string') return [];
    const stripped = body
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/(^|[^:])\/\/.*$/gm, '$1 ');

    const tokens = new Set<string>();
    const add = (tok?: string) => {
      if (tok && SAFE_API_NAME.test(tok)) {
        tokens.add(tok.toLowerCase());
      }
    };

    // 1. Custom objects / metadata / events (__c, __mdt, __e, __b, __x) anywhere in Apex code
    for (const m of stripped.matchAll(/\b([A-Za-z][A-Za-z0-9_]*__(?:c|mdt|e|b|x))\b/gi)) {
      add(m[1]);
    }
    // 2. SOQL FROM clauses (including dynamic SOQL strings)
    for (const m of stripped.matchAll(/\bFROM\s+([A-Za-z][A-Za-z0-9_]*)\b/gi)) {
      add(m[1]);
    }
    // 3. Schema.SObjectType.<Obj> / <Obj>.SObjectType
    for (const m of stripped.matchAll(/\bSchema\.SObjectType\.([A-Za-z][A-Za-z0-9_]*)\b/gi)) {
      add(m[1]);
    }
    for (const m of stripped.matchAll(/\b([A-Za-z][A-Za-z0-9_]*)\.SObjectType\b/gi)) {
      add(m[1]);
    }
    // 4. PascalCase type references (List<Obj>, Set<Obj>, Map<K,Obj>, new Obj(), casts, declarations)
    for (const m of stripped.matchAll(/\b([A-Z][A-Za-z0-9_]*[a-z][A-Za-z0-9_]*)\b/g)) {
      add(m[1]);
    }
    return Array.from(tokens);
  }

  private async getEntityDefinitionsMap(
    user: AuthenticatedContextUser,
    forceRefresh = false,
    ctx?: SalesforceSandboxContext,
  ): Promise<{ durableToApi: Record<string, string>; apiToDurable: Record<string, string> }> {
    const resolvedCtx = ctx || (await this.resolveStudentSandboxContext(user));
    const cached = await this.getCachedModule<{
      durableToApi: Record<string, string>;
      apiToDurable: Record<string, string>;
    }>(resolvedCtx, 'entity-definitions', forceRefresh);
    if (cached?.data?.durableToApi) {
      return cached.data;
    }

    const res = await this.soqlQueryAll<{ QualifiedApiName: string; DurableId: string }>(
      user,
      'SELECT QualifiedApiName, DurableId FROM EntityDefinition',
      true,
      25,
      resolvedCtx,
    ).catch(() => ({ records: [] as { QualifiedApiName: string; DurableId: string }[] }));

    const durableToApi: Record<string, string> = {};
    const apiToDurable: Record<string, string> = {};
    for (const r of res.records || []) {
      if (!r.QualifiedApiName || !r.DurableId) continue;
      durableToApi[r.DurableId] = r.QualifiedApiName;
      durableToApi[normalizeSfId(r.DurableId)] = r.QualifiedApiName;
      apiToDurable[r.QualifiedApiName.toLowerCase()] = r.DurableId;
    }

    if (Object.keys(durableToApi).length > 0) {
      await this.saveCachedModule(
        resolvedCtx,
        'entity-definitions',
        { durableToApi, apiToDurable },
        Object.keys(apiToDurable).length,
      );
    }

    return { durableToApi, apiToDurable };
  }

  private resolveObjectRef(
    rawRef: string | null | undefined,
    durableToApi: Record<string, string>,
  ): string | null {
    if (!rawRef) return null;
    const trimmed = String(rawRef).trim();
    if (!trimmed) return null;
    return durableToApi[trimmed] || durableToApi[normalizeSfId(trimmed)] || trimmed;
  }

  private matchesTargetObject(
    kind: 'apex-classes' | 'apex-triggers' | 'flows' | 'validation-rules' | 'record-types',
    row: any,
    targetApiName: string,
    targetDurableId: string | undefined,
    durableToApi: Record<string, string>,
  ): boolean {
    const targetLower = targetApiName.toLowerCase();
    const targetNormId = targetDurableId ? normalizeSfId(targetDurableId) : '';

    const matchRef = (rawRef: string | null | undefined) => {
      if (!rawRef) return false;
      const s = String(rawRef).trim();
      if (!s) return false;
      if (s.toLowerCase() === targetLower) return true;
      if (targetNormId && normalizeSfId(s) === targetNormId) return true;
      const resolved = durableToApi[s] || durableToApi[normalizeSfId(s)];
      return Boolean(resolved && resolved.toLowerCase() === targetLower);
    };

    if (kind === 'record-types') return matchRef(row.SobjectType);
    if (kind === 'apex-triggers') return matchRef(row.TableEnumOrId);
    if (kind === 'validation-rules') return matchRef(row.EntityDefinitionId);
    if (kind === 'flows') return matchRef(row.TriggerObjectOrEventId);
    if (kind === 'apex-classes') {
      const refs: string[] = Array.isArray(row.referencedObjects)
        ? row.referencedObjects
        : Array.isArray(row.referencedTokens)
        ? row.referencedTokens
        : this.extractApexClassTokens(row.Body);
      return refs.some((t) => String(t).toLowerCase() === targetLower);
    }
    return false;
  }

  private async cachedSoqlModule<T = any>(
    user: AuthenticatedContextUser,
    moduleKey: string,
    forceRefresh: boolean,
    fetcher: (ctx: SalesforceSandboxContext) => Promise<{ records: T[]; totalSize: number; done: boolean; pagesFetched?: number; schemaVersion?: number }>,
    overrideCtx?: SalesforceSandboxContext,
    requiredSchemaVersion?: number,
  ) {
    const ctx = await this.resolveContext(user, overrideCtx);
    const cached = await this.getCachedModule<{ records: T[]; totalSize: number; done: boolean; schemaVersion?: number }>(
      ctx,
      moduleKey,
      forceRefresh,
    );
    if (cached && (!requiredSchemaVersion || cached.data?.schemaVersion === requiredSchemaVersion)) {
      return {
        ...cached.data,
        source: 'CACHE' as const,
        syncedAt: cached.syncedAt.toISOString(),
      };
    }

    const res = await fetcher(ctx);
    const payload = requiredSchemaVersion ? { ...res, schemaVersion: requiredSchemaVersion } : res;
    await this.saveCachedModule(ctx, moduleKey, payload, res.totalSize || res.records.length);
    return {
      ...payload,
      source: 'LIVE' as const,
      syncedAt: new Date().toISOString(),
    };
  }

  private async applyObjectFilter<T>(
    user: AuthenticatedContextUser,
    kind: 'apex-classes' | 'apex-triggers' | 'flows' | 'validation-rules',
    res: { records: T[]; totalSize: number; [k: string]: any },
    objectFilter?: string,
    forceRefresh = false,
    overrideCtx?: SalesforceSandboxContext,
  ) {
    if (!objectFilter || !objectFilter.trim()) return res;
    const safeObj = assertSafeApiName(objectFilter.trim());
    const ctx = await this.resolveContext(user, overrideCtx);
    const entityMap =
      kind === 'apex-classes'
        ? { durableToApi: {}, apiToDurable: {} }
        : await this.getEntityDefinitionsMap(user, forceRefresh, ctx);
    const targetDurableId = entityMap.apiToDurable[safeObj.toLowerCase()];
    const filtered = (res.records || []).filter((row) =>
      this.matchesTargetObject(kind, row, safeObj, targetDurableId, entityMap.durableToApi),
    );
    return {
      ...res,
      records: filtered,
      totalSize: filtered.length,
      filteredObject: safeObj,
    };
  }

  async getApexClasses(
    user: AuthenticatedContextUser,
    forceRefresh = false,
    overrideCtx?: SalesforceSandboxContext,
    objectFilter?: string,
  ) {
    const res = await this.cachedSoqlModule(
      user,
      'apex-classes',
      forceRefresh,
      async (ctx) => {
        let queryRes: { records: any[]; totalSize: number; done: boolean; pagesFetched: number };
        try {
          queryRes = await this.soqlQueryAll(
            user,
            'SELECT Id,Name,ApiVersion,Status,CreatedDate,LastModifiedDate,Body FROM ApexClass ORDER BY Name ASC',
            true,
            15,
            ctx,
          );
        } catch {
          queryRes = await this.soqlQueryAll(
            user,
            'SELECT Id,Name,ApiVersion,Status,CreatedDate,LastModifiedDate FROM ApexClass ORDER BY Name ASC',
            true,
            15,
            ctx,
          );
        }
        const enriched = (queryRes.records || []).map((r: any) => {
          const referencedTokens = Array.isArray(r.referencedObjects)
            ? r.referencedObjects.map((x: string) => String(x).toLowerCase())
            : this.extractApexClassTokens(r.Body);
          const { Body: _omittedBody, ...summary } = r;
          return { ...summary, referencedTokens };
        });
        return { ...queryRes, records: enriched };
      },
      overrideCtx,
      2,
    );
    return this.applyObjectFilter(user, 'apex-classes', res, objectFilter, forceRefresh, overrideCtx);
  }

  async getApexClassDetail(user: AuthenticatedContextUser, recordId: string, overrideCtx?: SalesforceSandboxContext) {
    const safeId = assertSafeSfId(recordId);
    const ctx = await this.resolveContext(user, overrideCtx);
    try {
      const res = await this.soqlQuery(
        user,
        `SELECT Id,Name,ApiVersion,Status,LengthWithoutComments,CreatedDate,LastModifiedDate,Body FROM ApexClass WHERE Id='${safeId}'`,
        true,
        ctx,
      );
      return res.records?.[0] || null;
    } catch {
      const res = await this.soqlQuery(
        user,
        `SELECT Id,Name,ApiVersion,Status,CreatedDate,LastModifiedDate FROM ApexClass WHERE Id='${safeId}'`,
        true,
        ctx,
      );
      return res.records?.[0] || null;
    }
  }

  async getApexTriggers(
    user: AuthenticatedContextUser,
    forceRefresh = false,
    overrideCtx?: SalesforceSandboxContext,
    objectFilter?: string,
  ) {
    const res = await this.cachedSoqlModule(
      user,
      'apex-triggers',
      forceRefresh,
      async (ctx) => {
        try {
          return await this.soqlQueryAll(
            user,
            'SELECT Id,Name,ApiVersion,Status,TableEnumOrId,CreatedDate,LastModifiedDate,Body FROM ApexTrigger ORDER BY Name ASC',
            true,
            15,
            ctx,
          );
        } catch {
          return this.soqlQueryAll(
            user,
            'SELECT Id,Name,ApiVersion,Status,TableEnumOrId,CreatedDate,LastModifiedDate FROM ApexTrigger ORDER BY Name ASC',
            true,
            15,
            ctx,
          );
        }
      },
      overrideCtx,
    );
    return this.applyObjectFilter(user, 'apex-triggers', res, objectFilter, forceRefresh, overrideCtx);
  }

  async getFlows(
    user: AuthenticatedContextUser,
    forceRefresh = false,
    overrideCtx?: SalesforceSandboxContext,
    objectFilter?: string,
  ) {
    const res = await this.cachedSoqlModule(
      user,
      'flows',
      forceRefresh,
      async (ctx) => {
        try {
          return await this.soqlQueryAll(
            user,
            'SELECT Id,ApiName,Label,ProcessType,TriggerType,TriggerObjectOrEventId,TriggerObjectOrEventLabel,IsActive,Description,VersionNumber FROM FlowDefinitionView ORDER BY Label ASC',
            false,
            15,
            ctx,
          );
        } catch {
          return this.soqlQueryAll(
            user,
            'SELECT Id,ApiName,Label,ProcessType,TriggerType,IsActive,Description,VersionNumber FROM FlowDefinitionView ORDER BY Label ASC',
            false,
            15,
            ctx,
          );
        }
      },
      overrideCtx,
      2,
    );
    return this.applyObjectFilter(user, 'flows', res, objectFilter, forceRefresh, overrideCtx);
  }

  async getValidationRules(
    user: AuthenticatedContextUser,
    forceRefresh = false,
    overrideCtx?: SalesforceSandboxContext,
    objectFilter?: string,
  ) {
    // Bulk query omits Metadata because Salesforce Tooling API rejects Metadata/FullName queries returning >1 row.
    const res = await this.cachedSoqlModule(
      user,
      'validation-rules',
      forceRefresh,
      (ctx) =>
        this.soqlQueryAll(
          user,
          'SELECT Id,ValidationName,Active,ErrorMessage,EntityDefinitionId FROM ValidationRule ORDER BY ValidationName ASC',
          true,
          15,
          ctx,
        ),
      overrideCtx,
    );
    return this.applyObjectFilter(user, 'validation-rules', res, objectFilter, forceRefresh, overrideCtx);
  }

  async getValidationRuleDetail(user: AuthenticatedContextUser, recordId: string, overrideCtx?: SalesforceSandboxContext) {
    const safeId = assertSafeSfId(recordId);
    const ctx = await this.resolveContext(user, overrideCtx);
    try {
      const res = await this.soqlQuery(
        user,
        `SELECT Id,ValidationName,Active,ErrorMessage,EntityDefinitionId,Metadata FROM ValidationRule WHERE Id='${safeId}'`,
        true,
        ctx,
      );
      return res.records?.[0] || null;
    } catch {
      const res = await this.soqlQuery(
        user,
        `SELECT Id,ValidationName,Active,ErrorMessage,EntityDefinitionId FROM ValidationRule WHERE Id='${safeId}'`,
        true,
        ctx,
      );
      return res.records?.[0] || null;
    }
  }

  async getRecordTypes(
    user: AuthenticatedContextUser,
    sobjectType?: string,
    forceRefresh = false,
    overrideCtx?: SalesforceSandboxContext,
  ) {
    if (sobjectType && sobjectType.trim()) {
      const safeObj = assertSafeApiName(sobjectType.trim());
      const ctx = await this.resolveContext(user, overrideCtx);
      const res = await this.soqlQueryAll(
        user,
        `SELECT Id,Name,SobjectType,IsActive FROM RecordType WHERE SobjectType='${escapeSoqlLiteral(safeObj)}' ORDER BY Name ASC`,
        true,
        15,
        ctx,
      );
      return { ...res, source: 'LIVE' as const, syncedAt: new Date().toISOString() };
    }
    return this.cachedSoqlModule(
      user,
      'record-types',
      forceRefresh,
      (ctx) =>
        this.soqlQueryAll(
          user,
          'SELECT Id,Name,SobjectType,IsActive FROM RecordType ORDER BY SobjectType ASC, Name ASC',
          true,
          15,
          ctx,
        ),
      overrideCtx,
    );
  }

  async getProfiles(user: AuthenticatedContextUser, forceRefresh = false, overrideCtx?: SalesforceSandboxContext) {
    return this.cachedSoqlModule(
      user,
      'profiles',
      forceRefresh,
      async (ctx) => {
        try {
          return await this.soqlQueryAll(
            user,
            'SELECT Id,Name,UserLicense.Name FROM Profile ORDER BY Name ASC',
            true,
            15,
            ctx,
          );
        } catch {
          return this.soqlQueryAll(user, 'SELECT Id,Name FROM Profile ORDER BY Name ASC', true, 15, ctx);
        }
      },
      overrideCtx,
    );
  }

  async getPermissionSets(user: AuthenticatedContextUser, forceRefresh = false, overrideCtx?: SalesforceSandboxContext) {
    return this.cachedSoqlModule(
      user,
      'permission-sets',
      forceRefresh,
      (ctx) =>
        this.soqlQueryAll(
          user,
          'SELECT Id,Name,Label,ProfileId,IsOwnedByProfile FROM PermissionSet ORDER BY Label ASC',
          true,
          15,
          ctx,
        ),
      overrideCtx,
    );
  }

  async getCustomTabs(user: AuthenticatedContextUser, forceRefresh = false, overrideCtx?: SalesforceSandboxContext) {
    return this.cachedSoqlModule(
      user,
      'custom-tabs',
      forceRefresh,
      (ctx) =>
        this.soqlQueryAll(
          user,
          'SELECT Id,DeveloperName,Description FROM CustomTab ORDER BY DeveloperName ASC',
          true,
          15,
          ctx,
        ),
      overrideCtx,
    );
  }

  async getAuraComponents(user: AuthenticatedContextUser, forceRefresh = false, overrideCtx?: SalesforceSandboxContext) {
    return this.cachedSoqlModule(
      user,
      'aura',
      forceRefresh,
      (ctx) =>
        this.soqlQueryAll(
          user,
          'SELECT Id,DeveloperName,MasterLabel,NamespacePrefix,ApiVersion,Description FROM AuraDefinitionBundle ORDER BY DeveloperName ASC',
          true,
          15,
          ctx,
        ),
      overrideCtx,
    );
  }

  async getLwcComponents(user: AuthenticatedContextUser, forceRefresh = false, overrideCtx?: SalesforceSandboxContext) {
    return this.cachedSoqlModule(
      user,
      'lwc',
      forceRefresh,
      async (ctx) => {
        try {
          return await this.soqlQueryAll(
            user,
            'SELECT Id,DeveloperName,MasterLabel,NamespacePrefix,ApiVersion,Description,IsExposed FROM LightningComponentBundle ORDER BY DeveloperName ASC',
            true,
            15,
            ctx,
          );
        } catch {
          return this.soqlQueryAll(
            user,
            'SELECT Id,DeveloperName,MasterLabel,NamespacePrefix,ApiVersion,Description FROM LightningComponentBundle ORDER BY DeveloperName ASC',
            true,
            15,
            ctx,
          );
        }
      },
      overrideCtx,
    );
  }

  /**
   * Computes & optionally refreshes the 14 live Salesforce metadata summary counts,
   * recording MetadataSyncHistory in PostgreSQL scoped strictly to the target Sandbox (and Student when applicable).
   */
  async getSandboxMetadataOverview(
    user: AuthenticatedContextUser,
    forceRefresh = false,
    overrideCtx?: SalesforceSandboxContext,
    syncMeta?: { triggerMode?: string; syncJobId?: string; syncScope?: string },
  ) {
    const ctx = await this.resolveContext(user, overrideCtx);
    const started = Date.now();

    const settled = await Promise.allSettled([
      this.listObjects(user, undefined, 'all', { refresh: forceRefresh }, ctx),
      this.getApexClasses(user, forceRefresh, ctx),
      this.getApexTriggers(user, forceRefresh, ctx),
      this.getValidationRules(user, forceRefresh, ctx),
      this.getFlows(user, forceRefresh, ctx),
      this.getRecordTypes(user, undefined, forceRefresh, ctx),
      this.getProfiles(user, forceRefresh, ctx),
      this.getPermissionSets(user, forceRefresh, ctx),
      this.getCustomTabs(user, forceRefresh, ctx),
      this.getAuraComponents(user, forceRefresh, ctx),
      this.getLwcComponents(user, forceRefresh, ctx),
    ]);

    const keys = [
      'sobjects',
      'apexClasses',
      'apexTriggers',
      'validationRules',
      'flows',
      'recordTypes',
      'profiles',
      'permissionSets',
      'customTabs',
      'aura',
      'lwc',
    ];
    const failedModules: Record<string, string> = {};
    const values: any[] = settled.map((r, i) => {
      if (r.status === 'fulfilled') return r.value;
      failedModules[keys[i]] = r.reason?.message || 'API query failed';
      return null;
    });

    const [sobjectsRes, apexRes, trigRes, valRes, flowRes, rtRes, profRes, permRes, tabRes, auraRes, lwcRes] = values;

    let sampleObjectFieldsCount = 0;
    let sampleObjectName: string | null = null;
    const objectsList: any[] = sobjectsRes?.objects || [];
    const primaryObj =
      objectsList.find((o) => o.name === 'Student__c') ||
      objectsList.find((o) => o.custom) ||
      objectsList.find((o) => o.name === 'Account') ||
      objectsList[0];

    if (primaryObj) {
      sampleObjectName = primaryObj.name;
      try {
        const desc = await this.describeObject(user, primaryObj.name, forceRefresh, ctx);
        sampleObjectFieldsCount = desc.fields?.length || 0;
      } catch (e: any) {
        failedModules[`describe:${primaryObj.name}`] = e?.message || 'Describe failed';
      }
    }

    // Aggregate field count across described objects cached for this Sandbox (at least primaryObj fields)
    let totalFieldsCount = sampleObjectFieldsCount;
    if (this.prisma?.sandboxMetadataCache?.findMany) {
      const describedCaches: { recordCount: number }[] = await this.prisma.sandboxMetadataCache
        .findMany({
          where: { salesforceOrgId: ctx.sandboxOrg.id, moduleKey: { startsWith: 'describe:' } },
          select: { recordCount: true },
        })
        .catch(() => []);
      const sumDescribed = describedCaches.reduce((acc: number, c) => acc + (c.recordCount || 0), 0);
      if (sumDescribed > totalFieldsCount) totalFieldsCount = sumDescribed;
    }

    const counts = {
      totalObjects: sobjectsRes?.totalObjects ?? 0,
      standardObjects: sobjectsRes?.standardObjectsCount ?? 0,
      customObjects: sobjectsRes?.customObjectsCount ?? 0,
      sampleObjectName,
      sampleObjectFields: sampleObjectFieldsCount,
      totalFields: totalFieldsCount,
      apexClasses: apexRes?.totalSize ?? apexRes?.records?.length ?? 0,
      apexTriggers: trigRes?.totalSize ?? trigRes?.records?.length ?? 0,
      validationRules: valRes?.totalSize ?? valRes?.records?.length ?? 0,
      flows: flowRes?.totalSize ?? flowRes?.records?.length ?? 0,
      recordTypes: rtRes?.totalSize ?? rtRes?.records?.length ?? 0,
      profiles: profRes?.totalSize ?? profRes?.records?.length ?? 0,
      permissionSets: permRes?.totalSize ?? permRes?.records?.length ?? 0,
      customTabs: tabRes?.totalSize ?? tabRes?.records?.length ?? 0,
      auraComponents: auraRes?.totalSize ?? auraRes?.records?.length ?? 0,
      lwcComponents: lwcRes?.totalSize ?? lwcRes?.records?.length ?? 0,
    };

    const failCount = Object.keys(failedModules).length;
    const syncStatus = failCount === 0 ? 'SUCCESS' : failCount < keys.length ? 'PARTIAL' : 'FAILED';
    const sourceUsed = forceRefresh || sobjectsRes?.source === 'LIVE' ? 'LIVE' : 'CACHE';
    const durationMs = Date.now() - started;

    if (forceRefresh && this.prisma?.metadataSyncHistory?.create) {
      await this.prisma.metadataSyncHistory
        .create({
          data: {
            salesforceOrgId: ctx.sandboxOrg.id,
            salesforceOrganizationId: ctx.sandboxOrg.orgId,
            studentId: ctx.studentId || null,
            triggeredByUserId: user.userId,
            syncJobId: syncMeta?.syncJobId || null,
            triggerMode: syncMeta?.triggerMode || 'MANUAL',
            syncScope: syncMeta?.syncScope || 'FULL',
            status: syncStatus,
            sampleObjectName,
            totalObjectsCount: counts.totalObjects,
            standardObjectsCount: counts.standardObjects,
            customObjectsCount: counts.customObjects,
            totalFieldsCount: counts.totalFields,
            apexClassesCount: counts.apexClasses,
            apexTriggersCount: counts.apexTriggers,
            validationRulesCount: counts.validationRules,
            flowsCount: counts.flows,
            recordTypesCount: counts.recordTypes,
            profilesCount: counts.profiles,
            permissionSetsCount: counts.permissionSets,
            customTabsCount: counts.customTabs,
            auraCount: counts.auraComponents,
            lwcCount: counts.lwcComponents,
            failedModules: failCount ? failedModules : undefined,
            durationMs,
            completedAt: new Date(),
          },
        })
        .catch(() => {});
    }

    const [recentSyncs, recentLogs] = await Promise.all([
      this.prisma?.metadataSyncHistory?.findMany
        ? this.prisma.metadataSyncHistory
            .findMany({
              where: { salesforceOrgId: ctx.sandboxOrg.id },
              orderBy: { startedAt: 'desc' },
              take: 5,
            })
            .catch(() => [])
        : [],
      this.prisma?.salesforceApiLog?.findMany
        ? this.prisma.salesforceApiLog
            .findMany({
              where: { salesforceOrgId: ctx.sandboxOrg.id },
              orderBy: { createdAt: 'desc' },
              take: 15,
            })
            .catch(() => [])
        : [],
    ]);

    return {
      sandbox: {
        id: ctx.sandboxOrg.id,
        name: ctx.sandboxOrg.name,
        orgId: ctx.sandboxOrg.orgId,
        instanceUrl: ctx.instanceUrl,
        apiVersion: ctx.apiVersion,
      },
      source: sourceUsed,
      syncStatus,
      syncedAt: sobjectsRes?.syncedAt || new Date().toISOString(),
      durationMs,
      counts,
      failedModules,
      sampleObjects: objectsList.filter((o) => o.custom).slice(0, 6).concat(objectsList.filter((o) => !o.custom).slice(0, 6)),
      recentSyncs,
      recentApiLogs: recentLogs,
    };
  }

  async exportRecordsCsv(
    user: AuthenticatedContextUser,
    apiName: string,
    query: { search?: string; filterField?: string; filterValue?: string; sortBy?: string; sortDir?: 'ASC' | 'DESC' },
    overrideCtx?: SalesforceSandboxContext,
  ) {
    const res = await this.queryRecords(
      user,
      apiName,
      { ...query, page: 1, limit: 50 },
      overrideCtx,
    );
    const cols = res.columns || [];
    const escCsv = (val: unknown) => {
      const str = val === null || val === undefined ? '' : typeof val === 'object' ? JSON.stringify(val) : String(val);
      return `"${str.replace(/"/g, '""')}"`;
    };
    const lines = [
      cols.map((c: any) => escCsv(c.name)).join(','),
      ...(res.records || []).map((rec: any) => cols.map((c: any) => escCsv(rec[c.name])).join(',')),
    ];
    return {
      filename: `${res.object.name}_records.csv`,
      csv: lines.join('\r\n'),
      totalExported: (res.records || []).length,
    };
  }
}
