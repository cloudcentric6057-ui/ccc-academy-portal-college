import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';
import { EncryptionService } from '../src/common/crypto/encryption.service';
import { PostmanCollectionsService } from '../src/modules/postman-collections/postman-collections.service';
import {
  SalesforceOAuthService,
  normalizeSfId,
  canonicalizeSalesforceUrl,
} from '../src/modules/salesforce-oauth/salesforce-oauth.service';
import { AuthService } from '../src/modules/auth/auth.service';
import {
  SalesforceApiService,
  assertSafeApiName,
  assertSafeSfId,
  escapeSoqlLiteral,
} from '../src/modules/salesforce-api/salesforce-api.service';
import { AdminSalesforceService } from '../src/modules/salesforce-api/admin-salesforce.service';
import { SandboxesService } from '../src/modules/sandboxes/sandboxes.service';
import { StudentsService } from '../src/modules/students/students.service';

describe('Backend Security, Isolation, Postman Parser & Enrollment Tests', () => {
  describe('EncryptionService (AES-256-GCM)', () => {
    const configMock = {
      get: (k: string) =>
        k === 'ENCRYPTION_KEY' ? '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' : undefined,
    } as any;
    const svc = new EncryptionService(configMock);

    it('encrypts and decrypts secrets symmetrically with unique IVs', () => {
      const secret = 'sf_oauth_token_super_secret_value';
      const enc1 = svc.encrypt(secret);
      const enc2 = svc.encrypt(secret);

      expect(enc1).not.toBe(secret);
      expect(enc1).not.toBe(enc2);
      expect(svc.decrypt(enc1)).toBe(secret);
      expect(svc.decrypt(enc2)).toBe(secret);
    });

    it('throws when ciphertext auth tag is tampered with', () => {
      const enc = svc.encrypt('sensitive-payload');
      const [iv, tag, data] = enc.split(':');
      const corruptedTag = tag.slice(0, -2) + (tag.endsWith('AA') ? 'BB' : 'AA');
      expect(() => svc.decrypt(`${iv}:${corruptedTag}:${data}`)).toThrow();
    });

    it('hashes session tokens deterministically using SHA-256', () => {
      const h1 = svc.hashToken('session-abc');
      const h2 = svc.hashToken('session-abc');
      expect(h1).toHaveLength(64);
      expect(h1).toBe(h2);
      expect(h1).not.toBe(svc.hashToken('session-xyz'));
    });
  });

  describe('PostmanCollectionsService', () => {
    const svc = new PostmanCollectionsService({} as any, {} as any);

    it('rejects malformed JSON without info or item array', () => {
      expect(() => svc.parseCollectionJson({})).toThrow(BadRequestException);
    });

    it('redacts hardcoded secrets & classifies Salesforce endpoints cleanly', () => {
      const parsed = svc.parseCollectionJson({
        info: {
          name: 'Sandbox Test Collection',
          schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
        },
        item: [
          {
            name: 'Auth Request',
            request: {
              method: 'POST',
              url: {
                raw: 'https://test.salesforce.com/services/oauth2/token?client_secret=TOP_SECRET_123&password=MY_PASS&grant_type=client_credentials',
                path: ['services', 'oauth2', 'token'],
                query: [
                  { key: 'client_secret', value: 'TOP_SECRET_123' },
                  { key: 'grant_type', value: 'client_credentials' },
                ],
              },
              header: [{ key: 'Authorization', value: 'Bearer secret_token_abc' }],
            },
          },
          {
            name: 'Apex Class Query',
            request: {
              method: 'GET',
              url: {
                raw: '{{Base_url}}/services/data/v66.0/tooling/query?q=SELECT Id, Name FROM ApexClass',
                path: ['services', 'data', 'v66.0', 'tooling', 'query'],
              },
            },
          },
        ],
      });

      expect(parsed.endpoints).toHaveLength(2);
      expect(parsed.endpoints[0].rawUrl).toContain('client_secret=[REDACTED]');
      expect(parsed.endpoints[0].rawUrl).toContain('password=[REDACTED]');
      expect(parsed.endpoints[0].rawUrl).not.toContain('TOP_SECRET_123');
      expect(parsed.endpoints[0].rawUrl).not.toContain('MY_PASS');
      expect(parsed.endpoints[0].headers[0].value).toBe('[REDACTED]');
      expect(parsed.endpoints[0].category).toBe('Authentication');
      expect(parsed.endpoints[1].category).toBe('Apex Classes');
    });

    it('parses the sample CCC Postman collection if present on disk without leaking secrets', () => {
      const samplePath = path.resolve('C:/salesforce/postman/CCC .postman_collection.json');
      if (!fs.existsSync(samplePath)) return;
      const raw = JSON.parse(fs.readFileSync(samplePath, 'utf8'));
      const parsed = svc.parseCollectionJson(raw);

      expect(parsed.name.trim()).toBe('CCC');
      expect(parsed.endpoints.length).toBeGreaterThanOrEqual(10);
      const categories = new Set(parsed.endpoints.map((e) => e.category));
      expect(categories.has('Apex Classes')).toBe(true);
      expect(categories.has('Apex Triggers')).toBe(true);
      expect(categories.has('Flows')).toBe(true);
      expect(categories.has('Validation Rules')).toBe(true);
    });
  });

  describe('SalesforceOAuthService (PKCE & ID normalization)', () => {
    const sfOAuth = new SalesforceOAuthService({} as any, {} as any);

    it('generates S256 PKCE code challenge matching verifier and valid authorize URL', () => {
      const { codeVerifier, codeChallenge } = sfOAuth.generatePkcePair();
      expect(codeVerifier.length).toBeGreaterThanOrEqual(43);
      expect(codeChallenge.length).toBeGreaterThan(20);
      expect(codeChallenge).not.toBe(codeVerifier);

      const url = new URL(
        sfOAuth.buildAuthorizationUrl({
          loginUrl: 'https://custom-sandbox.sandbox.my.salesforce.com/',
          clientId: 'client_123',
          callbackUrl: 'http://localhost:4000/api/auth/salesforce/callback',
          scopes: 'api openid',
          state: 'state_xyz',
          codeChallenge,
          loginHint: 'student@sbx01.example',
        }),
      );
      expect(url.pathname).toBe('/services/oauth2/authorize');
      expect(url.searchParams.get('code_challenge')).toBe(codeChallenge);
      expect(url.searchParams.get('code_challenge_method')).toBe('S256');
      expect(url.searchParams.get('state')).toBe('state_xyz');
      expect(url.searchParams.get('login_hint')).toBe('student@sbx01.example');
    });

    it('normalizes 15-char and 18-char Salesforce Organization IDs identically', () => {
      expect(normalizeSfId('00D5g000008AbCd')).toBe(normalizeSfId('00D5g000008AbCdEFG'));
    });
  });

  describe('AuthService OAuth Callback Sandbox & Identity Isolation', () => {
    let prismaMock: any;
    let auditMock: any;
    let sfOAuthMock: any;
    let authService: AuthService;

    beforeEach(() => {
      prismaMock = {
        oAuthState: {
          findUnique: vi.fn(),
          update: vi.fn().mockResolvedValue({}),
        },
        student: {
          update: vi.fn().mockResolvedValue({}),
        },
      };
      auditMock = {
        logLogin: vi.fn().mockResolvedValue({}),
        logAction: vi.fn().mockResolvedValue({}),
      };
      sfOAuthMock = {
        exchangeAuthorizationCode: vi.fn().mockResolvedValue({
          accessToken: 'sf-access',
          refreshToken: 'sf-refresh',
          instanceUrl: 'https://sbx1.sandbox.my.salesforce.com',
          scope: 'api',
          idUrl: 'https://test.salesforce.com/id/00D1/0051',
        }),
        fetchUserIdentity: vi.fn(),
      };
      authService = new AuthService(
        prismaMock,
        { get: () => undefined } as any,
        new EncryptionService({ get: () => undefined } as any),
        auditMock,
        sfOAuthMock,
      );
    });

    it('rejects OAuth login when authenticated Organization ID differs from assigned Sandbox Org ID', async () => {
      prismaMock.oAuthState.findUnique.mockResolvedValue({
        id: 'st-1',
        state: 'valid-state',
        codeVerifier: 'verifier',
        flowType: 'STUDENT_SANDBOX',
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        studentId: 'stu-db-1',
        salesforceOrg: {
          id: 'org-sbx-1',
          orgKind: 'SANDBOX',
          orgId: '00DSB1000000001AAA',
          loginUrl: 'https://test.salesforce.com',
          instanceUrl: 'https://sbx1.sandbox.my.salesforce.com',
          status: 'ACTIVE',
          configuration: { oauthClientId: 'cid', oauthClientSecretEnc: 'iv:tag:ct', callbackUrl: 'http://cb' },
        },
        student: { id: 'stu-db-1', collegeId: 'col-1', assignments: [{ isActive: true }] },
      });

      sfOAuthMock.fetchUserIdentity.mockResolvedValue({
        userId: '005000000000001AAA',
        organizationId: '00DOTHERORG0001AAA', // Wrong Sandbox Org!
        username: 'student1@sbx1.example',
        email: 'student1@college.edu',
        name: 'Student One',
      });

      await expect(
        authService.handleSalesforceCallback({ code: 'auth-code', state: 'valid-state' }),
      ).rejects.toThrow(ForbiddenException);

      expect(auditMock.logAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'SANDBOX_ORG_MISMATCH', status: 'FAILED' }),
      );
    });

    it('marks MISMATCH & rejects login when Salesforce Username does not match student record', async () => {
      prismaMock.oAuthState.findUnique.mockResolvedValue({
        id: 'st-2',
        state: 'valid-state-2',
        codeVerifier: 'verifier',
        flowType: 'STUDENT_SANDBOX',
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        studentId: 'stu-db-1',
        salesforceOrg: {
          id: 'org-sbx-1',
          orgKind: 'SANDBOX',
          orgId: '00DSB1000000001AAA',
          loginUrl: 'https://test.salesforce.com',
          instanceUrl: 'https://sbx1.sandbox.my.salesforce.com',
          status: 'ACTIVE',
          configuration: { oauthClientId: 'cid', oauthClientSecretEnc: 'iv:tag:ct', callbackUrl: 'http://cb' },
        },
        student: {
          id: 'stu-db-1',
          userId: 'usr-1',
          collegeId: 'col-1',
          assignedSandboxId: 'org-sbx-1',
          salesforceUsername: 'expected.student@sbx1.edu',
          salesforceUserId: null,
          status: 'ACTIVE',
          deletedAt: null,
          college: { status: 'ACTIVE' },
          assignments: [{ isActive: true }],
        },
      });

      sfOAuthMock.fetchUserIdentity.mockResolvedValue({
        userId: '005000000000999AAA',
        organizationId: '00DSB1000000001AAA', // Correct org, wrong student identity
        username: 'someone.else@sbx1.edu',
        email: 'other@sbx1.edu',
        name: 'Someone Else',
      });

      await expect(
        authService.handleSalesforceCallback({ code: 'auth-code', state: 'valid-state-2' }),
      ).rejects.toThrow(ForbiddenException);

      expect(prismaMock.student.update).toHaveBeenCalledWith({
        where: { id: 'stu-db-1' },
        data: expect.objectContaining({ verificationStatus: 'MISMATCH' }),
      });
      expect(auditMock.logAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'SALESFORCE_IDENTITY_MISMATCH', status: 'FAILED' }),
      );
    });

    it('verifies student identity on Sandbox callback, encrypts tokens, marks invitation accepted, and creates session', async () => {
      const txMock = {
        student: { update: vi.fn().mockResolvedValue({}) },
        user: { update: vi.fn().mockResolvedValue({}) },
        invitation: { updateMany: vi.fn().mockResolvedValue({}) },
        salesforceOAuthConnection: { upsert: vi.fn().mockResolvedValue({}) },
      };
      prismaMock.$transaction = vi.fn(async (cb: any) => cb(txMock));
      prismaMock.systemSetting = { findUnique: vi.fn().mockResolvedValue(null) };
      prismaMock.studentSession = { create: vi.fn().mockResolvedValue({}) };

      prismaMock.oAuthState.findUnique.mockResolvedValue({
        id: 'st-3',
        state: 'valid-state-3',
        codeVerifier: 'verifier',
        flowType: 'STUDENT_SANDBOX',
        expectedUserId: 'usr-1',
        usedAt: null,
        expiresAt: new Date(Date.now() + 60_000),
        studentId: 'stu-db-1',
        redirectPath: '/student/dashboard',
        salesforceOrg: {
          id: 'org-sbx-1',
          name: 'Sandbox 01',
          orgKind: 'SANDBOX',
          orgId: '00DSB1000000001AAA',
          loginUrl: 'https://test.salesforce.com',
          instanceUrl: 'https://sbx1.sandbox.my.salesforce.com',
          status: 'ACTIVE',
          configuration: { oauthClientId: 'cid', oauthClientSecretEnc: 'iv:tag:ct', callbackUrl: 'http://cb' },
        },
        student: {
          id: 'stu-db-1',
          userId: 'usr-1',
          collegeId: 'col-1',
          assignedSandboxId: 'org-sbx-1',
          salesforceUsername: 'student.sbx@example.org',
          salesforceEmail: null,
          salesforceUserId: null,
          status: 'ACTIVE',
          deletedAt: null,
          college: { status: 'ACTIVE' },
          assignments: [{ isActive: true }],
        },
      });

      sfOAuthMock.fetchUserIdentity.mockResolvedValue({
        userId: '005000000000123AAA',
        organizationId: '00DSB1000000001', // 15-char form matching 18-char stored orgId
        username: 'student.sbx@example.org',
        email: 'registered@college.edu',
        name: 'Verified Student',
      });

      const res = await authService.handleSalesforceCallback({ code: 'auth-code', state: 'valid-state-3' });
      expect(res.redirectPath).toBe('/student/dashboard');
      expect(res.session?.rawToken).toBeTruthy();
      expect(txMock.student.update).toHaveBeenCalledWith({
        where: { id: 'stu-db-1' },
        data: expect.objectContaining({
          salesforceUserId: '005000000000123AAA',
          salesforceOrganizationId: '00DSB1000000001',
          salesforceSandboxName: 'Sandbox 01',
          salesforceEmail: 'registered@college.edu',
          verificationStatus: 'VERIFIED',
          lastSuccessfulLoginAt: expect.any(Date),
          lastLoginAttemptAt: expect.any(Date),
        }),
      });
      expect(txMock.invitation.updateMany).toHaveBeenCalled();
      expect(txMock.salesforceOAuthConnection.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          create: expect.objectContaining({
            salesforceUserId: '005000000000123AAA',
            salesforceUsername: 'student.sbx@example.org',
          }),
        }),
      );
      const savedConn = txMock.salesforceOAuthConnection.upsert.mock.calls[0][0].create;
      expect(savedConn.accessTokenEnc).not.toBe('sf-access');
    });

    it('authenticates Student via Username/Email + Portal Password and rejects mismatched email or wrong password', async () => {
      const pwHash = await bcrypt.hash('PortalPass!123', 4);
      const prismaLocal: any = {
        student: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'stu-pw-1',
            userId: 'usr-pw-1',
            fullName: 'Student One',
            email: 'student1@college.edu',
            collegeId: 'col-1',
            status: 'ACTIVE',
            college: { status: 'ACTIVE' },
            user: { isActive: true, passwordHash: pwHash },
            assignedSandbox: { id: 'org-sbx-1', orgId: '00DSBX000000001AAA' },
            assignments: [{ isActive: true, salesforceOrgId: 'org-sbx-1' }],
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        user: { update: vi.fn().mockResolvedValue({}) },
        $transaction: vi.fn().mockResolvedValue([]),
        systemSetting: { findUnique: vi.fn().mockResolvedValue(null) },
        studentSession: { create: vi.fn().mockResolvedValue({}) },
      };

      const svc = new AuthService(
        prismaLocal,
        { get: () => undefined } as any,
        new EncryptionService({ get: () => undefined } as any),
        { logLogin: vi.fn().mockResolvedValue({}), logAction: vi.fn().mockResolvedValue({}) } as any,
        sfOAuthMock,
      );

      await expect(
        svc.loginStudentWithPassword('student.sf@sbx', 'PortalPass!123', {
          expectedEmail: 'wrong@college.edu',
        }),
      ).rejects.toThrow('Username and Email address do not match the same student record.');

      await expect(svc.loginStudentWithPassword('student.sf@sbx', 'WrongPass')).rejects.toThrow(
        'Invalid Student Username/Email or Password.',
      );

      const okRes = await svc.loginStudentWithPassword('student.sf@sbx', 'PortalPass!123', {
        expectedEmail: 'student1@college.edu',
      });
      expect(okRes.user.roleCode).toBe('STUDENT');
      expect(okRes.session.rawToken).toBeTruthy();
    });
  });

  describe('AuthService Trainer & Coordinator Salesforce Production OAuth', () => {
    it('routes Trainer login by Trainer ID automatically to active Production org with bound expectedUserId', async () => {
      const prismaMock: any = {
        salesforceOrg: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'org-prod-1',
            name: 'CloudCentric Prod',
            orgId: '00DPROD00000001AAA',
            orgKind: 'PRODUCTION',
            loginUrl: 'https://login.salesforce.com',
            status: 'ACTIVE',
            configuration: {
              oauthClientId: 'prod-cid',
              callbackUrl: 'http://localhost:4000/api/auth/salesforce/callback',
              scopes: 'api openid',
            },
          }),
        },
        trainer: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'trn-db-1',
            trainerId: 'TRN-001',
            userId: 'usr-trn-1',
            collegeId: 'col-1',
            status: 'ACTIVE',
            user: { isActive: true },
            college: { status: 'ACTIVE' },
            batches: [],
          }),
        },
        oAuthState: { create: vi.fn().mockResolvedValue({}) },
      };

      const sfOAuthMock: any = {
        generatePkcePair: () => ({ codeVerifier: 'ver-123', codeChallenge: 'chal-123' }),
        buildAuthorizationUrl: ({ loginUrl, clientId }: any) =>
          `${loginUrl}/services/oauth2/authorize?client_id=${clientId}&code_challenge=chal-123`,
      };

      const svc = new AuthService(
        prismaMock,
        { get: () => undefined } as any,
        new EncryptionService({ get: () => undefined } as any),
        { logLogin: vi.fn(), logAction: vi.fn() } as any,
        sfOAuthMock,
      );

      const res = await svc.initiateStaffProductionLogin('TRN-001', 'TRAINER', {
        frontendOrigin: 'http://localhost:5174',
      });

      expect(res.authorizationUrl).toContain('https://login.salesforce.com/services/oauth2/authorize');
      expect(prismaMock.oAuthState.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            flowType: 'TRAINER_PRODUCTION',
            expectedUserId: 'usr-trn-1',
            salesforceOrgId: 'org-prod-1',
            frontendOrigin: 'http://localhost:5174',
          }),
        }),
      );
    });

    it('rejects Coordinator callback when authenticated user differs from initiated Coordinator (expectedUserId mismatch)', async () => {
      const auditMock = { logLogin: vi.fn().mockResolvedValue({}), logAction: vi.fn().mockResolvedValue({}) };
      const prismaMock: any = {
        oAuthState: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'st-crd-1',
            state: 'coord-state',
            codeVerifier: 'ver',
            flowType: 'COORDINATOR_PRODUCTION',
            expectedUserId: 'usr-crd-expected',
            usedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
            salesforceOrg: {
              id: 'org-prod-1',
              orgKind: 'PRODUCTION',
              orgId: '00DPROD00000001AAA',
              loginUrl: 'https://login.salesforce.com',
              instanceUrl: 'https://ccc.my.salesforce.com',
              status: 'ACTIVE',
              configuration: { oauthClientId: 'prod-cid', oauthClientSecretEnc: 'iv:tag:ct', callbackUrl: 'http://cb' },
            },
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        coordinator: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'crd-other',
            userId: 'usr-crd-other', // Authenticated as another coordinator!
            collegeId: 'col-2',
            status: 'ACTIVE',
            user: { isActive: true },
            college: { status: 'ACTIVE' },
          }),
        },
      };

      const sfOAuthMock: any = {
        exchangeAuthorizationCode: vi.fn().mockResolvedValue({
          accessToken: 'sf-tok',
          refreshToken: null,
          instanceUrl: 'https://ccc.my.salesforce.com',
          scope: 'api',
          idUrl: 'https://login.salesforce.com/id/00D/005',
        }),
        fetchUserIdentity: vi.fn().mockResolvedValue({
          userId: '005PROD00000009AAA',
          organizationId: '00DPROD00000001AAA',
          username: 'other.coord@ccc.prod',
          email: 'other.coord@college.edu',
          name: 'Other Coord',
        }),
      };

      const svc = new AuthService(
        prismaMock,
        { get: () => undefined } as any,
        new EncryptionService({ get: () => undefined } as any),
        auditMock as any,
        sfOAuthMock,
      );

      await expect(
        svc.handleSalesforceCallback({ code: 'code', state: 'coord-state' }),
      ).rejects.toThrow(ForbiddenException);

      expect(auditMock.logAction).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'STAFF_IDENTITY_MISMATCH', status: 'FAILED' }),
      );
    });

    it('denies Trainer callback when Trainer authenticated against a SANDBOX org instead of PRODUCTION', async () => {
      const prismaMock: any = {
        oAuthState: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'st-trn-bad',
            state: 'trn-state-bad',
            codeVerifier: 'ver',
            flowType: 'TRAINER_PRODUCTION',
            expectedUserId: 'usr-trn-1',
            usedAt: null,
            expiresAt: new Date(Date.now() + 60_000),
            salesforceOrg: {
              id: 'org-sbx-1',
              orgKind: 'SANDBOX', // Invalid for Trainer!
              orgId: '00DSBX000000001AAA',
              loginUrl: 'https://test.salesforce.com',
              instanceUrl: 'https://sbx.sandbox.my.salesforce.com',
              status: 'ACTIVE',
              configuration: { oauthClientId: 'cid', oauthClientSecretEnc: 'iv:tag:ct', callbackUrl: 'http://cb' },
            },
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      };

      const sfOAuthMock: any = {
        exchangeAuthorizationCode: vi.fn().mockResolvedValue({
          accessToken: 'sf-tok',
          refreshToken: null,
          instanceUrl: 'https://sbx.sandbox.my.salesforce.com',
          scope: 'api',
          idUrl: 'https://test.salesforce.com/id/00D/005',
        }),
        fetchUserIdentity: vi.fn().mockResolvedValue({
          userId: '005SBX000000001AAA',
          organizationId: '00DSBX000000001AAA',
          username: 'trainer@ccc.sbx',
          email: 'trainer@college.edu',
          name: 'Trainer User',
        }),
      };

      const svc = new AuthService(
        prismaMock,
        { get: () => undefined } as any,
        new EncryptionService({ get: () => undefined } as any),
        { logLogin: vi.fn(), logAction: vi.fn() } as any,
        sfOAuthMock,
      );

      await expect(
        svc.handleSalesforceCallback({ code: 'code', state: 'trn-state-bad' }),
      ).rejects.toThrow('Trainers and Coordinators must authenticate against the Salesforce Production org.');
    });
  });

  describe('SalesforceApiService (Isolation & SOQL Safety)', () => {
    it('rejects SOQL injection attempts in API names and record IDs', () => {
      expect(assertSafeApiName('Student__c')).toBe('Student__c');
      expect(() => assertSafeApiName('Account; DELETE FROM User')).toThrow(BadRequestException);
      expect(assertSafeSfId('0015g00000ABCDeAAA')).toBe('0015g00000ABCDeAAA');
      expect(() => assertSafeSfId("001' OR Name != '")).toThrow(BadRequestException);
      expect(escapeSoqlLiteral("O'Reilly")).toBe("O\\'Reilly");
    });

    it('rejects cross-sandbox access when connection org differs from verified session org', async () => {
      const prismaMock = {
        salesforceOAuthConnection: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'conn-1',
            isRevoked: false,
            accessTokenEnc: 'dummy',
            salesforceOrg: { id: 'org-1', orgKind: 'SANDBOX', orgId: '00DWRONGORG1234', instanceUrl: 'https://wrong.sf.com' },
          }),
        },
      } as any;

      const sfApi = new SalesforceApiService(
        prismaMock,
        new EncryptionService({ get: () => undefined } as any),
        {} as any,
      );

      await expect(
        sfApi.resolveStudentSandboxContext({
          userId: 'usr-1',
          roleCode: 'STUDENT',
          assignedSandboxId: 'org-1',
          verifiedOrgId: '00DEXPECTED1234',
        } as any),
      ).rejects.toThrow(ForbiddenException);

      prismaMock.salesforceOAuthConnection.findUnique.mockResolvedValue({
        id: 'conn-1',
        isRevoked: false,
        accessTokenEnc: 'dummy',
        salesforceOrg: { id: 'org-1', orgKind: 'PRODUCTION', orgId: '00DEXPECTED1234', instanceUrl: 'https://prod.sf.com' },
      });
      await expect(
        sfApi.resolveStudentSandboxContext({
          userId: 'usr-1',
          roleCode: 'STUDENT',
          assignedSandboxId: 'org-1',
          verifiedOrgId: '00DEXPECTED1234',
        } as any),
      ).rejects.toThrow('Sandbox isolation violation: non-Sandbox org rejected.');

      prismaMock.salesforceOAuthConnection.findUnique.mockResolvedValue({ id: 'conn-1', isRevoked: true });
      await expect(
        sfApi.resolveStudentSandboxContext({
          userId: 'usr-1',
          roleCode: 'STUDENT',
          assignedSandboxId: 'org-1',
          verifiedOrgId: '00DEXPECTED1234',
        } as any),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('dynamically generates REST & Tooling endpoint paths from org instanceUrl, apiVersion, and apiConfig templates', async () => {
      const enc = new EncryptionService({ get: () => undefined } as any);
      const prismaMock = {
        salesforceOAuthConnection: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'conn-dyn',
            isRevoked: false,
            instanceUrl: 'https://sbx-09.sandbox.my.salesforce.com/',
            accessTokenEnc: enc.encrypt('live-sf-token'),
            salesforceOrg: {
              id: 'org-9',
              orgKind: 'SANDBOX',
              orgId: '00DSBX000000009AAA',
              instanceUrl: 'https://sbx-09.sandbox.my.salesforce.com',
              configuration: { apiVersion: 'v66.0' },
              apiConfig: {
                sobjectsEndpoint: '/services/data/{{version}}/sobjects/',
                queryEndpoint: '/services/data/{{version}}/query/',
                toolingEndpoint: '/services/data/{{version}}/tooling/query/',
              },
            },
          }),
        },
      } as any;

      const sfApi = new SalesforceApiService(prismaMock, enc, {} as any);
      const ctx = await sfApi.resolveStudentSandboxContext({
        userId: 'usr-stu-9',
        roleCode: 'STUDENT',
        assignedSandboxId: 'org-9',
        verifiedOrgId: '00DSBX000000009AAA',
      } as any);

      expect(ctx.instanceUrl).toBe('https://sbx-09.sandbox.my.salesforce.com');
      expect(ctx.accessToken).toBe('live-sf-token');
      expect(ctx.endpoints.sobjects).toBe('/services/data/v66.0/sobjects/');
      expect(ctx.endpoints.tooling).toBe('/services/data/v66.0/tooling/query/');
    });

    it('follows Salesforce nextRecordsUrl pagination across batches and omits Metadata on bulk ValidationRule list', async () => {
      const enc = new EncryptionService({ get: () => undefined } as any);
      const prismaMock: any = {
        salesforceOAuthConnection: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'conn-pg',
            isRevoked: false,
            instanceUrl: 'https://sbx.sandbox.my.salesforce.com',
            accessTokenEnc: enc.encrypt('tok-pg'),
            salesforceOrg: {
              id: 'org-pg',
              orgKind: 'SANDBOX',
              orgId: '00DSBX000000001AAA',
              instanceUrl: 'https://sbx.sandbox.my.salesforce.com',
              configuration: { apiVersion: 'v66.0' },
              apiConfig: {},
            },
          }),
        },
        sandboxMetadataCache: { findUnique: vi.fn().mockResolvedValue(null), upsert: vi.fn().mockResolvedValue({}) },
        salesforceApiLog: { create: vi.fn().mockResolvedValue({}) },
      };

      const sfApi = new SalesforceApiService(prismaMock, enc, {} as any);
      const origFetch = globalThis.fetch;
      try {
        // 1. Multi-page SOQL pagination
        const fetchMock = vi
          .fn()
          .mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => ({
              totalSize: 3,
              done: false,
              nextRecordsUrl: '/services/data/v66.0/tooling/query/01gxx-2',
              records: [{ Id: '1', Name: 'ClassA' }, { Id: '2', Name: 'ClassB' }],
            }),
          } as any)
          .mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => ({
              totalSize: 3,
              done: true,
              records: [{ Id: '3', Name: 'ClassC' }],
            }),
          } as any);
        globalThis.fetch = fetchMock;

        const paged = await sfApi.getApexClasses({
          userId: 'u1',
          roleCode: 'STUDENT',
          assignedSandboxId: 'org-pg',
          verifiedOrgId: '00DSBX000000001AAA',
        } as any);
        expect(paged.records).toHaveLength(3);
        expect(paged.source).toBe('LIVE');
        if (paged.source === 'LIVE') {
          expect(paged.pagesFetched).toBe(2);
        }

        // 2. ValidationRule list query avoids Metadata field; detail query includes Metadata
        const vrMock = vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ totalSize: 1, done: true, records: [{ Id: '03d000000000001AAA', ValidationName: 'VR_1' }] }),
        } as any);
        globalThis.fetch = vrMock;

        await sfApi.getValidationRules({
          userId: 'u1',
          roleCode: 'STUDENT',
          assignedSandboxId: 'org-pg',
          verifiedOrgId: '00DSBX000000001AAA',
        } as any);
        expect(String(vrMock.mock.calls[0][0])).not.toContain('Metadata');

        await sfApi.getValidationRuleDetail(
          {
            userId: 'u1',
            roleCode: 'STUDENT',
            assignedSandboxId: 'org-pg',
            verifiedOrgId: '00DSBX000000001AAA',
          } as any,
          '03d000000000001AAA',
        );
        expect(String(vrMock.mock.calls[1][0])).toContain('Metadata');
      } finally {
        globalThis.fetch = origFetch;
      }
    });
  });

  describe('SandboxesService (Test Connection Statuses)', () => {
    it('returns Configuration Incomplete when required OAuth/URL fields are missing', async () => {
      const prismaMock: any = {
        salesforceOrg: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'org-inc',
            orgId: '',
            instanceUrl: 'not-a-url',
            loginUrl: 'https://test.salesforce.com',
            configuration: null,
          }),
        },
      };
      const svc = new SandboxesService(
        prismaMock,
        new EncryptionService({ get: () => undefined } as any),
        { logAction: vi.fn().mockResolvedValue({}) } as any,
      );

      const res = await svc.testConnection('org-inc', 'admin-1');
      expect(res.ok).toBe(false);
      expect(res.status).toBe('Configuration Incomplete');
    });

    it('reports Connected, Invalid Credentials, Organization ID Mismatch, and Connection Failed accurately', async () => {
      const enc = new EncryptionService({ get: () => undefined } as any);
      const secretEnc = enc.encrypt('super-client-secret');
      const auditMock = { logAction: vi.fn().mockResolvedValue({}) } as any;
      const prismaMock: any = {
        salesforceOrg: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'org-1',
            name: 'Sandbox 01',
            orgId: '00DSBX000000001AAA',
            instanceUrl: 'https://sbx01.sandbox.my.salesforce.com',
            loginUrl: 'https://test.salesforce.com',
            configuration: {
              oauthClientId: 'cid-123',
              oauthClientSecretEnc: secretEnc,
              callbackUrl: 'http://localhost:4000/api/auth/salesforce/callback',
              apiVersion: 'v66.0',
              extraConfig: {},
            },
          }),
        },
        sandboxConfiguration: { update: vi.fn().mockResolvedValue({}) },
      };

      const svc = new SandboxesService(prismaMock, enc, auditMock);
      const originalFetch = globalThis.fetch;

      try {
        // 1. Invalid Credentials
        globalThis.fetch = vi.fn().mockResolvedValue({
          ok: false,
          status: 400,
          json: async () => ({ error: 'invalid_client', error_description: 'invalid client credentials' }),
        } as any);
        const invalidRes = await svc.testConnection('org-1', 'admin-1');
        expect(invalidRes.ok).toBe(false);
        expect(invalidRes.status).toBe('Invalid Credentials');

        // 2. Organization ID Mismatch
        globalThis.fetch = vi
          .fn()
          .mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => ({ access_token: 'tok-1', instance_url: 'https://sbx01.sandbox.my.salesforce.com' }),
          } as any)
          .mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => ({
              records: [{ Id: '00DOTHERORG00009AAA', Name: 'Wrong Sandbox', OrganizationType: 'Developer Edition', InstanceName: 'CS99', IsSandbox: true }],
            }),
          } as any);
        const mismatchRes = await svc.testConnection('org-1', 'admin-1');
        expect(mismatchRes.ok).toBe(false);
        expect(mismatchRes.status).toBe('Organization ID Mismatch');

        // 3. Connected
        globalThis.fetch = vi
          .fn()
          .mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => ({ access_token: 'tok-2', instance_url: 'https://sbx01.sandbox.my.salesforce.com' }),
          } as any)
          .mockResolvedValueOnce({
            ok: true,
            status: 200,
            json: async () => ({
              records: [{ Id: '00DSBX000000001', Name: 'Sandbox 01', OrganizationType: 'Enterprise Edition', InstanceName: 'CS12', IsSandbox: true }],
            }),
          } as any);
        const okRes = await svc.testConnection('org-1', 'admin-1');
        expect(okRes.ok).toBe(true);
        expect(okRes.status).toBe('Connected');
        expect(okRes.organizationInfo?.name).toBe('Sandbox 01');

        // 4. Connection Failed
        globalThis.fetch = vi.fn().mockRejectedValue(new Error('ENOTFOUND'));
        const failRes = await svc.testConnection('org-1', 'admin-1');
        expect(failRes.ok).toBe(false);
        expect(failRes.status).toBe('Connection Failed');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe('StudentsService (College -> Batch Validation)', () => {
    it('blocks student creation when batch belongs to a different college', async () => {
      const prismaMock = {
        student: { findFirst: vi.fn().mockResolvedValue(null) },
        user: { findUnique: vi.fn().mockResolvedValue(null) },
        college: { findFirst: vi.fn().mockResolvedValue({ id: 'col-A', status: 'ACTIVE' }) },
        batch: { findFirst: vi.fn().mockResolvedValue({ id: 'batch-B', collegeId: 'col-B' }) },
      } as any;

      const svc = new StudentsService(prismaMock, {} as any, {} as any);

      await expect(
        svc.create(
          {
            studentId: 'STU-900',
            fullName: 'Test Student',
            email: 'test@college.edu',
            mobileNumber: '9876543210',
            collegeId: 'col-A',
            batchId: 'batch-B',
            salesforceUsername: 'test@sbx.edu',
          },
          'admin-1',
        ),
      ).rejects.toThrow('Selected batch does not belong to the chosen college.');
    });
  });

  describe('AdminSalesforceService (Student-Wise Isolation & Bulk Background Sync)', () => {
    it('blocks non-Admin roles from Admin Sandbox resolution and rejects mismatched Org IDs', async () => {
      const enc = new EncryptionService({ get: () => undefined } as any);
      const sfOAuth = {
        fetchUserIdentity: vi.fn().mockResolvedValue({
          userId: '005000000000001',
          organizationId: '00DWRONGORG0000001',
          username: 'admin@sbx.test',
        }),
      } as any;
      const prismaMock: any = {
        student: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'stu-1',
            fullName: 'Student A',
            assignedSandboxId: 'sbx-A',
            assignedSandbox: {
              id: 'sbx-A',
              name: 'Sandbox A',
              orgId: '00DSBX000000001AAA',
              orgKind: 'SANDBOX',
              instanceUrl: 'https://sbxa.sandbox.my.salesforce.com',
              loginUrl: 'https://sbxa.sandbox.my.salesforce.com',
              configuration: {
                oauthClientId: 'cid-a',
                oauthClientSecretEnc: enc.encrypt('secret-a'),
                apiVersion: 'v66.0',
              },
            },
          }),
        },
        salesforceOAuthConnection: {
          findUnique: vi.fn().mockResolvedValue(null),
        },
      };

      const sfApi = new SalesforceApiService(prismaMock, enc, sfOAuth);
      await expect(
        sfApi.resolveAdminSandboxContext({ userId: 'u-stu', roleCode: 'STUDENT' } as any, { studentId: 'stu-1' }),
      ).rejects.toThrow(ForbiddenException);

      const origFetch = globalThis.fetch;
      try {
        globalThis.fetch = vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ access_token: 'adm-tok', instance_url: 'https://sbxa.sandbox.my.salesforce.com' }),
        } as any);

        await expect(
          sfApi.resolveAdminSandboxContext({ userId: 'u-adm', roleCode: 'ADMIN' } as any, { studentId: 'stu-1' }),
        ).rejects.toThrow('Salesforce Organization ID mismatch');
      } finally {
        globalThis.fetch = origFetch;
      }
    });

    it('processes bulk background sync jobs per Sandbox and supports retrying failed sync runs', async () => {
      const updates: any[] = [];
      const historyCreates: any[] = [];
      const prismaMock: any = {
        salesforceOrg: {
          findMany: vi.fn().mockResolvedValue([{ id: 'sbx-1', name: 'Sandbox 1', orgId: '00DSBX000000001AAA' }]),
        },
        metadataSyncJob: {
          create: vi.fn().mockResolvedValue({ id: 'job-1', status: 'QUEUED', totalOrgs: 1 }),
          update: vi.fn().mockImplementation(async (arg) => {
            updates.push(arg);
            return arg;
          }),
        },
        metadataSyncHistory: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'hist-1',
            salesforceOrgId: 'sbx-1',
            studentId: 'stu-1',
            syncJobId: 'job-1',
          }),
          create: vi.fn().mockImplementation(async (arg) => {
            historyCreates.push(arg);
            return { id: 'hist-new', ...arg.data };
          }),
        },
      };

      const sfApiMock: any = {
        resolveAdminSandboxContext: vi.fn().mockResolvedValue({ sandboxOrg: { id: 'sbx-1', orgId: '00DSBX000000001AAA' } }),
        getSandboxMetadataOverview: vi.fn().mockResolvedValue({ syncStatus: 'SUCCESS', counts: { totalObjects: 500 } }),
      };

      const adminSvc = new AdminSalesforceService(prismaMock, sfApiMock, { logAction: vi.fn().mockResolvedValue({}) } as any);
      await adminSvc.executeSyncJobInBackground(
        { userId: 'u-adm', roleCode: 'ADMIN' } as any,
        'job-1',
        [{ id: 'sbx-1', name: 'Sandbox 1', orgId: '00DSBX000000001AAA' }],
      );

      expect(updates.some((u) => u.data.status === 'SUCCESS' && u.data.completedOrgs === 1)).toBe(true);

      const retryRes = await adminSvc.retrySyncHistory({ userId: 'u-adm', roleCode: 'ADMIN' } as any, 'hist-1');
      expect(retryRes.ok).toBe(true);
      expect(sfApiMock.getSandboxMetadataOverview).toHaveBeenCalledWith(
        expect.anything(),
        true,
        expect.anything(),
        expect.objectContaining({ triggerMode: 'RETRY' }),
      );
    });
  });

  describe('Multi-Sandbox Support (Canonical URLs, PKCE-Ready Check & Admin PKCE)', () => {
    it('canonicalizes Salesforce Lightning URLs to My Domain OAuth/REST base URLs and detects PKCE-ready sandboxes', async () => {
      expect(canonicalizeSalesforceUrl('https://cloudcentric--coep1.sandbox.lightning.force.com/')).toBe(
        'https://cloudcentric--coep1.sandbox.my.salesforce.com',
      );
      expect(canonicalizeSalesforceUrl('https://cloudcentric--coep2.sandbox.my.salesforce.com/')).toBe(
        'https://cloudcentric--coep2.sandbox.my.salesforce.com',
      );

      const enc = new EncryptionService({ get: () => undefined } as any);
      const prismaMock: any = {
        salesforceOrg: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'org-coep1',
            name: 'COEP1 Student Sandbox',
            orgId: 'PENDING_COEP1',
            orgKind: 'SANDBOX',
            instanceUrl: 'https://cloudcentric--coep1.sandbox.lightning.force.com',
            loginUrl: 'https://cloudcentric--coep1.sandbox.lightning.force.com',
            configuration: {
              oauthClientId: 'cid-coep1',
              oauthClientSecretEnc: enc.encrypt('secret-coep1'),
              callbackUrl: 'http://localhost:4000/api/auth/salesforce/callback',
              apiVersion: 'v66.0',
              scopes: 'api refresh_token openid profile email',
            },
          }),
        },
        salesforceOAuthConnection: { findFirst: vi.fn().mockResolvedValue(null) },
        sandboxConfiguration: { update: vi.fn().mockResolvedValue({}) },
      };

      const svc = new SandboxesService(prismaMock, enc, { logAction: vi.fn().mockResolvedValue({}) } as any);
      const origFetch = globalThis.fetch;
      try {
        globalThis.fetch = vi
          .fn()
          .mockResolvedValueOnce({
            ok: false,
            status: 400,
            json: async () => ({ error: 'invalid_grant', error_description: 'no client credentials user enabled' }),
          } as any)
          .mockResolvedValueOnce({ ok: true, status: 200 } as any)
          .mockResolvedValueOnce({ ok: true, status: 200 } as any);

        const res = await svc.testConnection('org-coep1', 'adm-1');
        expect(res.ok).toBe(true);
        expect(res.status).toBe('Connected (PKCE Ready)');
      } finally {
        globalThis.fetch = origFetch;
      }

      const oAuth = new SalesforceOAuthService(prismaMock, enc);
      const authPrismaMock: any = {
        ...prismaMock,
        oAuthState: { create: vi.fn().mockResolvedValue({}) },
      };
      const authSvc = new AuthService(
        authPrismaMock,
        { get: () => undefined } as any,
        enc,
        { logAction: vi.fn().mockResolvedValue({}) } as any,
        oAuth,
      );
      const pkce = await authSvc.initiateAdminSandboxPkce('adm-1', 'ADMIN', 'org-coep1');
      expect(pkce.authorizationUrl).toContain('https://cloudcentric--coep1.sandbox.my.salesforce.com/services/oauth2/authorize');
      expect(authPrismaMock.oAuthState.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ flowType: 'ADMIN_SANDBOX', salesforceOrgId: 'org-coep1' }),
        }),
      );
    });

    it('rejects expired non-refreshable student token cleanly with CONNECTION_EXPIRED semantics', async () => {
      const enc = new EncryptionService({ get: () => undefined } as any);
      const prismaMock: any = {
        salesforceOAuthConnection: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'conn-exp',
            userId: 'u-stu2',
            salesforceOrgId: 'sbx-2',
            salesforceUserId: '0051U000002XNmxQAG',
            accessTokenEnc: enc.encrypt('expired-tok'),
            refreshTokenEnc: null,
            expiresAt: new Date(Date.now() - 60_000),
            isRevoked: false,
            salesforceOrg: {
              id: 'sbx-2',
              orgId: '00DO100000SlVORAAA',
              orgKind: 'SANDBOX',
              instanceUrl: 'https://cloudcentric--coep1.sandbox.my.salesforce.com',
              configuration: { apiVersion: 'v66.0' },
            },
          }),
        },
      };
      const sfApi = new SalesforceApiService(prismaMock, enc, {} as any);
      await expect(
        sfApi.resolveStudentSandboxContext({
          userId: 'u-stu2',
          roleCode: 'STUDENT',
          studentId: 'stu-2',
          assignedSandboxId: 'sbx-2',
          verifiedOrgId: '00DO100000SlVORAAA',
        } as any),
      ).rejects.toThrow('Salesforce connection expired');
    });
  });
});
