import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as fs from 'fs';
import * as path from 'path';
import { EncryptionService } from '../src/common/crypto/encryption.service';
import { StudentSandboxParamGuard } from '../src/common/guards/auth.guards';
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
import { CollegesService } from '../src/modules/colleges/colleges.service';
import { CoursesService } from '../src/modules/courses/courses.service';
import { BatchesService } from '../src/modules/batches/batches.service';
import { TrainersService } from '../src/modules/trainers/trainers.service';
import { CoordinatorsService } from '../src/modules/coordinators/coordinators.service';
import { StudentsController } from '../src/modules/students/students.controller';
import { CoursesController } from '../src/modules/courses/courses.controller';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { isAllowedOrigin } from '../src/common/utils/request-meta';
import { ParentHasChildrenException, PARENT_DELETE_BLOCKED_MESSAGE } from '../src/common/utils/parent-child-guard';
import {
  flattenValidationErrors,
  isComplexPasswordValue,
  isValidPhoneNumber,
  isValidUrlValue,
  SF_ORG_ID_REGEX,
  SF_USER_ID_REGEX,
  CODE_REGEX,
} from '../src/common/validation/field-validators';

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

    it('computes accurate per-object counts across Fields, Record Types, Apex Classes, Triggers, Flows, and Validation Rules and filters each module by object', async () => {
      const enc = new EncryptionService({ get: () => undefined } as any);
      const prismaMock: any = {
        salesforceOAuthConnection: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'conn-cnt',
            isRevoked: false,
            instanceUrl: 'https://sbx.sandbox.my.salesforce.com',
            accessTokenEnc: enc.encrypt('tok-cnt'),
            salesforceOrg: {
              id: 'org-cnt',
              name: 'Sandbox Counts',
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

      const userCtx = {
        userId: 'u-cnt',
        roleCode: 'STUDENT',
        assignedSandboxId: 'org-cnt',
        verifiedOrgId: '00DSBX000000001AAA',
      } as any;

      try {
        globalThis.fetch = vi.fn(async (rawUrl: any) => {
          const url = decodeURIComponent(String(rawUrl)).replace(/\+/g, ' ');
          if (url.includes('FROM EntityDefinition WHERE QualifiedApiName')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                totalSize: 1,
                done: true,
                records: [{ QualifiedApiName: 'Student__c', DurableId: '01IPl00000Mn4H7', KeyPrefix: 'a1p' }],
              }),
            } as any;
          }
          if (url.includes('FROM EntityDefinition')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                totalSize: 2,
                done: true,
                records: [
                  { QualifiedApiName: 'Student__c', DurableId: '01IPl00000Mn4H7' },
                  { QualifiedApiName: 'Account', DurableId: 'Account' },
                ],
              }),
            } as any;
          }
          if (url.includes('FROM RecordType')) {
            if (url.includes("SobjectType='Student__c'")) {
              return {
                ok: true,
                status: 200,
                json: async () => ({
                  totalSize: 2,
                  done: true,
                  records: [
                    { Id: '012a', Name: 'Full Time', SobjectType: 'Student__c', IsActive: true },
                    { Id: '012b', Name: 'Part Time', SobjectType: 'Student__c', IsActive: true },
                  ],
                }),
              } as any;
            }
            return {
              ok: true,
              status: 200,
              json: async () => ({
                totalSize: 3,
                done: true,
                records: [
                  { Id: '012a', Name: 'Full Time', SobjectType: 'Student__c', IsActive: true },
                  { Id: '012b', Name: 'Part Time', SobjectType: 'Student__c', IsActive: true },
                  { Id: '012c', Name: 'Customer', SobjectType: 'Account', IsActive: true },
                ],
              }),
            } as any;
          }
          if (url.includes('FROM ApexClass')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                totalSize: 2,
                done: true,
                records: [
                  {
                    Id: '01pa',
                    Name: 'StudentService',
                    Body: 'public class StudentService { List<Student__c> listStu = [SELECT Id FROM Student__c]; }',
                  },
                  {
                    Id: '01pb',
                    Name: 'ContactHelper',
                    Body: 'public class ContactHelper { public void run(Contact c) { /* Student__c comment ignored */ } }',
                  },
                ],
              }),
            } as any;
          }
          if (url.includes('FROM ApexTrigger')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                totalSize: 2,
                done: true,
                records: [
                  { Id: '01qa', Name: 'StudentTrigger', TableEnumOrId: '01IPl00000Mn4H7' },
                  { Id: '01qb', Name: 'AccountTrigger', TableEnumOrId: 'Account' },
                ],
              }),
            } as any;
          }
          if (url.includes('FROM FlowDefinitionView')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                totalSize: 2,
                done: true,
                records: [
                  { Id: '301a', ApiName: 'Student_Enroll_Flow', TriggerObjectOrEventId: '01IPl00000Mn4H7' },
                  { Id: '301b', ApiName: 'Account_Sync_Flow', TriggerObjectOrEventId: 'Account' },
                ],
              }),
            } as any;
          }
          if (url.includes('FROM ValidationRule')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                totalSize: 2,
                done: true,
                records: [
                  { Id: '03da', ValidationName: 'Require_Student_Email', EntityDefinitionId: '01IPl00000Mn4H7' },
                  { Id: '03db', ValidationName: 'Require_Account_Name', EntityDefinitionId: 'Account' },
                ],
              }),
            } as any;
          }
          if (url.includes('/sobjects/Student__c/describe/')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                name: 'Student__c',
                label: 'Student',
                custom: true,
                fields: [{ name: 'Id' }, { name: 'Name' }, { name: 'Email__c' }],
                recordTypeInfos: [],
                childRelationships: [],
              }),
            } as any;
          }
          if (url.includes('/sobjects/Account/describe/')) {
            return {
              ok: true,
              status: 200,
              json: async () => ({
                name: 'Account',
                label: 'Account',
                custom: false,
                fields: [{ name: 'Id' }, { name: 'Name' }],
                recordTypeInfos: [],
                childRelationships: [],
              }),
            } as any;
          }
          throw new Error(`Unexpected URL: ${url}`);
        }) as any;

        const countsRes = await sfApi.getObjectsCounts(userCtx, ['Student__c', 'Account']);
        expect(countsRes.counts['Student__c']).toEqual({
          fieldsCount: 3,
          recordTypesCount: 2,
          apexClassesCount: 1,
          apexTriggersCount: 1,
          flowsCount: 1,
          validationRulesCount: 1,
        });
        expect(countsRes.counts['Account']).toEqual({
          fieldsCount: 2,
          recordTypesCount: 1,
          apexClassesCount: 0,
          apexTriggersCount: 1,
          flowsCount: 1,
          validationRulesCount: 1,
        });

        const stuApex = await sfApi.getApexClasses(userCtx, false, undefined, 'Student__c');
        expect(stuApex.records.map((r: any) => r.Name)).toEqual(['StudentService']);

        const stuTrigs = await sfApi.getApexTriggers(userCtx, false, undefined, 'Student__c');
        expect(stuTrigs.records.map((r: any) => r.Name)).toEqual(['StudentTrigger']);

        const stuFlows = await sfApi.getFlows(userCtx, false, undefined, 'Student__c');
        expect(stuFlows.records.map((r: any) => r.ApiName)).toEqual(['Student_Enroll_Flow']);

        const stuVals = await sfApi.getValidationRules(userCtx, false, undefined, 'Student__c');
        expect(stuVals.records.map((r: any) => r.ValidationName)).toEqual(['Require_Student_Email']);

        const stuRts = await sfApi.getRecordTypes(userCtx, 'Student__c');
        expect(stuRts.records).toHaveLength(2);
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

    it('rejects frontend Sandbox/Org override attempts in StudentSandboxParamGuard and canonicalizes Lightning refresh URLs', async () => {
      const guard = new StudentSandboxParamGuard();
      const mkCtx = (query: any, body: any = {}) =>
        ({
          switchToHttp: () => ({
            getRequest: () => ({
              user: {
                roleCode: 'STUDENT',
                studentId: 'stu-1',
                assignedSandboxId: 'sbx-1',
                verifiedOrgId: '00DO100000SlSYfMAN',
              },
              query,
              body,
            }),
          }),
        }) as any;

      expect(guard.canActivate(mkCtx({ sandboxId: 'sbx-1', orgId: '00DO100000SlSYf' }))).toBe(true);
      expect(() => guard.canActivate(mkCtx({ sandboxId: 'sbx-2' }))).toThrow(ForbiddenException);
      expect(() => guard.canActivate(mkCtx({ orgId: '00DO100000SlVORAAA' }))).toThrow(ForbiddenException);
      expect(() => guard.canActivate(mkCtx({}, { studentId: 'stu-2' }))).toThrow(ForbiddenException);

      const enc = new EncryptionService({ get: () => undefined } as any);
      const prismaMock: any = {
        salesforceOAuthConnection: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'conn-1',
            isRevoked: false,
            refreshTokenEnc: enc.encrypt('rtok-1'),
            salesforceOrg: {
              loginUrl: 'https://cloudcentric--coep1.sandbox.lightning.force.com/',
              configuration: {
                oauthClientId: 'cid-1',
                oauthClientSecretEnc: enc.encrypt('sec-1'),
              },
            },
          }),
          update: vi.fn().mockResolvedValue({}),
        },
      };
      const oAuth = new SalesforceOAuthService(prismaMock, enc);
      const origFetch = globalThis.fetch;
      try {
        const fetchMock = vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({ access_token: 'new-tok-1' }),
        } as any);
        globalThis.fetch = fetchMock;
        const fresh = await oAuth.refreshAccessToken('conn-1');
        expect(fresh).toBe('new-tok-1');
        expect(String(fetchMock.mock.calls[0][0])).toBe(
          'https://cloudcentric--coep1.sandbox.my.salesforce.com/services/oauth2/token',
        );
      } finally {
        globalThis.fetch = origFetch;
      }
    });
  });

  describe('Parent-Child Deletion Guard & Integrity Validation', () => {
    const auditMock = { logAction: vi.fn().mockResolvedValue({}) } as any;
    const enc = new EncryptionService({ get: () => undefined } as any);

    it('blocks College deletion when child Courses, Batches, Trainers, Coordinators, Sandboxes, or Students exist and succeeds after children removed', async () => {
      const collegeUpdate = vi.fn().mockResolvedValue({});
      const prismaMock: any = {
        college: {
          findFirst: vi.fn().mockResolvedValue({ id: 'col-1', name: 'COEP', code: 'COEP' }),
          update: collegeUpdate,
        },
        course: { findMany: vi.fn().mockResolvedValue([{ id: 'crs-1', name: 'Computer Engineering', code: 'COMP' }]) },
        batch: { findMany: vi.fn().mockResolvedValue([{ id: 'bat-1', name: 'Batch 2026-A', code: 'COEP-B1' }]) },
        trainer: { findMany: vi.fn().mockResolvedValue([]) },
        coordinator: { findMany: vi.fn().mockResolvedValue([]) },
        salesforceOrg: { findMany: vi.fn().mockResolvedValue([]) },
        student: { findMany: vi.fn().mockResolvedValue([{ id: 'stu-1', fullName: 'Aman Singh', studentId: 'STU90001' }]) },
      };
      const svc = new CollegesService(prismaMock, auditMock);

      let caught: any;
      try {
        await svc.remove('col-1', 'admin-1');
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(ParentHasChildrenException);
      const body = caught.getResponse();
      expect(body.message).toBe(PARENT_DELETE_BLOCKED_MESSAGE);
      expect(body.error).toBe('PARENT_HAS_CHILDREN');
      expect(body.childRecords.map((r: any) => r.name)).toEqual([
        'Computer Engineering (COMP)',
        'Batch 2026-A (COEP-B1)',
        'Aman Singh (STU90001)',
      ]);
      expect(collegeUpdate).not.toHaveBeenCalled();

      prismaMock.course.findMany.mockResolvedValue([]);
      prismaMock.batch.findMany.mockResolvedValue([]);
      prismaMock.student.findMany.mockResolvedValue([]);
      const res = await svc.remove('col-1', 'admin-1');
      expect(res).toEqual({ ok: true });
      expect(collegeUpdate).toHaveBeenCalledTimes(1);
    });

    it('blocks Course, Batch, Trainer, and Sandbox deletion when child records exist and allows delete once empty', async () => {
      const courseUpdate = vi.fn().mockResolvedValue({});
      const coursePrisma: any = {
        course: { findFirst: vi.fn().mockResolvedValue({ id: 'crs-1', name: 'Comp' }), update: courseUpdate },
        batch: { findMany: vi.fn().mockResolvedValue([{ id: 'bat-1', name: 'B1', code: 'B1' }]) },
        student: { findMany: vi.fn().mockResolvedValue([]) },
      };
      const coursesSvc = new CoursesService(coursePrisma);
      await expect(coursesSvc.remove('crs-1')).rejects.toThrow(PARENT_DELETE_BLOCKED_MESSAGE);
      expect(courseUpdate).not.toHaveBeenCalled();
      coursePrisma.batch.findMany.mockResolvedValue([]);
      await expect(coursesSvc.remove('crs-1')).resolves.toEqual({ ok: true });

      const batchUpdate = vi.fn().mockResolvedValue({});
      const batchPrisma: any = {
        batch: { findFirst: vi.fn().mockResolvedValue({ id: 'bat-1', collegeId: 'col-1', code: 'B1' }), update: batchUpdate },
        student: { findMany: vi.fn().mockResolvedValue([{ id: 'stu-1', fullName: 'Rohan', studentId: 'STU01' }]) },
      };
      const batchesSvc = new BatchesService(batchPrisma, auditMock);
      await expect(batchesSvc.remove('bat-1', 'admin-1')).rejects.toThrow(PARENT_DELETE_BLOCKED_MESSAGE);
      expect(batchUpdate).not.toHaveBeenCalled();
      batchPrisma.student.findMany.mockResolvedValue([]);
      await expect(batchesSvc.remove('bat-1', 'admin-1')).resolves.toEqual({ ok: true });

      const trainerUpdate = vi.fn().mockResolvedValue({});
      const trainerPrisma: any = {
        trainer: { findFirst: vi.fn().mockResolvedValue({ id: 'trn-1', userId: 'u-1', trainerId: 'TRN-1' }), update: trainerUpdate },
        user: { update: vi.fn().mockResolvedValue({}) },
        studentSession: { updateMany: vi.fn().mockResolvedValue({}) },
        batch: { findMany: vi.fn().mockResolvedValue([]) },
        student: { findMany: vi.fn().mockResolvedValue([{ id: 'stu-1', fullName: 'Rohan', studentId: 'STU01' }]) },
        $transaction: vi.fn(async (cb: any) => cb(trainerPrisma)),
      };
      const trainersSvc = new TrainersService(trainerPrisma, auditMock);
      await expect(trainersSvc.remove('trn-1', 'admin-1')).rejects.toThrow(PARENT_DELETE_BLOCKED_MESSAGE);
      expect(trainerUpdate).not.toHaveBeenCalled();
      trainerPrisma.student.findMany.mockResolvedValue([]);
      await expect(trainersSvc.remove('trn-1', 'admin-1')).resolves.toEqual({ ok: true });
      expect(trainerUpdate).toHaveBeenCalledTimes(1);

      const sbxUpdate = vi.fn().mockResolvedValue({});
      const sbxPrisma: any = {
        salesforceOrg: { findFirst: vi.fn().mockResolvedValue({ id: 'sbx-1', orgId: '00D1' }), update: sbxUpdate },
        studentSession: { updateMany: vi.fn().mockResolvedValue({}) },
        batch: { findMany: vi.fn().mockResolvedValue([]) },
        student: { findMany: vi.fn().mockResolvedValue([]) },
        studentSandboxAssignment: { findMany: vi.fn().mockResolvedValue([]) },
        postmanCollection: { findMany: vi.fn().mockResolvedValue([{ id: 'pm-1', name: 'Salesforce REST API' }]) },
        $transaction: vi.fn(async (cb: any) => cb(sbxPrisma)),
      };
      const sbxSvc = new SandboxesService(sbxPrisma, enc, auditMock);
      await expect(sbxSvc.remove('sbx-1', 'admin-1')).rejects.toThrow(PARENT_DELETE_BLOCKED_MESSAGE);
      expect(sbxUpdate).not.toHaveBeenCalled();
      sbxPrisma.postmanCollection.findMany.mockResolvedValue([]);
      await expect(sbxSvc.remove('sbx-1', 'admin-1')).resolves.toEqual({ ok: true });
      expect(sbxUpdate).toHaveBeenCalledTimes(1);
    });

    it('AllExceptionsFilter preserves childRecords details and translates database FK errors (P2003) into 409 conflict', () => {
      const filter = new AllExceptionsFilter();
      const jsonFn = vi.fn();
      const statusFn = vi.fn().mockReturnValue({ json: jsonFn });
      const host: any = {
        switchToHttp: () => ({
          getResponse: () => ({ status: statusFn }),
          getRequest: () => ({ method: 'DELETE', url: '/api/colleges/col-1' }),
        }),
      };

      const err = new ParentHasChildrenException([{ id: 'bat-1', entityType: 'Batch', name: 'COEP B1' }], 'College');
      filter.catch(err, host);
      expect(statusFn).toHaveBeenCalledWith(409);
      expect(jsonFn.mock.calls[0][0]).toMatchObject({
        statusCode: 409,
        error: 'PARENT_HAS_CHILDREN',
        message: PARENT_DELETE_BLOCKED_MESSAGE,
        childRecords: [{ id: 'bat-1', entityType: 'Batch', name: 'COEP B1' }],
      });

      const fkErr = Object.assign(new Error('Foreign key constraint violated'), { code: 'P2003' });
      filter.catch(fkErr, host);
      expect(statusFn).toHaveBeenLastCalledWith(409);
      expect(jsonFn.mock.calls[1][0]).toMatchObject({
        statusCode: 409,
        error: 'PARENT_HAS_CHILDREN',
        message: PARENT_DELETE_BLOCKED_MESSAGE,
      });
    });

    it('validates that parent records exist (and are not deleted) when creating or updating child records, and locks parent row on delete', async () => {
      const coursePrisma: any = {
        college: { findFirst: vi.fn().mockResolvedValue(null) },
        course: { findFirst: vi.fn(), create: vi.fn() },
      };
      const coursesSvc = new CoursesService(coursePrisma);
      await expect(
        coursesSvc.create({ collegeId: 'deleted-col', name: 'Comp', code: 'CMP' }),
      ).rejects.toThrow(BadRequestException);
      expect(coursePrisma.course.create).not.toHaveBeenCalled();

      const batchPrisma: any = {
        batch: { findFirst: vi.fn().mockResolvedValueOnce(null).mockResolvedValue({ id: 'bat-1', collegeId: 'col-1' }), create: vi.fn() },
        college: { findFirst: vi.fn().mockResolvedValue({ id: 'col-1' }) },
        trainer: { findFirst: vi.fn().mockResolvedValue(null) },
      };
      const batchesSvc = new BatchesService(batchPrisma, auditMock);
      await expect(
        batchesSvc.create({ name: 'B1', code: 'B1', collegeId: 'col-1', trainerId: 'missing-trn', startDate: '2026-01-01' }, 'admin-1'),
      ).rejects.toThrow(BadRequestException);
      expect(batchPrisma.batch.create).not.toHaveBeenCalled();

      const sbxPrisma: any = {
        salesforceOrg: { findFirst: vi.fn().mockResolvedValue(null) },
        college: { findFirst: vi.fn().mockResolvedValue(null) },
      };
      const sbxSvc = new SandboxesService(sbxPrisma, enc, auditMock);
      await expect(
        sbxSvc.create(
          {
            name: 'SBX',
            orgId: '00DNEW0000001AAA',
            instanceUrl: 'https://test.sandbox.my.salesforce.com',
            loginUrl: 'https://test.sandbox.my.salesforce.com',
            collegeId: 'deleted-col',
            oauthClientId: 'cid',
            oauthClientSecret: 'sec',
            callbackUrl: 'http://localhost:4000/api/auth/salesforce/callback',
          },
          'admin-1',
        ),
      ).rejects.toThrow(BadRequestException);

      // Verify transactional FOR UPDATE lock executes atomically on remove
      const execRaw = vi.fn().mockResolvedValue(1);
      const lockedColPrisma: any = {
        $transaction: vi.fn(async (cb: any) =>
          cb({
            $executeRawUnsafe: execRaw,
            college: { findFirst: vi.fn().mockResolvedValue({ id: 'col-1' }), update: vi.fn().mockResolvedValue({}) },
            course: { findMany: vi.fn().mockResolvedValue([]) },
            batch: { findMany: vi.fn().mockResolvedValue([]) },
            trainer: { findMany: vi.fn().mockResolvedValue([]) },
            coordinator: { findMany: vi.fn().mockResolvedValue([]) },
            salesforceOrg: { findMany: vi.fn().mockResolvedValue([]) },
            student: { findMany: vi.fn().mockResolvedValue([]) },
          }),
        ),
      };
      const lockedColSvc = new CollegesService(lockedColPrisma, auditMock);
      await expect(lockedColSvc.remove('col-1', 'admin-1')).resolves.toEqual({ ok: true });
      expect(execRaw).toHaveBeenCalledWith('SELECT id FROM "colleges" WHERE id = $1 FOR UPDATE', 'col-1');
    });
  });

  describe('Comprehensive Form & DTO Field-Level Validation', () => {
    const auditMock = { logAction: vi.fn().mockResolvedValue({}) } as any;

    it('validates format rules (phone, HTTPS URL, Salesforce Org/User ID, codes) and builds structured fieldErrors map', () => {
      expect(isValidPhoneNumber('+91 9876543210')).toBe(true);
      expect(isValidPhoneNumber('123')).toBe(false);
      expect(isValidPhoneNumber('abc-phone')).toBe(false);

      expect(isValidUrlValue('https://example.sandbox.my.salesforce.com', true)).toBe(true);
      expect(isValidUrlValue('http://example.sandbox.my.salesforce.com', true)).toBe(false);
      expect(isValidUrlValue('http://localhost:4000/api/auth/salesforce/callback', false)).toBe(true);

      expect(SF_ORG_ID_REGEX.test('00DO100000SlVORAAA')).toBe(true);
      expect(SF_ORG_ID_REGEX.test('0051U000002XNmxQAG')).toBe(false);
      expect(SF_USER_ID_REGEX.test('0051U000002XNmxQAG')).toBe(true);
      expect(CODE_REGEX.test('COEP001')).toBe(true);
      expect(CODE_REGEX.test('invalid code!')).toBe(false);

      const badReq = flattenValidationErrors([
        { property: 'email', constraints: { isEmail: 'Please enter a valid email address.' } },
        { property: 'code', constraints: { isValidCode: 'College Code must be alphanumeric.' } },
      ] as any);
      expect(badReq.getResponse()).toMatchObject({
        statusCode: 400,
        error: 'VALIDATION_ERROR',
        fieldErrors: {
          email: 'Please enter a valid email address.',
          code: 'College Code must be alphanumeric.',
        },
      });
    });

    it('returns field-specific duplicate errors on College/Student create & update and allows unchanged values', async () => {
      const colPrisma: any = {
        college: {
          findFirst: vi.fn().mockResolvedValue({ id: 'col-existing', code: 'COEP001', email: 'other@coep.edu' }),
          update: vi.fn().mockResolvedValue({ id: 'col-1', status: 'ACTIVE' }),
        },
      };
      const colSvc = new CollegesService(colPrisma, auditMock);
      let colDupErr: any;
      try {
        await colSvc.create(
          {
            name: 'COEP',
            code: 'coep001',
            email: 'new@coep.edu',
            contactNumber: '+91 9876543210',
            address: 'Pune',
            coordinatorName: 'Rahul Sharma',
          },
          'admin-1',
        );
      } catch (e) {
        colDupErr = e;
      }
      expect(colDupErr.getResponse()).toMatchObject({
        statusCode: 409,
        error: 'DUPLICATE_RECORD',
        field: 'code',
        fieldErrors: { code: 'This College Code already exists.' },
      });

      // Unchanged values on update (no other row matches `id: { not: 'col-1' }`) succeed
      colPrisma.college.findFirst
        .mockResolvedValueOnce({ id: 'col-1', code: 'COEP001', email: 'info@coep.edu' })
        .mockResolvedValueOnce(null);
      await expect(colSvc.update('col-1', { code: 'COEP001', email: 'info@coep.edu' }, 'admin-1')).resolves.toBeTruthy();

      const stuPrisma: any = {
        student: {
          findFirst: vi.fn().mockResolvedValue({ id: 'stu-1', studentId: 'STU1001', email: 'a@b.com', salesforceUsername: 'x@y.com' }),
        },
        user: { findUnique: vi.fn().mockResolvedValue(null) },
      };
      const stuSvc = new StudentsService(stuPrisma, auditMock, { create: vi.fn().mockResolvedValue({}) } as any);
      let stuDupErr: any;
      try {
        await stuSvc.create(
          {
            studentId: 'stu1001',
            fullName: 'Rahul Sharma',
            email: 'rahul@example.com',
            mobileNumber: '+91 9876543210',
            collegeId: 'col-1',
            batchId: 'bat-1',
            salesforceUsername: 'rahul@sbx.com',
          },
          'admin-1',
        );
      } catch (e) {
        stuDupErr = e;
      }
      expect(stuDupErr.getResponse()).toMatchObject({
        statusCode: 409,
        error: 'DUPLICATE_RECORD',
        field: 'studentId',
        fieldErrors: { studentId: 'This Student ID already exists.' },
      });

      // P2002 race condition mapped cleanly to fieldErrors in AllExceptionsFilter
      const filter = new AllExceptionsFilter();
      const jsonFn = vi.fn();
      const statusFn = vi.fn().mockReturnValue({ json: jsonFn });
      filter.catch(Object.assign(new Error('Unique constraint'), { code: 'P2002', meta: { target: ['email'] } }), {
        switchToHttp: () => ({
          getResponse: () => ({ status: statusFn }),
          getRequest: () => ({ method: 'POST', url: '/api/students' }),
        }),
      } as any);
      expect(statusFn).toHaveBeenCalledWith(409);
      expect(jsonFn.mock.calls[0][0]).toMatchObject({
        error: 'DUPLICATE_RECORD',
        field: 'email',
        fieldErrors: { email: 'A record with the same unique identifier already exists.' },
      });
    });
  });

  describe('Trainer & Coordinator Password Hashing, Auth Login, Reset & RBAC Scoping', () => {
    const configMock = { get: () => undefined } as any;
    const enc = new EncryptionService({ get: () => undefined } as any);
    const sfOAuthMock = {} as any;

    it('enforces password complexity rules on Trainer and Coordinator accounts', () => {
      expect(isComplexPasswordValue('short1!')).toBe(false);
      expect(isComplexPasswordValue('alllowercase1!')).toBe(false);
      expect(isComplexPasswordValue('NoNumberPass!')).toBe(false);
      expect(isComplexPasswordValue('NoSpecial123')).toBe(false);
      expect(isComplexPasswordValue(' Trainer@123 ')).toBe(false);
      expect(isComplexPasswordValue('Trainer@123')).toBe(true);
      expect(isComplexPasswordValue('Coord#2026Pass')).toBe(true);
    });

    it('creates Trainer with bcrypt hashed password, omits passwordHash in response, and never logs raw password', async () => {
      const logAction = vi.fn().mockResolvedValue({});
      const createdUsers: any[] = [];
      const createdTrainers: any[] = [];
      const trainerPrisma: any = {
        trainer: {
          findFirst: vi
            .fn()
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
              id: 'trn-1',
              trainerId: 'TRN001',
              userId: 'usr-1',
              fullName: 'Arjun Mehta',
              email: 'arjun@example.com',
              mobileNumber: '+91 9876543210',
              salesforceProductionUsername: 'arjun@cloudcentric.prod',
              status: 'ACTIVE',
              college: { id: 'col-1', name: 'COEP', code: 'COEP' },
              user: { id: 'usr-1', isActive: true, lastLoginAt: null },
              batches: [],
              students: [],
            }),
        },
        role: { findUnique: vi.fn().mockResolvedValue({ id: 'role-trn', code: 'TRAINER' }) },
        user: { findUnique: vi.fn().mockResolvedValue(null) },
        college: { findFirst: vi.fn().mockResolvedValue({ id: 'col-1' }) },
        $transaction: vi.fn(async (cb: any) =>
          cb({
            user: {
              create: vi.fn(async ({ data }: any) => {
                createdUsers.push(data);
                return { id: 'usr-1', ...data };
              }),
            },
            trainer: {
              create: vi.fn(async ({ data }: any) => {
                createdTrainers.push(data);
                return { id: 'trn-1', ...data };
              }),
            },
          }),
        ),
      };

      const svc = new TrainersService(trainerPrisma, { logAction } as any);
      const res: any = await svc.create(
        {
          trainerId: 'TRN001',
          fullName: 'Arjun Mehta',
          email: 'arjun@example.com',
          mobileNumber: '+91 9876543210',
          salesforceProductionUsername: 'arjun@cloudcentric.prod',
          password: 'Trainer@1234',
          confirmPassword: 'Trainer@1234',
          collegeId: 'col-1',
        },
        'admin-1',
      );

      expect(createdUsers[0].passwordHash).toBeTruthy();
      expect(createdUsers[0].passwordHash).not.toBe('Trainer@1234');
      expect(await bcrypt.compare('Trainer@1234', createdUsers[0].passwordHash)).toBe(true);
      expect(res.user?.passwordHash).toBeUndefined();
      expect(JSON.stringify(logAction.mock.calls)).not.toContain('Trainer@1234');
    });

    it('creates Coordinator with bcrypt hashed password and revokes sessions on resetPassword', async () => {
      const logAction = vi.fn().mockResolvedValue({});
      const createdUsers: any[] = [];
      const updatedPasswords: any[] = [];
      const revokedSessions: any[] = [];
      const coordPrisma: any = {
        coordinator: {
          findFirst: vi
            .fn()
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
              id: 'crd-1',
              coordinatorCode: 'CRD001',
              userId: 'usr-crd-1',
              fullName: 'Sneha Kulkarni',
              email: 'sneha@coep.edu',
              mobileNumber: '+91 9823012345',
              salesforceProductionUsername: 'sneha@cloudcentric.prod',
              collegeId: 'col-1',
              status: 'ACTIVE',
              user: { id: 'usr-crd-1', isActive: true, lastLoginAt: null },
              college: { id: 'col-1', name: 'COEP', code: 'COEP', batches: [], students: [] },
            })
            .mockResolvedValueOnce({
              id: 'crd-1',
              coordinatorCode: 'CRD001',
              userId: 'usr-crd-1',
              collegeId: 'col-1',
            }),
          update: vi.fn().mockResolvedValue({}),
        },
        college: { findFirst: vi.fn().mockResolvedValue({ id: 'col-1' }) },
        role: { findUnique: vi.fn().mockResolvedValue({ id: 'role-crd', code: 'COLLEGE_COORDINATOR' }) },
        user: {
          findUnique: vi.fn().mockResolvedValue(null),
          update: vi.fn(({ data }: any) => {
            updatedPasswords.push(data);
            return Promise.resolve({});
          }),
        },
        studentSession: {
          updateMany: vi.fn((args: any) => {
            revokedSessions.push(args);
            return Promise.resolve({ count: 1 });
          }),
        },
        $transaction: vi.fn(async (arg: any) => {
          if (Array.isArray(arg)) return Promise.all(arg);
          return arg({
            user: {
              create: vi.fn(async ({ data }: any) => {
                createdUsers.push(data);
                return { id: 'usr-crd-1', ...data };
              }),
            },
            coordinator: {
              create: vi.fn(async ({ data }: any) => ({ id: 'crd-1', ...data })),
            },
          });
        }),
      };

      const svc = new CoordinatorsService(coordPrisma, { logAction } as any);
      const created: any = await svc.create(
        {
          coordinatorCode: 'CRD001',
          fullName: 'Sneha Kulkarni',
          email: 'sneha@coep.edu',
          mobileNumber: '+91 9823012345',
          salesforceProductionUsername: 'sneha@cloudcentric.prod',
          password: 'Coord@1234',
          confirmPassword: 'Coord@1234',
          collegeId: 'col-1',
        },
        'admin-1',
      );
      expect(await bcrypt.compare('Coord@1234', createdUsers[0].passwordHash)).toBe(true);
      expect(created.user?.passwordHash).toBeUndefined();

      await svc.resetPassword('crd-1', 'CoordNew@5678', 'CoordNew@5678', 'admin-1');
      expect(await bcrypt.compare('CoordNew@5678', updatedPasswords[0].passwordHash)).toBe(true);
      expect(revokedSessions[0].where.userId).toBe('usr-crd-1');
      expect(JSON.stringify(logAction.mock.calls)).not.toContain('CoordNew@5678');
    });

    it('authenticates Trainer and Coordinator with Salesforce Production Username + Portal Password and enforces active status', async () => {
      const trHash = await bcrypt.hash('Trainer@1234', 10);
      const crdHash = await bcrypt.hash('Coord@1234', 10);
      const logLogin = vi.fn().mockResolvedValue({});
      const logAction = vi.fn().mockResolvedValue({});
      const sessions: any[] = [];

      const prismaMock: any = {
        systemSetting: { findUnique: vi.fn().mockResolvedValue(null) },
        trainer: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'trn-1',
            userId: 'usr-trn-1',
            email: 'arjun@ccc.com',
            fullName: 'Arjun Mehta',
            collegeId: 'col-1',
            status: 'ACTIVE',
            salesforceProductionUsername: 'arjun@cloudcentric.prod',
            college: { id: 'col-1', status: 'ACTIVE' },
            batches: [{ id: 'bat-1', college: { status: 'ACTIVE' } }],
            user: {
              id: 'usr-trn-1',
              isActive: true,
              deletedAt: null,
              passwordHash: trHash,
              role: { code: 'TRAINER' },
            },
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        coordinator: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'crd-1',
            userId: 'usr-crd-1',
            email: 'sneha@coep.edu',
            fullName: 'Sneha Kulkarni',
            collegeId: 'col-1',
            status: 'ACTIVE',
            salesforceProductionUsername: 'sneha@cloudcentric.prod',
            college: { id: 'col-1', status: 'ACTIVE' },
            user: {
              id: 'usr-crd-1',
              isActive: true,
              deletedAt: null,
              passwordHash: crdHash,
              role: { code: 'COLLEGE_COORDINATOR' },
            },
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        user: { update: vi.fn().mockResolvedValue({}) },
        studentSession: {
          create: vi.fn(async ({ data }: any) => {
            sessions.push(data);
            return data;
          }),
        },
        $transaction: vi.fn(async (cb: any) =>
          cb({
            user: prismaMock.user,
            trainer: prismaMock.trainer,
            coordinator: prismaMock.coordinator,
          }),
        ),
      };

      const authSvc = new AuthService(prismaMock, configMock, enc, { logLogin, logAction } as any, sfOAuthMock);

      const trRes = await authSvc.loginTrainerWithPassword('ARJUN@cloudcentric.prod', 'Trainer@1234');
      expect(trRes.user.roleCode).toBe('TRAINER');
      expect(sessions[0].roleCode).toBe('TRAINER');

      await expect(authSvc.loginTrainerWithPassword('arjun@cloudcentric.prod', 'WrongPass@1')).rejects.toThrow(
        UnauthorizedException,
      );

      const crdRes = await authSvc.loginCoordinatorWithPassword('sneha@cloudcentric.prod', 'Coord@1234');
      expect(crdRes.user.roleCode).toBe('COLLEGE_COORDINATOR');
      expect(sessions[1].roleCode).toBe('COLLEGE_COORDINATOR');

      // Inactive trainer is rejected
      prismaMock.trainer.findFirst.mockResolvedValueOnce({
        id: 'trn-2',
        userId: 'usr-trn-2',
        email: 'inactive@ccc.com',
        fullName: 'Inactive Trainer',
        collegeId: 'col-1',
        status: 'INACTIVE',
        salesforceProductionUsername: 'inactive@cloudcentric.prod',
        college: { id: 'col-1', status: 'ACTIVE' },
        batches: [],
        user: {
          id: 'usr-trn-2',
          isActive: false,
          deletedAt: null,
          passwordHash: trHash,
          role: { code: 'TRAINER' },
        },
      });
      await expect(authSvc.loginTrainerWithPassword('inactive@cloudcentric.prod', 'Trainer@1234')).rejects.toThrow(
        ForbiddenException,
      );
      expect(JSON.stringify(logLogin.mock.calls)).not.toContain('Trainer@1234');
      expect(JSON.stringify(logLogin.mock.calls)).not.toContain('Coord@1234');
    });

    it('enforces backend scoping for Trainer and Coordinator on Students and Courses endpoints', async () => {
      const studentsSvcMock: any = {
        list: vi.fn().mockResolvedValue({ items: [] }),
        findOne: vi.fn().mockResolvedValue({
          id: 'stu-other',
          collegeId: 'col-other',
          trainerId: 'trn-other',
          batch: { trainerId: 'trn-other' },
        }),
      };
      const stuCtrl = new StudentsController(studentsSvcMock);
      await expect(
        stuCtrl.findOne({ roleCode: 'TRAINER', trainerId: 'trn-1' } as any, 'stu-other'),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        stuCtrl.findOne({ roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-1' } as any, 'stu-other'),
      ).rejects.toThrow(ForbiddenException);

      const coursesSvcMock: any = {
        list: vi.fn().mockResolvedValue([]),
        listForTrainer: vi.fn().mockResolvedValue([]),
      };
      const coursesCtrl = new CoursesController(coursesSvcMock);
      await coursesCtrl.list({ roleCode: 'TRAINER', trainerId: 'trn-1', collegeId: 'col-1' } as any, 'col-other');
      expect(coursesSvcMock.listForTrainer).toHaveBeenCalledWith('trn-1', 'col-1');

      await coursesCtrl.list({ roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-1' } as any, 'col-other');
      expect(coursesSvcMock.list).toHaveBeenCalledWith('col-1');
    });

    it('allows LAN IPv4 dev origins in non-production CORS and rejects untrusted origins', () => {
      const allowed = ['http://localhost:5173'];
      expect(isAllowedOrigin('http://192.168.1.18:5173', allowed, false)).toBe(true);
      expect(isAllowedOrigin('http://10.0.0.25:5173', allowed, false)).toBe(true);
      expect(isAllowedOrigin('http://172.16.0.5:5173', allowed, false)).toBe(true);
      expect(isAllowedOrigin('https://evil.example.com', allowed, false)).toBe(false);
      expect(isAllowedOrigin('http://192.168.1.18:5173', allowed, true)).toBe(false);
    });

    it('issues single-use encrypted OAuth handoff tokens for cross-host LAN redirects and rejects replay or origin mismatch', async () => {
      const prismaHandoff: any = {
        studentSession: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'sess-1',
            revokedAt: null,
            expiresAt: new Date(Date.now() + 3600_000),
          }),
        },
      };
      const authHandoffSvc = new AuthService(
        prismaHandoff,
        { get: () => undefined } as any,
        new EncryptionService({ get: () => undefined } as any),
        { logLogin: vi.fn(), logAction: vi.fn() } as any,
        {} as any,
      );

      const handoff = authHandoffSvc.createOAuthHandoffToken({
        sessionId: 'sess-1',
        rawToken: 'raw_session_tok_123',
        csrfToken: 'csrf_tok_123',
        expiresAt: new Date(Date.now() + 3600_000),
        targetOrigin: 'http://192.168.1.18:5173',
      });

      // Mismatched origin is rejected before consuming nonce
      await expect(
        authHandoffSvc.consumeOAuthHandoffToken(handoff, 'http://evil.example.com'),
      ).rejects.toThrow(ForbiddenException);

      // Matching LAN origin succeeds once
      const consumed = await authHandoffSvc.consumeOAuthHandoffToken(handoff, 'http://192.168.1.18:5173');
      expect(consumed.rawToken).toBe('raw_session_tok_123');
      expect(consumed.csrfToken).toBe('csrf_tok_123');

      // Replay attempt is rejected
      await expect(
        authHandoffSvc.consumeOAuthHandoffToken(handoff, 'http://192.168.1.18:5173'),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('updates and returns trailblazerUsername in user profile with validation and audit logging', async () => {
      const logAction = vi.fn().mockResolvedValue({});
      const prismaMock: any = {
        user: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'usr-stu-1',
            isActive: true,
            deletedAt: null,
            role: { code: 'STUDENT' },
          }),
          update: vi.fn().mockResolvedValue({ id: 'usr-stu-1', trailblazerUsername: 'aaravsharma708' }),
          findUnique: vi.fn().mockResolvedValue({
            id: 'usr-stu-1',
            email: 'aarav@srmist.edu.in',
            fullName: 'Aarav Sharma',
            passwordHash: 'hashed',
            salesforceUserId: null,
            salesforceUsername: 'aarav.sharma@cc-practice.org',
            trailblazerUsername: 'aaravsharma708',
            lastLoginAt: null,
            role: { code: 'STUDENT', name: 'Student', permissions: [] },
            studentProfile: null,
            trainerProfile: null,
            coordinatorProfile: null,
          }),
        },
      };

      const authSvc = new AuthService(
        prismaMock,
        { get: () => undefined } as any,
        new EncryptionService({ get: () => undefined } as any),
        { logLogin: vi.fn(), logAction } as any,
        {} as any,
      );

      await expect(
        authSvc.updateOwnTrailblazerUsername('usr-stu-1', 'https://trailblazer.me/id/aarav'),
      ).rejects.toThrow();

      const res = await authSvc.updateOwnTrailblazerUsername('usr-stu-1', '  aaravsharma708  ');
      expect(res).toEqual({ ok: true, trailblazerUsername: 'aaravsharma708' });
      expect(prismaMock.user.update).toHaveBeenCalledWith({
        where: { id: 'usr-stu-1' },
        data: { trailblazerUsername: 'aaravsharma708' },
      });
      expect(logAction).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'usr-stu-1',
          action: 'TRAILHEAD_USERNAME_UPDATED',
          metadata: { role: 'STUDENT', trailblazerUsername: 'aaravsharma708' },
        }),
      );

      const profile = await authSvc.getSessionProfile('usr-stu-1');
      expect(profile?.trailblazerUsername).toBe('aaravsharma708');
    });
  });
});
