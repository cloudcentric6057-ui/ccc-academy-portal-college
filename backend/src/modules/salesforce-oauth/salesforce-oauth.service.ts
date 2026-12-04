import { Injectable, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EncryptionService } from '../../common/crypto/encryption.service';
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
}

@Injectable()
export class SalesforceOAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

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
      scope: params.scopes,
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

    await this.prisma.salesforceOAuthConnection.update({
      where: { id: conn.id },
      data: {
        accessTokenEnc: this.encryption.encrypt(data.access_token),
        lastVerifiedAt: new Date(),
      },
    });

    return data.access_token;
  }
}
