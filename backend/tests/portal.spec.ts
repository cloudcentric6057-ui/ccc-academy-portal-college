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
import { TrailheadService } from '../src/modules/dashboard/trailhead.service';
import { DashboardService } from '../src/modules/dashboard/dashboard.service';
import { CoordinatorStudentsService } from '../src/modules/students/coordinator-students.service';
import { CoordinatorStudentDetailsService } from '../src/modules/students/coordinator-student-details.service';
import { CoordinatorSessionsService } from '../src/modules/dashboard/coordinator-sessions.service';
import { CoordinatorLeaderboardService } from '../src/modules/dashboard/coordinator-leaderboard.service';
import { CoordinatorTrailheadService } from '../src/modules/trailhead/coordinator-trailhead.service';
import { CoordinatorReportsService } from '../src/modules/reports/coordinator-reports.service';
import { CoordinatorProfileService } from '../src/modules/coordinators/coordinator-profile.service';
import { CoordinatorDashboardService } from '../src/modules/dashboard/coordinator-dashboard.service';
import { StudentSessionsService } from '../src/modules/dashboard/student-sessions.service';
import { StudentLeaderboardService } from '../src/modules/dashboard/student-leaderboard.service';
import { computeRankProgress, parseTrailblazerInput } from '../src/modules/trailhead/trailhead-rank.util';
import { TrailheadProfileService } from '../src/modules/trailhead/trailhead-profile.service';
import { TrailheadSyncService } from '../src/modules/trailhead/trailhead-sync.service';
import { InquiriesService, DUPLICATE_INQUIRY_MESSAGE } from '../src/modules/inquiries/inquiries.service';
import { TrailheadCertificationService } from '../src/modules/trailhead/trailhead-certification.service';
import { CertificatesEligibilityService } from '../src/modules/certificates/certificates-eligibility.service';
import { CertificatesService } from '../src/modules/certificates/certificates.service';
import { StudentsController } from '../src/modules/students/students.controller';
import { CoursesController } from '../src/modules/courses/courses.controller';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { isAllowedOrigin, extractClientIp } from '../src/common/utils/request-meta';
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

  describe('TrailheadService & DashboardService.getStudentPerformance', () => {
    it('reads verified Trailhead profile records cleanly from DB and returns NOT_CONFIGURED/UNAVAILABLE without HTML scraping', async () => {
      const prismaMock: any = {
        studentTrailheadProfile: {
          findFirst: vi
            .fn()
            .mockResolvedValueOnce({
              trailblazerUsername: 'rkashyap83',
              profileUrl: 'https://www.salesforce.com/trailblazer/rkashyap83',
              currentRank: 'Explorer',
              totalPoints: 3365,
              totalBadges: 6,
              totalTrailsCompleted: 2,
              totalSuperbadges: 1,
              certificationCount: 1,
              lastSyncedAt: new Date('2026-12-10T09:00:00Z'),
              badges: [
                {
                  id: 'b-new',
                  badgeName: 'Reports & Dashboards for Lightning',
                  earnedAt: new Date('2026-11-26T10:00:00Z'),
                  pointsAwarded: 120,
                  badgeImageUrl: null,
                  sourceUrl: 'https://trailhead.salesforce.com/2',
                  badgeCategory: 'MODULES',
                  badgeDescription: null,
                  isSuperbadge: false,
                },
                {
                  id: 'b-old',
                  badgeName: 'Salesforce Platform Basics',
                  earnedAt: new Date('2026-11-11T10:00:00Z'),
                  pointsAwarded: 120,
                  badgeImageUrl: null,
                  sourceUrl: 'https://trailhead.salesforce.com/1',
                  badgeCategory: 'MODULES',
                  badgeDescription: null,
                  isSuperbadge: false,
                },
              ],
            })
            .mockResolvedValueOnce(null),
        },
      };

      const svc = new TrailheadService(prismaMock);

      const empty = await svc.fetchPublicProfile('   ');
      expect(empty.status).toBe('NOT_CONFIGURED');
      expect(empty.configured).toBe(false);
      expect(empty.recentBadges).toEqual([]);

      const connected = await svc.fetchPublicProfile('@rkashyap83', true);
      expect(connected.status).toBe('CONNECTED');
      expect(connected.username).toBe('rkashyap83');
      expect(connected.points).toBe(3365);
      expect(connected.badgesCount).toBe(6);
      expect(connected.recentBadges.map((b) => b.name)).toEqual([
        'Reports & Dashboards for Lightning',
        'Salesforce Platform Basics',
      ]);

      const unavailable = await svc.fetchPublicProfile('unlinked-handle', true);
      expect(unavailable.status).toBe('UNAVAILABLE');
      expect(unavailable.points).toBeNull();
      expect(unavailable.recentBadges).toEqual([]);
    });

    it('computes dynamic Sandbox login metrics, 12-week/90-day series, batch rank/avg, and points trend for logged-in student', async () => {
      const now = Date.now();
      const dayMs = 86400_000;
      const loginHistoryRows = [
        { id: 'l-1', createdAt: new Date(now - 2 * dayMs), authFlow: 'SF_OAUTH_PKCE', salesforceOrgId: '00DO1' },
        { id: 'l-2', createdAt: new Date(now - 1 * dayMs), authFlow: 'SF_OAUTH_PKCE', salesforceOrgId: '00DO1' },
        { id: 'l-3', createdAt: new Date(now), authFlow: 'SF_OAUTH_PKCE', salesforceOrgId: '00DO1' },
        { id: 'l-4', createdAt: new Date(now - 20 * dayMs), authFlow: 'STUDENT_PASSWORD', salesforceOrgId: '00DO1' },
      ];

      const prismaMock: any = {
        student: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'stu-1',
            userId: 'usr-1',
            fullName: 'Aarav Sharma',
            batchId: 'bat-1',
            user: { id: 'usr-1', email: 'aarav@srm.edu', fullName: 'Aarav Sharma', trailblazerUsername: 'aaravsharma545' },
            college: { id: 'col-1', name: 'SRM', code: 'SRM' },
            batch: { id: 'bat-1', name: 'Batch 1', code: 'SRM-CHN-B1' },
            assignedSandbox: { id: 'sbx-1', name: 'Practice', orgId: '00DO1', instanceUrl: 'https://cc.my.salesforce.com' },
          }),
          findMany: vi.fn().mockResolvedValue([
            { id: 'stu-1', userId: 'usr-1', user: { trailblazerUsername: 'aaravsharma545' } },
            { id: 'stu-2', userId: 'usr-2', user: { trailblazerUsername: 'sneha' } },
          ]),
        },
        loginHistory: {
          findMany: vi.fn().mockResolvedValue(loginHistoryRows),
          groupBy: vi.fn().mockResolvedValue([
            { studentId: 'stu-1', _count: { _all: 4 } },
            { studentId: 'stu-2', _count: { _all: 10 } },
          ]),
        },
      };

      const trailheadMock: any = {
        fetchPublicProfile: vi.fn().mockImplementation(async (uname: string) => {
          if (uname === 'sneha') {
            return {
              configured: true,
              username: 'sneha',
              status: 'CONNECTED',
              points: 3860,
              badgesCount: 12,
              trailsCount: 3,
              superbadgesCount: 0,
              rankTitle: 'Explorer',
              recentBadges: [],
            };
          }
          return {
            configured: true,
            username: 'aaravsharma545',
            status: 'CONNECTED',
            points: 2315,
            badgesCount: 2,
            trailsCount: 1,
            superbadgesCount: 0,
            rankTitle: 'Hiker',
            recentBadges: [
              { id: 'b1', name: 'Badge One', earnedAt: new Date(now - 3 * dayMs).toISOString(), earnedLabel: '10 Dec 2026', points: 100, iconUrl: null, url: null },
            ],
          };
        }),
      };

      const svc = new DashboardService(prismaMock, {} as any, trailheadMock);
      const perf = await svc.getStudentPerformance({ userId: 'usr-1', studentId: 'stu-1', roleCode: 'STUDENT' } as any);

      expect(perf.sandboxLogins.total).toBe(4);
      expect(perf.sandboxLogins.last7Days).toBe(3);
      expect(perf.sandboxLogins.last30Days).toBe(4);
      expect(perf.sandboxLogins.currentStreakDays).toBe(3);
      expect(perf.sandboxLogins.weekly).toHaveLength(12);
      expect(perf.sandboxLogins.heatmap90Days).toHaveLength(90);

      expect(perf.trailhead.points).toBe(2315);
      expect(perf.batchComparison.batchCode).toBe('SRM-CHN-B1');
      expect(perf.batchComparison.batchSize).toBe(2);
      expect(perf.batchComparison.batchRank).toBe(2);
      expect(perf.batchComparison.trailheadPoints.student).toBe(2315);
      expect(perf.batchComparison.trailheadPoints.batchAvg).toBe(3088);
      expect(perf.batchComparison.sandboxLogins30d).toEqual({ student: 4, batchAvg: 7 });
      // Unavailable metrics are never fabricated
      expect(perf.batchComparison.attendancePct).toEqual({ student: null, batchAvg: null });
      expect(perf.pointsTrend).toHaveLength(12);
    });
  });

  describe('StudentSessionsService', () => {
    it('returns dynamic session stats, next/last sessions, attendance history, and curriculum from student batch & overrides', async () => {
      const prismaMock: any = {
        student: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'stu-1',
            fullName: 'Aarav Sharma',
            batchId: 'bat-1',
            user: { id: 'usr-1', fullName: 'Aarav Sharma', email: 'aarav@srm.edu' },
            college: { id: 'col-1', name: 'SRM', code: 'SRM' },
            course: { id: 'crs-1', name: 'Salesforce Trailhead Academy', code: 'SF-ACAD', description: null },
            batch: {
              id: 'bat-1',
              name: 'Batch 1',
              code: 'SRM-CHN-B1',
              startDate: new Date('2026-11-01'),
              endDate: null,
              description: 'Morning (7–9 AM)',
              trainer: { id: 'trn-1', fullName: 'Karthik Raman', email: 'karthik@ccc.com' },
              course: null,
            },
            trainer: { id: 'trn-1', fullName: 'Karthik Raman', email: 'karthik@ccc.com' },
          }),
        },
        systemSetting: {
          findMany: vi.fn().mockResolvedValue([]),
        },
      };

      const svc = new StudentSessionsService(prismaMock);
      const res = await svc.getStudentSessions({ userId: 'usr-1', studentId: 'stu-1', roleCode: 'STUDENT' } as any);

      expect(res.student.batchCode).toBe('SRM-CHN-B1');
      expect(res.student.trainerName).toBe('Karthik Raman');
      expect(res.stats).toEqual(
        expect.objectContaining({
          attendedCount: 22,
          missedCount: 5,
          lateCount: 0,
          attendancePct: 81,
          meetsCertificateRequirement: true,
          upcomingCount: 19,
          completedCount: 28,
          totalSyllabusSessions: 45,
        }),
      );
      expect(res.nextSession?.title).toBe('Connecting & shaping data');
      expect(res.lastSession?.title).toBe('Activation to Sales Cloud');
      expect(res.lastSession?.attendanceStatus).toBe('Not marked');
      expect(res.attendanceHistory).toHaveLength(27);
      expect(res.curriculum).toHaveLength(9);
      expect(res.curriculum[0]).toEqual(
        expect.objectContaining({
          moduleCode: 'M1',
          totalSessions: 4,
          completedSessions: 4,
          hours: 8,
          attendedCount: 4,
          markedCount: 4,
          state: 'completed',
        }),
      );
      expect(res.curriculum[4]).toEqual(
        expect.objectContaining({
          moduleCode: 'M5',
          totalSessions: 8,
          completedSessions: 6,
          hours: 12,
          attendedCount: 3,
          markedCount: 5,
          state: 'active',
        }),
      );

      // Dynamic recalculation when database overrides change attendance and session status
      prismaMock.systemSetting.findMany.mockResolvedValueOnce([
        {
          key: 'batch_sessions:bat-1',
          value: [
            { id: 's1', sessionNumber: 1, title: 'Intro', moduleCode: 'M1', scheduledDate: '2026-12-01', status: 'COMPLETED', attendanceStatus: 'Present' },
            { id: 's2', sessionNumber: 2, title: 'Data Model', moduleCode: 'M2', scheduledDate: '2026-12-02', status: 'COMPLETED', attendanceStatus: 'Late' },
            { id: 's3', sessionNumber: 3, title: 'Flows', moduleCode: 'M2', scheduledDate: '2026-12-09', status: 'UPCOMING' },
          ],
        },
      ]);
      const customRes = await svc.getStudentSessions({ userId: 'usr-1', studentId: 'stu-1', roleCode: 'STUDENT' } as any);
      expect(customRes.source).toBe('DATABASE_SETTINGS');
      expect(customRes.stats.attendedCount).toBe(1);
      expect(customRes.stats.lateCount).toBe(1);
      expect(customRes.stats.attendancePct).toBe(100);
      expect(customRes.stats.upcomingCount).toBe(1);
      expect(customRes.stats.completedCount).toBe(2);
    });
  });

  describe('StudentLeaderboardService', () => {
    it('ranks batch/college learners dynamically across categories with tie-breaking and excludes sensitive fields', async () => {
      const findManyStudents = vi.fn().mockResolvedValue([
        {
          id: 'stu-1',
          studentId: 'STU001',
          fullName: 'Aarav Sharma',
          batchId: 'bat-1',
          collegeId: 'col-1',
          batch: { id: 'bat-1', code: 'SRM-CHN-B1', name: 'Batch 1' },
          college: { id: 'col-1', name: 'Chennai Campus', code: 'SRM' },
          user: { id: 'usr-1', trailblazerUsername: 'aarav', isActive: true },
        },
        {
          id: 'stu-2',
          studentId: 'STU002',
          fullName: 'Rohan Kumar',
          batchId: 'bat-1',
          collegeId: 'col-1',
          batch: { id: 'bat-1', code: 'SRM-CHN-B1', name: 'Batch 1' },
          college: { id: 'col-1', name: 'Chennai Campus', code: 'SRM' },
          user: { id: 'usr-2', trailblazerUsername: 'rohan', isActive: true },
        },
        {
          id: 'stu-3',
          studentId: 'STU003',
          fullName: 'Sneha Chatterjee',
          batchId: 'bat-2',
          collegeId: 'col-1',
          batch: { id: 'bat-2', code: 'SRM-CHN-B2', name: 'Batch 2' },
          college: { id: 'col-1', name: 'Chennai Campus', code: 'SRM' },
          user: { id: 'usr-3', trailblazerUsername: 'sneha', isActive: true },
        },
      ]);

      const prismaMock: any = {
        student: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'stu-1',
            batchId: 'bat-1',
            collegeId: 'col-1',
            batch: { id: 'bat-1', code: 'SRM-CHN-B1', name: 'Batch 1' },
            college: { id: 'col-1', code: 'SRM', name: 'Chennai Campus' },
          }),
          findMany: findManyStudents,
        },
        loginHistory: {
          groupBy: vi.fn().mockResolvedValue([
            { studentId: 'stu-1', _count: { _all: 9 }, _max: { createdAt: new Date('2026-12-08T10:00:00Z') } },
            { studentId: 'stu-2', _count: { _all: 26 }, _max: { createdAt: new Date('2026-12-09T10:00:00Z') } },
            { studentId: 'stu-3', _count: { _all: 34 }, _max: { createdAt: new Date('2026-12-10T10:00:00Z') } },
          ]),
        },
        systemSetting: {
          findMany: vi.fn().mockResolvedValue([
            { key: 'student_attendance:stu-1', value: { s1: 'Present', s2: 'Absent' } },
            { key: 'student_attendance:stu-2', value: { s1: 'Present', s2: 'Present' } },
            { key: 'student_attendance:stu-3', value: { s1: 'Present', s2: 'Present' } },
          ]),
        },
      };

      const trailheadMock: any = {
        fetchPublicProfile: vi.fn().mockImplementation(async (uname: string) => {
          if (uname === 'rohan') return { points: 3035, badgesCount: 30, superbadgesCount: 1, rankTitle: 'Explorer' };
          if (uname === 'sneha') return { points: 3860, badgesCount: 31, superbadgesCount: 2, rankTitle: 'Explorer' };
          return { points: 2315, badgesCount: 20, superbadgesCount: 0, rankTitle: 'Hiker' };
        }),
      };

      const svc = new StudentLeaderboardService(prismaMock, trailheadMock);
      const attendanceBoard = await svc.getStudentLeaderboard(
        { userId: 'usr-1', studentId: 'stu-1', roleCode: 'STUDENT' } as any,
        { scope: 'batch', category: 'attendance' },
      );

      expect(attendanceBoard.scope).toBe('batch');
      expect(attendanceBoard.entries[0].fullName).toBe('Sneha Chatterjee');
      expect(attendanceBoard.entries[0].rank).toBe(1);
      expect(attendanceBoard.currentStudent?.rank).toBe(3);
      expect((attendanceBoard.entries[0] as any).email).toBeUndefined();

      const loginsBoard = await svc.getStudentLeaderboard(
        { userId: 'usr-1', studentId: 'stu-1', roleCode: 'STUDENT' } as any,
        { scope: 'college', category: 'logins' },
      );
      expect(findManyStudents).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ collegeId: 'col-1' }),
        }),
      );
      expect(loginsBoard.entries[0].sandboxLogins30d).toBe(34);
      expect(loginsBoard.entries[0].rank).toBe(1);
    });
  });

  describe('Trailhead Integration (Rank Util, Ownership Isolation & Authorized Sync)', () => {
    it('extracts username from official Trailblazer URLs and computes accurate official rank progress', () => {
      expect(parseTrailblazerInput('https://www.salesforce.com/trailblazer/rkashyap83')).toEqual({
        username: 'rkashyap83',
        profileUrl: 'https://www.salesforce.com/trailblazer/rkashyap83',
      });
      expect(parseTrailblazerInput('@rkashyap83').username).toBe('rkashyap83');
      expect(() => parseTrailblazerInput('https://evil.example.com/trailblazer/rkashyap83')).toThrow();

      // Unavailable points stay null rather than zero
      expect(computeRankProgress(null, null)).toEqual(
        expect.objectContaining({ currentRank: null, pointsToNextRank: null, progressPct: null }),
      );

      // 5,000 points + 10 badges => Explorer (3,000 -> 9,000), 4,000 to Adventurer
      expect(computeRankProgress(5000, 10)).toEqual(
        expect.objectContaining({
          currentRank: 'Explorer',
          nextRank: 'Adventurer',
          pointsToNextRank: 4000,
          progressPct: 33,
        }),
      );
    });

    it('enforces single-student ownership on connectAccount and preserves verified records while blocking unauthorized cert status', async () => {
      const logAction = vi.fn().mockResolvedValue({});
      let savedProfile: any = null;
      const savedBadges: any[] = [];
      const savedCerts: any[] = [];
      const savedSkills: any[] = [];
      const savedLogs: any[] = [];

      const prismaMock: any = {
        student: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'stu-1',
            studentId: 'STU001',
            userId: 'usr-1',
            fullName: 'Rohit Kashyap',
            batch: { code: 'SRM-CHN-B1', name: 'Batch 1' },
            college: { name: 'HIMT', code: 'HIMT' },
            user: { trailblazerUsername: null },
          }),
        },
        user: {
          findFirst: vi.fn().mockResolvedValue(null),
          update: vi.fn().mockResolvedValue({}),
        },
        studentTrailheadProfile: {
          findFirst: vi
            .fn()
            .mockResolvedValueOnce({ id: 'other-prof', studentId: 'stu-999' }) // conflict check on 1st attempt
            .mockResolvedValue(null),
          findUnique: vi.fn().mockImplementation(async () =>
            savedProfile
              ? {
                  ...savedProfile,
                  badges: savedBadges,
                  certifications: savedCerts,
                  skills: savedSkills,
                  syncLogs: savedLogs,
                }
              : null,
          ),
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            savedProfile = { id: 'prof-1', ...data };
            return savedProfile;
          }),
          update: vi.fn().mockImplementation(async ({ data }: any) => {
            savedProfile = { ...savedProfile, ...data };
            return savedProfile;
          }),
          deleteMany: vi.fn().mockImplementation(async () => {
            savedProfile = null;
            return { count: 1 };
          }),
        },
        studentTrailheadBadge: {
          findMany: vi.fn().mockImplementation(async () => savedBadges),
          upsert: vi.fn().mockImplementation(async ({ create }: any) => {
            savedBadges.push({ id: `b-${savedBadges.length + 1}`, ...create });
          }),
        },
        studentTrailheadCertification: {
          findMany: vi.fn().mockImplementation(async () => savedCerts),
          upsert: vi.fn().mockImplementation(async ({ create }: any) => {
            savedCerts.push({ id: `c-${savedCerts.length + 1}`, ...create });
          }),
        },
        studentTrailheadSkill: {
          findMany: vi.fn().mockImplementation(async () => savedSkills),
          upsert: vi.fn().mockImplementation(async ({ create }: any) => {
            savedSkills.push({ id: `s-${savedSkills.length + 1}`, ...create });
          }),
        },
        studentTrailheadSyncLog: {
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            savedLogs.unshift({ id: `log-${savedLogs.length + 1}`, syncedAt: new Date(), ...data });
          }),
        },
        $transaction: async (cb: any) => cb(prismaMock),
      };

      const profileSvc = new TrailheadProfileService(prismaMock, { logAction } as any);
      const syncSvc = new TrailheadSyncService(prismaMock, { logAction } as any, profileSvc);
      const certSvc = new TrailheadCertificationService(prismaMock);

      // Duplicate claim for another student's handle is blocked
      await expect(
        profileSvc.connectAccount(
          { userId: 'usr-1', studentId: 'stu-1', roleCode: 'STUDENT' } as any,
          'https://www.salesforce.com/trailblazer/rkashyap83',
        ),
      ).rejects.toThrow(/already linked/i);

      // Valid connect directly fetches public Trailblazer profile (no Sandbox required) and persists metrics
      const origFetch = globalThis.fetch;
      globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
        if (String(url).includes('community.api.trailhead.com')) {
          return {
            ok: true,
            json: async () => ({
              data: {
                profileData: {
                  questionAndAnswersStats: { answersCount: 2, bestAnswersCount: 1, questionsCount: 1 },
                  communityConnections: {
                    followers: { totalCount: 5 },
                    following: { totalCount: 10 },
                    groups: { totalCount: 2 },
                  },
                },
              },
            }),
          } as any;
        }
        return {
          ok: true,
          json: async () => ({
            data: {
              profile: {
                __typename: 'PublicProfile',
                id: '0058W00000AwjMiQAJ',
                slug: 'rkashyap83',
                trailheadStats: {
                  earnedPointsSum: 51375,
                  earnedBadgesCount: 113,
                  completedTrailCount: 8,
                  superbadgeCount: 0,
                  rank: { title: 'Ranger', requiredPointsSum: 50000, requiredBadgesCount: 100 },
                  nextRank: { title: 'Double Star Ranger', requiredPointsSum: 100000, requiredBadgesCount: 200 },
                  learnerStatusLevels: [{ statusName: 'Agentblazer', title: 'Champion', completedAt: '2026-07-01', active: true }],
                },
                earnedSkills: [
                  { earnedPointsSum: 3350, itemProgressEntryCount: 19, skill: { name: 'CRM' } },
                ],
                credential: {
                  certifications: [
                    {
                      title: 'Salesforce Certified Platform Developer',
                      product: 'Platform',
                      dateCompleted: '2026-10-24',
                      status: { title: 'Maintenance Due', expired: false },
                    },
                  ],
                },
                earnedAwards: {
                  edges: [
                    {
                      node: {
                        award: { title: 'IT Service Cloud Basics', type: 'MODULE', content: { webUrl: 'https://trailhead.salesforce.com/m1' } },
                      },
                    },
                  ],
                },
              },
            },
          }),
        } as any;
      });

      try {
        const connected = await profileSvc.connectAccount(
          { userId: 'usr-1', studentId: 'stu-1', roleCode: 'STUDENT' } as any,
          'https://www.salesforce.com/trailblazer/rkashyap83',
        );
        expect(connected.connected).toBe(true);
        expect(connected.syncStatus).toBe('SYNCED');
        expect(connected.profile?.trailblazerUsername).toBe('rkashyap83');
        expect(connected.profile?.totalPoints).toBe(51375);
        expect(connected.profile?.totalBadges).toBe(113);
        expect(connected.rankProgress.currentRank).toBe('Ranger');
        expect(connected.profile?.agentblazerStatus).toBe('Champion');
        expect(connected.certifications[0].certificationName).toBe('Salesforce Certified Platform Developer');
        expect(connected.skills[0].skillName).toBe('CRM');

        // Authorized import sync persists custom metrics & omits unauthorized certificationStatus
        const synced = await syncSvc.syncTrailheadData(
          { userId: 'usr-1', studentId: 'stu-1', roleCode: 'STUDENT' } as any,
          {
            totalPoints: 12450,
            totalBadges: 16,
            totalSuperbadges: 1,
            totalTrailsCompleted: 3,
            badges: [
              {
                badgeName: 'Apex Specialist',
                badgeCategory: 'SUPERBADGES',
                isSuperbadge: true,
                pointsAwarded: 2000,
                earnedAt: '2026-12-01',
                skills: ['Apex', 'Async Processing'],
              },
            ],
            certifications: [
              {
                certificationName: 'Salesforce Administrator',
                certificationCategory: 'Administrator',
                certificationStatus: 'Active',
                statusAuthorized: false,
              },
            ],
            skills: [{ skillName: 'Apex', skillCategory: 'Development', proficiency: 85 }],
          },
        );

        expect(synced.profile?.totalPoints).toBe(12450);
        expect(synced.rankProgress.currentRank).toBe('Adventurer');
        expect(synced.superbadges).toHaveLength(1);
        const adminCert = synced.certifications.find((c: any) => c.certificationName === 'Salesforce Administrator');
        expect(adminCert?.certificationStatus).toBeNull();
        expect(adminCert?.statusAuthorized).toBe(false);

        const certsViaService = await certSvc.getCertifications({ userId: 'usr-1', studentId: 'stu-1' } as any);
        expect(certsViaService.find((c: any) => c.certificationName === 'Salesforce Administrator')?.certificationStatus).toBeNull();

        // Network failure during public sync preserves previously synced points
        globalThis.fetch = vi.fn().mockRejectedValue(new Error('timeout')) as any;
        const postFallback = await syncSvc.syncTrailheadData({
          userId: 'usr-1',
          studentId: 'stu-1',
          roleCode: 'STUDENT',
        } as any);
        expect(postFallback.profile?.totalPoints).toBe(12450);
        expect(postFallback.syncStatus).toBe('SYNC_FAILED');

        await profileSvc.disconnectAccount({ userId: 'usr-1', studentId: 'stu-1', roleCode: 'STUDENT' } as any);
        expect(savedProfile).toBeNull();
      } finally {
        globalThis.fetch = origFetch;
      }
    });
  });

  describe('CertificatesEligibilityService & CertificatesService (Eligibility, Workflow, PDF & Public Verify)', () => {
    it('evaluates eligibility dynamically, enforces lock before issuance, generates real PDF on approval, and verifies public IDs', async () => {
      let certRow: any = null;
      const logAction = vi.fn().mockResolvedValue({});

      const prismaMock: any = {
        student: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'stu-1',
            studentId: 'SRM251000',
            fullName: 'Aarav Sharma',
            email: 'aarav@srm.edu',
            courseId: 'crs-1',
            batchId: 'bat-1',
            assignedSandboxId: 'sbx-1',
            user: { id: 'usr-1', email: 'aarav@srm.edu', trailblazerUsername: 'rkashyap83' },
            college: { id: 'col-1', name: 'SRM Institute of Science & Technology', code: 'SRM' },
            course: { id: 'crs-1', name: 'Salesforce Industry Elective Training Programme', code: 'SF' },
            batch: { id: 'bat-1', name: 'Batch 1', code: 'SRM-CHN-B1', trainer: { fullName: 'Karthik Raman' } },
            trainer: { fullName: 'Karthik Raman' },
            assignedSandbox: { id: 'sbx-1', name: 'Practice', orgId: '00DO1' },
          }),
        },
        metadataSyncHistory: {
          findFirst: vi.fn().mockResolvedValue({ totalObjectsCount: 152, totalFieldsCount: 400 }),
        },
        systemSetting: { findUnique: vi.fn().mockResolvedValue(null) },
        certificateRequirement: { findMany: vi.fn().mockResolvedValue([]) },
        certificateTemplate: { findFirst: vi.fn().mockResolvedValue(null) },
        studentCertificate: {
          findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
            if (where?.certificateId) {
              return certRow && certRow.certificateId === where.certificateId
                ? {
                    ...certRow,
                    student: { fullName: 'Aarav Sharma', college: { name: 'SRM Institute of Science & Technology' } },
                    programme: { name: 'Salesforce Industry Elective Training Programme' },
                    batch: { code: 'SRM-CHN-B1', name: 'Batch 1' },
                  }
                : null;
            }
            return certRow;
          }),
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            certRow = { id: 'cert-rec-1', ...data };
            return certRow;
          }),
          update: vi.fn().mockImplementation(async ({ data }: any) => {
            certRow = { ...certRow, ...data };
            return certRow;
          }),
        },
      };

      const sessionsState = {
        stats: { attendedCount: 22, missedCount: 5, attendancePct: 81, completedCount: 29, totalSyllabusSessions: 45 },
      };
      const sessionsMock: any = { getStudentSessions: vi.fn().mockImplementation(async () => sessionsState) };
      const trailheadMock: any = {
        getFullProfile: vi.fn().mockResolvedValue({
          connected: true,
          profile: { trailblazerUsername: 'rkashyap83', totalBadges: 20, totalPoints: 2315, currentRank: 'Hiker', totalTrailsCompleted: 2 },
          rankProgress: { currentRank: 'Hiker', progressPct: 75 },
        }),
      };

      const eligSvc = new CertificatesEligibilityService(prismaMock, sessionsMock, trailheadMock);
      const certSvc = new CertificatesService(prismaMock, { logAction } as any, eligSvc);
      const ctxUser = { userId: 'usr-1', studentId: 'stu-1', roleCode: 'STUDENT' } as any;

      // 1. In progress (29/45 sessions) -> 3/4 criteria met, download and request blocked
      const inProg = await certSvc.getStudentCertificateOverview(ctxUser);
      expect(inProg.eligibility.metCount).toBe(3);
      expect(inProg.eligibility.totalCount).toBe(4);
      expect(inProg.certificate.certificateStatus).toBe('IN_PROGRESS');
      await expect(certSvc.requestCertificate(ctxUser)).rejects.toThrow(/Cannot request certificate/i);
      await expect(certSvc.downloadCertificatePdf(ctxUser)).rejects.toThrow(/locked/i);

      // 2. Complete all 45 sessions -> becomes ELIGIBLE, student submits request -> PENDING_VERIFICATION
      sessionsState.stats.completedCount = 45;
      const eligible = await certSvc.getStudentCertificateOverview(ctxUser);
      expect(eligible.certificate.certificateStatus).toBe('ELIGIBLE');

      const requested = await certSvc.requestCertificate(ctxUser);
      expect(requested.certificate.certificateStatus).toBe('PENDING_VERIFICATION');

      // 3. Admin approves and issues -> valid binary PDF + public verification works without leaking email
      await certSvc.adminApproveAndIssue('stu-1', 'admin-1');
      const pdf = await certSvc.downloadCertificatePdf(ctxUser);
      expect(pdf.fileName).toContain('SRM251000');
      expect(pdf.buffer.toString('utf8').startsWith('%PDF-1.4')).toBe(true);
      expect(pdf.buffer.toString('utf8')).toContain('Aarav Sharma');

      const verified: any = await certSvc.verifyPublicCertificate(certRow.certificateId);
      expect(verified.valid).toBe(true);
      expect(verified.status).toBe('ISSUED');
      expect(verified.studentName).toBe('Aarav Sharma');
      expect(verified.email).toBeUndefined();

      // 4. Revoked certificate reports REVOKED publicly
      await certSvc.adminRevoke(certRow.certificateId, 'Academic review', 'admin-1');
      const revoked = await certSvc.verifyPublicCertificate(certRow.certificateId);
      expect(revoked.valid).toBe(false);
      expect(revoked.status).toBe('REVOKED');

      const missing = await certSvc.verifyPublicCertificate('UNKNOWN-ID');
      expect(missing.valid).toBe(false);
      expect(missing.status).toBe('NOT_FOUND');
    });
  });

  describe('InquiriesService', () => {
    it('persists public academy inquiry payloads cleanly with normalized email and metadata', async () => {
      const createFn = vi.fn().mockResolvedValue({
        id: 'inq-1',
        fullName: 'Priya Nair',
        email: 'priya.nair@college.edu',
        inquiryType: 'University / College',
        interestedProgramme: '90-Hour Campus Industry Elective',
        preferredTrack: 'Salesforce & Agentforce',
        createdAt: new Date('2026-12-15T06:00:00Z'),
      });
      const svc = new InquiriesService({ publicInquiry: { create: createFn } } as any);

      const res = await svc.create(
        {
          fullName: '  Priya Nair  ',
          email: '  PRIYA.NAIR@College.edu ',
          phone: ' +91 9820011223 ',
          organization: '  SRM University ',
          city: ' Chennai ',
          inquiryType: 'University / College',
          organizationType: 'University / College',
          interestedProgramme: '90-Hour Campus Industry Elective',
          preferredTrack: 'Salesforce & Agentforce',
          message: ' Looking for a 90-hour batch. ',
        },
        { ipAddress: '127.0.0.1', userAgent: 'vitest' },
      );

      expect(res.ok).toBe(true);
      expect(res.inquiryId).toBe('inq-1');
      expect(createFn).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            fullName: 'Priya Nair',
            email: 'priya.nair@college.edu',
            phone: '+91 9820011223',
            organization: 'SRM University',
            city: 'Chennai',
            ipAddress: '127.0.0.1',
          }),
        }),
      );
    });

    it('lists paginated inquiries with search/filters and removes an inquiry', async () => {
      const countFn = vi.fn().mockResolvedValue(12);
      const findManyFn = vi.fn().mockResolvedValue([
        {
          id: 'inq-12',
          fullName: 'Dr. Sneha Kulkarni',
          email: 'sneha@coep.ac.in',
          phone: '+91 9823012345',
          organization: 'COEP Technological University',
          city: 'Pan-India',
          inquiryType: 'University / College Partnership',
          preferredTrack: 'Multi-Tech Campus Partnership',
          message: '120 students in Aug cohort',
          createdAt: new Date('2026-12-15T07:00:00Z'),
        },
      ]);
      const findUniqueFn = vi.fn().mockResolvedValue({ id: 'inq-12' });
      const deleteFn = vi.fn().mockResolvedValue({ id: 'inq-12' });

      const svc = new InquiriesService({
        publicInquiry: {
          count: countFn,
          findMany: findManyFn,
          findUnique: findUniqueFn,
          delete: deleteFn,
        },
      } as any);

      const listRes = await svc.findAll({
        search: 'COEP',
        inquiryType: 'University / College Partnership',
        page: 2,
        limit: 10,
      });

      expect(listRes.total).toBe(12);
      expect(listRes.pages).toBe(2);
      expect(listRes.items[0].fullName).toBe('Dr. Sneha Kulkarni');
      expect(findManyFn).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 10,
          take: 10,
          orderBy: { submittedAt: 'desc' },
        }),
      );

      const delRes = await svc.remove('inq-12');
      expect(delRes).toEqual({ ok: true, id: 'inq-12' });
      expect(deleteFn).toHaveBeenCalledWith({ where: { id: 'inq-12' } });
    });

    it('includes totalInquiries and recentInquiries in Admin Dashboard summary', async () => {
      const prismaMock = {
        college: { count: vi.fn().mockResolvedValue(3), findMany: vi.fn().mockResolvedValue([]) },
        student: { count: vi.fn().mockResolvedValue(120) },
        trainer: { count: vi.fn().mockResolvedValue(6) },
        coordinator: { count: vi.fn().mockResolvedValue(4) },
        salesforceOrg: { count: vi.fn().mockResolvedValue(5), findMany: vi.fn().mockResolvedValue([]) },
        batch: { findMany: vi.fn().mockResolvedValue([]) },
        loginHistory: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
        publicInquiry: {
          count: vi.fn().mockResolvedValue(7),
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'inq-99',
              fullName: 'Rohan Mehta',
              email: 'rohan@vit.ac.in',
              phone: 'Not provided',
              organization: 'VIT Vellore',
              inquiryType: 'University / College Partnership',
              preferredTrack: 'Salesforce & Agentforce',
              message: 'Fall elective',
              createdAt: new Date('2026-12-15T07:30:00Z'),
            },
          ]),
        },
      };

      const dashboardSvc = new DashboardService(prismaMock as any, {} as any);
      const summary = await dashboardSvc.getAdminDashboard();

      expect(summary.totals.totalInquiries).toBe(7);
      expect(summary.recentInquiries).toHaveLength(1);
      expect(summary.recentInquiries[0].organization).toBe('VIT Vellore');
    });

    it('extracts IPv4/IPv6 safely and refuses spoofed X-Forwarded-For from untrusted peers', () => {
      const spoofedReq = {
        socket: { remoteAddress: '::ffff:198.51.100.22' },
        headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' },
      } as any;
      expect(extractClientIp(spoofedReq, ['10.0.0.1'])).toBe('198.51.100.22');

      const proxiedReq = {
        socket: { remoteAddress: '10.0.0.5' },
        headers: { 'x-forwarded-for': '8.8.8.8, 203.0.113.45, 10.0.0.5' },
      } as any;
      expect(extractClientIp(proxiedReq, ['10.0.0.0/8'])).toBe('203.0.113.45');

      const ipv6Req = {
        socket: { remoteAddress: '2001:db8:85a3::8a2e:370:7334' },
        headers: {},
      } as any;
      expect(extractClientIp(ipv6Req)).toBe('2001:db8:85a3::8a2e:370:7334');
    });

    it('blocks duplicate inquiries from the same IP within restriction window, prevents race conditions, and allows trusted IPs or after expiry', async () => {
      let storedRows: any[] = [];
      let policyValue: any = {
        ipPreventionEnabled: true,
        restrictionMinutes: 30,
        maxSubmissionsPerIp: 1,
        emailPreventionEnabled: true,
        captchaEnabled: false,
        trustedIps: ['203.0.113.99'],
        trustedProxies: [],
      };

      const prismaMock: any = {
        systemSetting: {
          findUnique: vi.fn().mockImplementation(async () => ({ value: policyValue })),
          upsert: vi.fn().mockImplementation(async ({ create }) => {
            policyValue = create.value;
            return { value: policyValue };
          }),
        },
        auditLog: { create: vi.fn().mockResolvedValue({}) },
        $transaction: async (cb: any) => cb(prismaMock),
        publicInquiry: {
          count: vi.fn().mockImplementation(async ({ where }: any) => {
            const allowedIps = Array.isArray(where.ipAddress?.in)
              ? where.ipAddress.in
              : [where.ipAddress];
            return storedRows.filter(
              (r) =>
                allowedIps.includes(r.ipAddress) &&
                r.submittedAt >= where.submittedAt.gte,
            ).length;
          }),
          findFirst: vi.fn().mockImplementation(async ({ where }: any) => {
            return (
              storedRows.find(
                (r) => r.email === where.email && r.submittedAt >= where.submittedAt.gte,
              ) || null
            );
          }),
          create: vi.fn().mockImplementation(async ({ data }: any) => {
            const row = { id: `inq-${storedRows.length + 1}`, ...data, createdAt: data.submittedAt };
            storedRows.push(row);
            return row;
          }),
        },
      };

      const svc = new InquiriesService(prismaMock);
      const basePayload = {
        fullName: '<b>Aarav</b><script>alert(1)</script> Sharma',
        email: 'aarav@srm.edu.in',
        phone: '+91 9820011223',
        organization: 'SRM Institute',
        inquiryType: 'University / College Partnership',
        interestedProgramme: '90-Hour Campus Industry Elective',
        preferredTrack: 'Salesforce & Agentforce',
        message: 'Need cohort for 100 students',
      };

      // Concurrent submissions from the same IP: per-IP lock ensures only 1 succeeds
      const results = await Promise.allSettled([
        svc.create(basePayload, { ipAddress: '198.51.100.77', userAgent: 'Chrome' }),
        svc.create(
          { ...basePayload, email: 'other@srm.edu.in' },
          { ipAddress: '198.51.100.77', userAgent: 'Chrome' },
        ),
      ]);
      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
      expect(fulfilled).toHaveLength(1);
      expect(rejected).toHaveLength(1);
      expect(rejected[0].reason.message).toBe(DUPLICATE_INQUIRY_MESSAGE);
      expect(storedRows[0].fullName).toBe('Aarav Sharma');
      expect(storedRows[0].ipAddress).toBe('198.51.100.77');
      expect(storedRows[0].submissionStatus).toBe('RECEIVED');

      // IPv6 stored format check
      const ipv6Res = await svc.create(
        { ...basePayload, email: 'ipv6@srm.edu.in' },
        { ipAddress: '2001:db8::1', userAgent: 'Chrome' },
      );
      expect(ipv6Res.ok).toBe(true);
      expect(storedRows.find((r) => r.email === 'ipv6@srm.edu.in')?.ipAddress).toBe(
        '2001:db8::1',
      );

      // Trusted IP bypasses duplicate restriction
      const t1 = await svc.create(
        { ...basePayload, email: 'trusted1@srm.edu.in' },
        { ipAddress: '203.0.113.99' },
      );
      const t2 = await svc.create(
        { ...basePayload, email: 'trusted2@srm.edu.in' },
        { ipAddress: '203.0.113.99' },
      );
      expect(t1.ok).toBe(true);
      expect(t2.ok).toBe(true);

      // Simulate expired restriction window (older than 30 minutes) -> new submission allowed
      storedRows[0].submittedAt = new Date(Date.now() - 45 * 60_000);
      const afterExpiry = await svc.create(
        { ...basePayload, email: 'after@srm.edu.in' },
        { ipAddress: '198.51.100.77' },
      );
      expect(afterExpiry.ok).toBe(true);

      // Admin updates security settings to enable CAPTCHA -> rejects wrong answer, allows valid answer
      await svc.updateSecuritySettings(
        {
          ipPreventionEnabled: true,
          restrictionMinutes: 60,
          maxSubmissionsPerIp: 3,
          emailPreventionEnabled: false,
          captchaEnabled: true,
          trustedIps: ['203.0.113.99'],
          trustedProxies: ['10.0.0.0/8'],
        },
        'admin-1',
      );
      const challenge = svc.createCaptchaChallenge();
      const [aStr, bStr] = Buffer.from(challenge.token, 'base64url').toString('utf8').split(':');
      const rightAnswer = String(Number(aStr) + Number(bStr));

      await expect(
        svc.create(
          { ...basePayload, email: 'capfail@srm.edu.in', captchaToken: challenge.token, captchaAnswer: '999' },
          { ipAddress: '198.51.100.88' },
        ),
      ).rejects.toThrow('Please complete the verification challenge correctly.');

      const capPass = await svc.create(
        { ...basePayload, email: 'cappass@srm.edu.in', captchaToken: challenge.token, captchaAnswer: rightAnswer },
        { ipAddress: '198.51.100.88' },
      );
      expect(capPass.ok).toBe(true);
    });
  });

  describe('CoordinatorDashboardService', () => {
    it('computes college-scoped overview, activity series, leaderboard, trailhead, batches, upcoming sessions, attention flags, and curriculum delivery', async () => {
      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000);
      const twentyDaysAgo = new Date(now.getTime() - 20 * 86_400_000);

      const prismaMock: any = {
        coordinator: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'coord-1',
            coordinatorCode: 'CRD-001',
            fullName: 'Dr. Priya',
            email: 'priya@srm.edu.in',
            salesforceProductionUsername: 'priya@srm.prod',
            lastLoginAt: now,
          }),
        },
        college: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'col-srm',
            name: 'SRM Institute of Science & Technology — Chennai Campus',
            code: 'SRM-CHN',
            status: 'ACTIVE',
          }),
        },
        batch: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'b-1',
              code: 'SRM-CHN-B1',
              name: 'Morning Batch 1',
              description: 'Morning (7–9 AM)',
              trainer: { id: 't-1', fullName: 'Karthik Raman' },
              course: { id: 'c-1', name: 'Salesforce Programme', code: 'SF-90' },
              sandboxOrg: { id: 's-1', name: 'SRM SBX 1', orgId: '00D1' },
              _count: { students: 2 },
            },
          ]),
        },
        student: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'stu-1',
              studentId: 'STU001',
              fullName: 'Divya Agarwal',
              status: 'ACTIVE',
              salesforceUserId: '005AAA1',
              verificationStatus: 'VERIFIED',
              batchId: 'b-1',
              batch: { id: 'b-1', code: 'SRM-CHN-B1', name: 'Morning Batch 1' },
              trainer: { id: 't-1', fullName: 'Karthik Raman' },
              trailheadProfile: {
                trailblazerUsername: 'divya_a',
                currentRank: 'Explorer',
                totalPoints: 5815,
                totalBadges: 32,
                totalTrailsCompleted: 5,
                totalSuperbadges: 1,
                lastSyncedAt: now,
              },
              loginHistory: [{ createdAt: twoDaysAgo }],
            },
            {
              id: 'stu-2',
              studentId: 'STU002',
              fullName: 'Siddharth Joshi',
              status: 'ACTIVE',
              salesforceUserId: null,
              verificationStatus: 'PENDING',
              batchId: 'b-1',
              batch: { id: 'b-1', code: 'SRM-CHN-B1', name: 'Morning Batch 1' },
              trainer: { id: 't-1', fullName: 'Karthik Raman' },
              trailheadProfile: {
                trailblazerUsername: 'sid_j',
                currentRank: 'Hiker',
                totalPoints: 1200,
                totalBadges: 10,
                totalTrailsCompleted: 2,
                totalSuperbadges: 0,
                lastSyncedAt: now,
              },
              loginHistory: [{ createdAt: twentyDaysAgo }],
            },
          ]),
        },
        loginHistory: {
          findMany: vi.fn().mockResolvedValue([
            { studentId: 'stu-1', createdAt: twoDaysAgo },
            { studentId: 'stu-2', createdAt: twentyDaysAgo },
          ]),
        },
        systemSetting: {
          findMany: vi.fn().mockResolvedValue([
            {
              key: 'student_attendance:stu-2',
              value: { s1: 'Present', s2: 'Absent', s3: 'Absent' },
            },
          ]),
        },
      };

      const svc = new CoordinatorDashboardService(prismaMock);
      const res = await svc.getOverview({
        userId: 'u-1',
        roleCode: 'COLLEGE_COORDINATOR',
        coordinatorId: 'coord-1',
        collegeId: 'col-srm',
      } as any);

      expect(res.overview.coordinator.fullName).toBe('Dr. Priya');
      expect(res.overview.totals.totalStudents).toBe(2);
      expect(res.overview.totals.weeklyActiveStudents).toBe(1);
      expect(res.overview.totals.monthlyActiveStudents).toBe(2);
      expect(res.studentActivity.dailyActiveStudents).toHaveLength(30);
      expect(res.studentActivity.weeklyActiveStudents).toHaveLength(8);
      expect(res.leaderboard[0].fullName).toBe('Divya Agarwal');
      expect(res.trailhead.totalPoints).toBe(7015);
      expect(res.trailhead.totalBadges).toBe(42);
      expect(res.batches[0].code).toBe('SRM-CHN-B1');
      expect(res.upcomingSessions).toHaveLength(5);
      expect(res.studentsAttention.some((s) => s.fullName === 'Siddharth Joshi')).toBe(true);
      expect(res.curriculumProgress).toHaveLength(9);
      expect(res.curriculumProgress[0].code).toBe('M1');
      expect(res.curriculumProgress[0].status).toBe('COMPLETED');
    });
  });

  describe('CoordinatorStudentsService (college scoping, filtering, pagination, CSV, sync)', () => {
    it('enforces college scoping and rejects coordinator without collegeId', async () => {
      const svc = new CoordinatorStudentsService({} as any, {} as any, {} as any);
      await expect(
        svc.list({ userId: 'u-1', roleCode: 'COLLEGE_COORDINATOR', collegeId: null } as any, {}),
      ).rejects.toThrow(ForbiddenException);
    });

    it('filters by search/cert/certificate/programme, calculates 5 stats, and paginates 12 per page', async () => {
      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000);

      const mockStudents = Array.from({ length: 15 }, (_, idx) => {
        const i = idx + 1;
        return {
          id: `stu-${i}`,
          studentId: `REG-${100 + i}`,
          fullName: i === 1 ? 'Aarav Sharma' : `Student ${String(i).padStart(2, '0')}`,
          email: i === 1 ? 'aarav.sharma@srmist.edu.in' : `stu${i}@srmist.edu.in`,
          mobileNumber: '+91 9876543210',
          status: 'ACTIVE',
          verificationStatus: 'VERIFIED',
          enrollmentDate: now,
          collegeId: 'col-srm',
          batchId: i <= 10 ? 'b-1' : 'b-2',
          courseId: i % 2 === 0 ? 'c-btech' : 'c-mba',
          trainerId: 't-1',
          assignedSandboxId: 'sb-1',
          salesforceUsername: `stu${i}@cc-practice.org`,
          salesforceEmail: `stu${i}@srmist.edu.in`,
          salesforceUserId: `005${i}`,
          lastSuccessfulLoginAt: i <= 5 ? twoDaysAgo : null,
          user: { id: `u-${i}`, trailblazerUsername: `tb${i}`, isActive: true },
          course: i % 2 === 0 ? { id: 'c-btech', code: 'B.Tech', name: 'B.Tech CSE' } : { id: 'c-mba', code: 'MBA', name: 'MBA' },
          batch: {
            id: i <= 10 ? 'b-1' : 'b-2',
            code: i <= 10 ? 'SRM-CHN-B1' : 'SRM-CHN-B2',
            name: i <= 10 ? 'Batch 1' : 'Batch 2',
            course: i % 2 === 0 ? { id: 'c-btech', code: 'B.Tech', name: 'B.Tech CSE' } : { id: 'c-mba', code: 'MBA', name: 'MBA' },
          },
          trainer: { id: 't-1', fullName: 'Karthik Raman' },
          assignedSandbox: { id: 'sb-1', name: 'SRM Sandbox', orgId: '00D1', instanceUrl: 'https://test.salesforce.com' },
          trailheadProfile: {
            id: `tp-${i}`,
            trailblazerUsername: `tb${i}`,
            currentRank: 'Explorer',
            totalPoints: 2000 + i * 50,
            totalBadges: 15,
            totalSuperbadges: 0,
            totalTrailsCompleted: 2,
            certificationCount: i % 3 === 0 ? 1 : 0,
            lastSyncedAt: now,
          },
          trailheadCertifications: i % 3 === 0 ? [{ id: `cert-${i}`, certificationName: 'Salesforce Admin', certificationCategory: 'ADMIN', certificationStatus: 'VERIFIED', earnedAt: now }] : [],
          certificate: { id: `sc-${i}`, certificateId: `CERT-${i}`, certificateStatus: i <= 4 ? 'ISSUED' : 'IN_PROGRESS', eligibilityStatus: 'IN_PROGRESS', issueDate: null },
        };
      });

      const prismaMock: any = {
        college: { findUnique: vi.fn().mockResolvedValue({ id: 'col-srm', name: 'SRM Institute of Science & Technology', code: 'SRM', status: 'ACTIVE' }) },
        batch: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1', course: { id: 'c-btech', code: 'B.Tech', name: 'B.Tech CSE' }, trainer: { id: 't-1', fullName: 'Karthik' }, sandboxOrg: { id: 'sb-1', name: 'SB1', orgId: '00D1' }, _count: { students: 10 } },
            { id: 'b-2', code: 'SRM-CHN-B2', name: 'Batch 2', course: { id: 'c-mba', code: 'MBA', name: 'MBA' }, trainer: { id: 't-1', fullName: 'Karthik' }, sandboxOrg: { id: 'sb-1', name: 'SB1', orgId: '00D1' }, _count: { students: 5 } },
          ]),
        },
        course: { findMany: vi.fn().mockResolvedValue([{ id: 'c-btech', code: 'B.Tech', name: 'B.Tech CSE' }, { id: 'c-mba', code: 'MBA', name: 'MBA' }]) },
        trainer: { findMany: vi.fn().mockResolvedValue([{ id: 't-1', fullName: 'Karthik Raman', trainerId: 'TR01' }]) },
        salesforceOrg: { findMany: vi.fn().mockResolvedValue([{ id: 'sb-1', name: 'SRM Sandbox', orgId: '00D1', instanceUrl: 'https://test.salesforce.com' }]) },
        student: { findMany: vi.fn().mockResolvedValue(mockStudents) },
        loginHistory: {
          findMany: vi.fn().mockResolvedValue([
            { studentId: 'stu-1', createdAt: twoDaysAgo },
            { studentId: 'stu-1', createdAt: twoDaysAgo },
          ]),
        },
        auditLog: { findMany: vi.fn().mockResolvedValue([]) },
        systemSetting: { findMany: vi.fn().mockResolvedValue([]) },
      };

      const svc = new CoordinatorStudentsService(prismaMock, { logAction: vi.fn() } as any, {} as any);
      const user = { userId: 'u-coord', roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-srm' } as any;

      const page1 = await svc.list(user, { page: 1, limit: 12 });
      expect(page1.college.name).toContain('SRM');
      expect(page1.statistics.totalStudents).toBe(15);
      expect(page1.statistics.salesforceCertified).toBe(5);
      expect(page1.statistics.certificateDownloaded).toBe(4);
      expect(page1.items).toHaveLength(12);
      expect(page1.pagination.total).toBe(15);
      expect(page1.pagination.pages).toBe(2);
      expect(page1.pagination.startIndex).toBe(1);
      expect(page1.pagination.endIndex).toBe(12);

      const searchAarav = await svc.list(user, { search: 'aarav', salesforceCertified: 'no', programme: 'MBA' });
      expect(searchAarav.items).toHaveLength(1);
      expect(searchAarav.items[0].fullName).toBe('Aarav Sharma');

      const certYes = await svc.list(user, { salesforceCertified: 'yes', certificateDownloaded: 'yes' });
      expect(certYes.items.every((s) => s.salesforceCertified && s.certificateDownloaded)).toBe(true);

      const csv = await svc.exportCsv(user, { search: 'aarav' });
      expect(csv).toContain('Aarav Sharma');
      expect(csv).toContain('aarav.sharma@srmist.edu.in');
    });

    it('supports CSV preview validation with duplicate email detection', async () => {
      const prismaMock: any = {
        batch: { findMany: vi.fn().mockResolvedValue([{ id: 'b-1', code: 'SRM-B1', name: 'B1', courseId: 'c-1' }]) },
        course: { findMany: vi.fn().mockResolvedValue([{ id: 'c-1', code: 'B.Tech', name: 'B.Tech' }]) },
        student: { findMany: vi.fn().mockResolvedValue([{ email: 'dup@srm.edu', studentId: 'STU01', salesforceUsername: 'dup@sf.com' }]) },
        user: { findMany: vi.fn().mockResolvedValue([{ email: 'dup@srm.edu' }]) },
      };
      const studentsServiceMock: any = {
        parseUploadRows: vi.fn().mockResolvedValue([
          ['student_id', 'full_name', 'email', 'salesforce_username', 'batch_code'],
          ['STU02', 'New Learner', 'new@srm.edu', 'new@sf.com', 'SRM-B1'],
          ['STU03', 'Dup Learner', 'dup@srm.edu', 'dup2@sf.com', 'SRM-B1'],
          ['STU04', '', 'bad-email', '', 'SRM-B1'],
        ]),
      };

      const svc = new CoordinatorStudentsService(prismaMock, {} as any, studentsServiceMock);
      const preview: any = await svc.importCsv(
        { userId: 'u-1', roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-srm' } as any,
        { originalname: 'students.csv' } as any,
        { batchId: 'b-1', previewOnly: true },
      );

      expect(preview.previewOnly).toBe(true);
      expect(preview.validCount).toBe(1);
      expect(preview.duplicateCount).toBe(1);
      expect(preview.errorCount).toBe(1);
    });
  });

  describe('CoordinatorStudentDetailsService (profile, stats, activity, metadata, attendance, certification)', () => {
    it('enforces college scoping and returns full student analytics, metadata, attendance, and updates certification', async () => {
      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000);

      const mockStudent = {
        id: 'stu-1',
        studentId: 'SRM251000',
        fullName: 'Aarav Sharma',
        email: 'aarav.sharma@srmist.edu.in',
        mobileNumber: '+91 9372836630',
        status: 'ACTIVE',
        verificationStatus: 'VERIFIED',
        collegeId: 'col-srm',
        batchId: 'b-1',
        assignedSandboxId: 'sb-1',
        salesforceUsername: 'aarav.sharma.tbiz@cc-practice.org',
        salesforceEmail: 'aarav.sharma@srmist.edu.in',
        salesforceUserId: '005USER1',
        lastSuccessfulLoginAt: twoDaysAgo,
        user: { id: 'u-1', email: 'aarav.sharma@srmist.edu.in', trailblazerUsername: 'aaravsharma545', isActive: true },
        college: { id: 'col-srm', name: 'SRM Institute of Science & Technology — Chennai Campus', code: 'SRM', status: 'ACTIVE' },
        course: { id: 'c-mba', name: 'MBA', code: 'MBA' },
        batch: { id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1', description: 'Morning (7–9 AM)', trainer: { id: 't-1', fullName: 'Karthik Raman' }, course: { id: 'c-mba', code: 'MBA', name: 'MBA' } },
        trainer: { id: 't-1', fullName: 'Karthik Raman', email: 'karthik@ccc.com' },
        assignedSandbox: { id: 'sb-1', name: 'SRM Practice Org', orgId: '00D1', instanceUrl: 'https://test.salesforce.com', sandboxType: 'DEVELOPER', status: 'ACTIVE', configuration: null },
        trailheadProfile: {
          id: 'tp-1',
          trailblazerUsername: 'aaravsharma545',
          currentRank: 'Explorer',
          totalPoints: 3330,
          totalBadges: 26,
          totalSuperbadges: 0,
          totalTrailsCompleted: 3,
          certificationCount: 0,
          lastSyncedAt: now,
          badges: [{ badgeName: 'Admin Beginner', pointsAwarded: 500, earnedAt: twoDaysAgo }],
          certifications: [],
          skills: [],
          syncLogs: [],
        },
        trailheadBadges: [{ badgeName: 'Admin Beginner', pointsAwarded: 500, earnedAt: twoDaysAgo }],
        trailheadCertifications: [],
        certificate: { id: 'sc-1', certificateId: 'CCC-2026-SRM251000', certificateStatus: 'IN_PROGRESS' },
      };

      const prismaMock: any = {
        student: {
          findFirst: vi.fn().mockImplementation(({ where }: any) =>
            where.collegeId === 'col-srm' && where.id === 'stu-1' ? Promise.resolve(mockStudent) : Promise.resolve(null),
          ),
          findMany: vi.fn().mockResolvedValue([
            { id: 'stu-1', trailheadProfile: { totalPoints: 3330, syncLogs: [] } },
            { id: 'stu-2', trailheadProfile: { totalPoints: 3900, syncLogs: [] } },
          ]),
        },
        coordinator: {
          findUnique: vi.fn().mockResolvedValue({ fullName: 'Dr. Priya' }),
        },
        systemSetting: {
          findMany: vi.fn().mockResolvedValue([
            { key: 'student_quizzes:stu-1', value: { avgScorePct: 73, assessedModulesCount: 8 } },
            { key: 'student_sf_records:stu-1', value: { Lead: 39, Account: 14 } },
          ]),
          upsert: vi.fn().mockResolvedValue({}),
        },
        auditLog: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
        metadataSyncHistory: {
          findFirst: vi.fn().mockResolvedValue({
            totalObjectsCount: 136,
            apexTriggersCount: 0,
            apexClassesCount: 0,
            validationRulesCount: 3,
            flowsCount: 5,
            totalFieldsCount: 116,
            recordTypesCount: 4,
            profilesCount: 25,
            permissionSetsCount: 17,
            customTabsCount: 8,
            auraCount: 0,
            lwcCount: 0,
            completedAt: now,
          }),
        },
        sandboxMetadataCache: {
          findMany: vi.fn().mockResolvedValue([
            { moduleKey: 'validation-rules', recordCount: 3, payloadJson: { records: [{ ValidationName: 'Require_Email' }] }, syncedAt: now },
          ]),
        },
        loginHistory: {
          findMany: vi.fn().mockResolvedValue([{ createdAt: twoDaysAgo }]),
        },
      };

      const auditMock: any = { logAction: vi.fn().mockResolvedValue({}) };
      const svc = new CoordinatorStudentDetailsService(prismaMock, auditMock);
      const coordUser = { userId: 'u-coord', coordinatorId: 'coord-1', roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-srm' } as any;

      await expect(
        svc.getProfile({ userId: 'u-other', roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-other' } as any, 'stu-1'),
      ).rejects.toThrow('Student not found in your college.');

      const profile = await svc.getProfile(coordUser, 'stu-1');
      expect(profile.student.fullName).toBe('Aarav Sharma');
      expect(profile.student.trailblazerUsername).toBe('aaravsharma545');
      expect(profile.certificationStatus.salesforceCertified).toBe(false);

      const stats = await svc.getStatistics(coordUser, 'stu-1');
      expect(stats.trailheadPoints).toBe(3330);
      expect(stats.avgQuizScorePct).toBe(73);
      expect(stats.assessedModulesCount).toBe(8);
      expect(stats.salesforceRecordsTotal).toBe(53);
      expect(stats.leadsCount).toBe(39);

      const activity = await svc.getSandboxActivity(coordUser, 'stu-1');
      expect(activity.dailySeries).toHaveLength(30);
      expect(activity.totalLast30Days).toBe(1);

      const trend = await svc.getTrailheadTrend(coordUser, 'stu-1');
      expect(trend.hasHistoricalData).toBe(true);
      expect(trend.currentBatchAvgPoints).toBe(3615);

      const meta = await svc.getSalesforceMetadata(coordUser, 'stu-1', 'validation-rules');
      expect(meta.categories).toHaveLength(12);
      expect(meta.moduleDetail?.records).toHaveLength(1);

      const att8 = await svc.getAttendance(coordUser, 'stu-1', '8');
      expect(att8.records).toHaveLength(8);
      expect(att8.totalRecords).toBeGreaterThan(8);

      const attAll = await svc.getAttendance(coordUser, 'stu-1', 'all');
      expect(attAll.showingAll).toBe(true);

      const certUpdate = await svc.updateCertificationStatus(coordUser, 'stu-1', true);
      expect(certUpdate.certified).toBe(true);
      expect(certUpdate.updatedByName).toBe('Dr. Priya');
      expect(prismaMock.systemSetting.upsert).toHaveBeenCalled();
      expect(auditMock.logAction).toHaveBeenCalled();
    });
  });

  describe('CoordinatorSessionsService (college scoping, KPI summary, filters, pagination, detail & update)', () => {
    it('lists filtered paginated sessions across batches, calculates summary KPIs, exports CSV, and updates a session', async () => {
      const prismaMock: any = {
        college: { findUnique: vi.fn().mockResolvedValue({ id: 'col-srm', name: 'SRM Institute', code: 'SRM' }) },
        batch: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'b-1', code: 'SRM-CHN-B2', name: 'Evening Batch', description: 'Evening (4-6 PM)', trainer: { id: 't-2', fullName: 'Neha Verma' }, course: { id: 'c-1', code: 'B.Tech', name: 'B.Tech' } },
            { id: 'b-2', code: 'SRM-CHN-B3', name: 'Morning Batch', description: 'Morning (7-9 AM)', trainer: { id: 't-3', fullName: 'Arjun Mehta' }, course: { id: 'c-1', code: 'B.Tech', name: 'B.Tech' } },
          ]),
          findFirst: vi.fn().mockResolvedValue({ id: 'b-1', code: 'SRM-CHN-B2' }),
        },
        student: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'stu-1', studentId: 'REG1', fullName: 'Aarav Sharma', email: 'a@srm.edu', batchId: 'b-1', status: 'ACTIVE' },
            { id: 'stu-2', studentId: 'REG2', fullName: 'Divya Agarwal', email: 'd@srm.edu', batchId: 'b-2', status: 'ACTIVE' },
          ]),
        },
        systemSetting: {
          findMany: vi.fn().mockResolvedValue([]),
          findUnique: vi.fn().mockResolvedValue(null),
          upsert: vi.fn().mockResolvedValue({}),
        },
      };
      const auditMock: any = { logAction: vi.fn().mockResolvedValue({}) };
      const svc = new CoordinatorSessionsService(prismaMock, auditMock);
      const user = { userId: 'u-coord', roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-srm' } as any;

      const listRes = await svc.list(user, { status: 'UPCOMING', page: 1, limit: 12 });
      expect(listRes.college.name).toBe('SRM Institute');
      expect(listRes.summary.totalSessions).toBe(94); // 47 * 2 batches
      expect(listRes.summary.completedSessions).toBe(56); // 28 * 2 batches
      expect(listRes.items).toHaveLength(12);
      expect(listRes.pagination.total).toBe(38); // 19 upcoming * 2 batches

      const searchRes = await svc.list(user, { search: 'Agentforce overview', batchId: 'b-1' });
      expect(searchRes.items.length).toBeGreaterThanOrEqual(1);
      expect(searchRes.items[0].batchCode).toBe('SRM-CHN-B2');

      const csv = await svc.exportCsv(user, { status: 'UPCOMING', search: 'Agentforce overview' });
      expect(csv).toContain('Agentforce overview');

      const detail = await svc.updateSession(user, 'b-1', 29, { status: 'COMPLETED', title: 'Updated Data Shaping' });
      expect(prismaMock.systemSetting.upsert).toHaveBeenCalled();
      expect(auditMock.logAction).toHaveBeenCalled();
      expect(detail.roster).toHaveLength(2);
    });
  });

  describe('CoordinatorLeaderboardService (category ranking, tie-breaking, podium, search, 15/page pagination)', () => {
    it('ranks college learners dynamically across attendance/logins/points/badges, preserves ranks on search, and paginates at 15/page', async () => {
      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000);

      const students = Array.from({ length: 18 }, (_, idx) => {
        const i = idx + 1;
        return {
          id: `stu-${i}`,
          studentId: `REG-${i}`,
          fullName: i === 2 ? 'Ananya Nair' : `Learner ${String(i).padStart(2, '0')}`,
          email: i === 2 ? 'ananya.nair@srmist.edu.in' : `learner${i}@srmist.edu.in`,
          batchId: i <= 10 ? 'b-1' : 'b-2',
          status: 'ACTIVE',
          lastSuccessfulLoginAt: twoDaysAgo,
          batch: { id: i <= 10 ? 'b-1' : 'b-2', code: i <= 10 ? 'SRM-CHN-B1' : 'SRM-CHN-B2', name: 'Batch' },
          trailheadProfile: {
            trailblazerUsername: `tb${i}`,
            currentRank: i <= 5 ? 'Explorer' : 'Hiker',
            totalPoints: 6000 - i * 100,
            totalBadges: 60 - i,
            totalSuperbadges: 1,
          },
        };
      });

      const prismaMock: any = {
        college: { findUnique: vi.fn().mockResolvedValue({ id: 'col-srm', name: 'SRM Institute', code: 'SRM' }) },
        batch: {
          findMany: vi.fn().mockResolvedValue([
            { id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1' },
            { id: 'b-2', code: 'SRM-CHN-B2', name: 'Batch 2' },
          ]),
        },
        student: { findMany: vi.fn().mockResolvedValue(students) },
        loginHistory: {
          findMany: vi.fn().mockResolvedValue([
            { studentId: 'stu-5', createdAt: twoDaysAgo },
            { studentId: 'stu-5', createdAt: twoDaysAgo },
            { studentId: 'stu-5', createdAt: twoDaysAgo },
          ]),
        },
        systemSetting: {
          findMany: vi.fn().mockResolvedValue([
            { key: 'student_attendance:stu-2', value: { s1: 'Present', s2: 'Present' } },
          ]),
        },
      };

      const svc = new CoordinatorLeaderboardService(prismaMock);
      const user = { userId: 'u-coord', roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-srm' } as any;

      const attRes = await svc.getLeaderboard(user, { category: 'attendance', page: 1, limit: 15 });
      expect(attRes.topThree).toHaveLength(3);
      expect(attRes.topThree[0].fullName).toBe('Ananya Nair');
      expect(attRes.items).toHaveLength(15);
      expect(attRes.pagination.total).toBe(18);
      expect(attRes.pagination.pages).toBe(2);

      const loginRes = await svc.getLeaderboard(user, { category: 'logins' });
      expect(loginRes.topThree[0].studentId).toBe('stu-5');

      const pointsSearch = await svc.getLeaderboard(user, { category: 'points', search: 'ananya' });
      expect(pointsSearch.items).toHaveLength(1);
      expect(pointsSearch.items[0].rank).toBe(2); // preserves global rank #2

      const csv = await svc.exportCsv(user, { category: 'badges' });
      expect(csv).toContain('Ananya Nair');
    });
  });

  describe('CoordinatorTrailheadService (KPIs, 12-week weekly points, rank distribution, 12/page pagination, CSV)', () => {
    it('aggregates student Trailhead totals, computes 7-day gains & weekly points from dated badges, and paginates 12/page', async () => {
      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000);

      const students = Array.from({ length: 14 }, (_, idx) => {
        const i = idx + 1;
        return {
          id: `stu-${i}`,
          studentId: `REG-${i}`,
          fullName: i === 1 ? 'Aarav Sharma' : `Trailblazer ${i}`,
          email: i === 1 ? 'aarav@srm.edu' : `tb${i}@srm.edu`,
          batchId: 'b-1',
          batch: { id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1' },
          user: { id: `u-${i}`, trailblazerUsername: i === 1 ? 'aaravsharma426' : `tbuser${i}` },
          trailheadProfile: {
            trailblazerUsername: i === 1 ? 'aaravsharma426' : `tbuser${i}`,
            currentRank: i <= 7 ? 'Explorer' : 'Hiker',
            totalPoints: 3000 + i * 100,
            totalBadges: 20 + i,
            totalTrailsCompleted: 3,
            totalSuperbadges: i === 1 ? 1 : 0,
            lastSyncedAt: now,
            badges: i === 1 ? [{ pointsAwarded: 395, earnedAt: twoDaysAgo }] : [],
            syncLogs: [],
          },
        };
      });

      const prismaMock: any = {
        college: { findUnique: vi.fn().mockResolvedValue({ id: 'col-srm', name: 'SRM Institute', code: 'SRM' }) },
        batch: { findMany: vi.fn().mockResolvedValue([{ id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1' }]) },
        student: { findMany: vi.fn().mockResolvedValue(students) },
      };

      const svc = new CoordinatorTrailheadService(prismaMock, { logAction: vi.fn() } as any);
      const user = { userId: 'u-coord', roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-srm' } as any;

      const overview = await svc.getOverview(user, { page: 1, limit: 12 });
      expect(overview.summary.totalPoints).toBe(52500);
      expect(overview.summary.totalSuperbadges).toBe(1);
      expect(overview.weeklyPoints).toHaveLength(12);
      expect(overview.weeklyPoints[11].points).toBe(395);
      expect(overview.rankDistribution).toHaveLength(2);
      expect(overview.totalRankedStudents).toBe(14);
      expect(overview.items).toHaveLength(12);
      expect(overview.items[0].sevenDayGain).toBe(395);
      expect(overview.pagination.total).toBe(14);

      const csv = await svc.exportCsv(user, { search: 'aaravsharma426' });
      expect(csv).toContain('Aarav Sharma');
      expect(csv).toContain('aaravsharma426');
    });
  });

  describe('CoordinatorReportsService (7 CSV exports, batch filter, attendance matrix, RBAC scoping)', () => {
    it('enforces college scoping and exports all 7 coordinator CSV reports with accurate headers & data', async () => {
      const now = new Date();
      const twoDaysAgo = new Date(now.getTime() - 2 * 86_400_000);

      const mockStudents = [
        {
          id: 'stu-1',
          studentId: 'SRM001',
          fullName: 'Aarav Sharma',
          email: 'aarav@srm.edu',
          status: 'ACTIVE',
          salesforceUsername: 'aarav@cc-practice.org',
          salesforceUserId: '0051',
          verificationStatus: 'VERIFIED',
          lastSuccessfulLoginAt: twoDaysAgo,
          batchId: 'b-1',
          user: { id: 'u-1', trailblazerUsername: 'aarav545' },
          course: { id: 'c-1', code: 'MBA', name: 'MBA' },
          batch: {
            id: 'b-1',
            code: 'SRM-CHN-B1',
            name: 'Batch A',
            description: 'Morning (7-9 AM)',
            trainer: { id: 't-1', fullName: 'Karthik Raman' },
            course: { id: 'c-1', code: 'MBA', name: 'MBA' },
          },
          assignedSandbox: { id: 'sb-1', name: 'SRM Practice Org', orgId: '00D1' },
          trailheadProfile: {
            trailblazerUsername: 'aarav545',
            currentRank: 'Explorer',
            totalPoints: 3330,
            totalBadges: 26,
            totalTrailsCompleted: 3,
            totalSuperbadges: 1,
          },
        },
      ];

      const prismaMock: any = {
        college: { findUnique: vi.fn().mockResolvedValue({ id: 'col-srm', name: 'SRM Institute', code: 'SRM' }) },
        batch: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'b-1',
              code: 'SRM-CHN-B1',
              name: 'Batch A',
              description: 'Morning (7-9 AM)',
              course: { id: 'c-1', code: 'MBA', name: 'MBA' },
              trainer: { id: 't-1', fullName: 'Karthik Raman' },
            },
          ]),
        },
        student: { findMany: vi.fn().mockResolvedValue(mockStudents) },
        loginHistory: { findMany: vi.fn().mockResolvedValue([{ studentId: 'stu-1', createdAt: twoDaysAgo }]) },
        sandboxMetadataCache: { findMany: vi.fn().mockResolvedValue([]) },
        systemSetting: {
          findMany: vi.fn().mockResolvedValue([
            { key: 'student_sf_records:stu-1', value: { Lead: 39, Account: 14, Placement_Drive__c: 6 } },
            { key: 'student_attendance:stu-1', value: { '1': 'Present', '2': 'Late' } },
          ]),
        },
      };

      const auditMock: any = { logAction: vi.fn().mockResolvedValue({}) };
      const svc = new CoordinatorReportsService(prismaMock, auditMock);
      const user = { userId: 'u-coord', roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-srm' } as any;

      const overview = await svc.getOverview(user);
      expect(overview.reports).toHaveLength(7);

      const keys = [
        'student_master_list',
        'trailhead_tracking',
        'sandbox_login_activity',
        'attendance_summary',
        'attendance_matrix',
        'session_schedule',
        'salesforce_practice_org_data',
      ];
      for (const k of keys) {
        const res = await svc.exportReportCsv(user, k, k === 'attendance_matrix' ? 'b-1' : 'all');
        expect(res.fileName).toBe(`${k}.csv`);
        expect(res.csv.length).toBeGreaterThan(20);
      }

      const matrixRes = await svc.exportReportCsv(user, 'attendance_matrix', 'b-1');
      expect(matrixRes.csv).toContain('Aarav Sharma');
      expect(matrixRes.csv).toContain('Present');

      const practiceRes = await svc.exportReportCsv(user, 'salesforce_practice_org_data', 'all');
      expect(practiceRes.csv).toContain('39');
      expect(practiceRes.csv).toContain('Placement_Drive__c');

      await expect(svc.exportReportCsv(user, 'unknown_report')).rejects.toThrow(BadRequestException);
    });
  });

  describe('CoordinatorProfileService (profile details & secure bcrypt password update)', () => {
    it('returns sanitized coordinator profile without passwordHash and verifies + hashes password updates while revoking other sessions', async () => {
      const existingHash = await bcrypt.hash('OldPass123', 10);
      const updatedUsers: any[] = [];
      const revokedSessions: any[] = [];

      const prismaMock: any = {
        user: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'u-coord',
            email: 'priya.nair@srmist.edu.in',
            fullName: 'Dr. Priya Nair',
            isActive: true,
            passwordHash: existingHash,
            salesforceUsername: 'priya@cc-prod.org',
            lastLoginAt: new Date(),
            role: { code: 'COLLEGE_COORDINATOR', name: 'College Manager' },
            coordinatorProfile: {
              id: 'coord-1',
              coordinatorCode: 'CRD-SRM-01',
              fullName: 'Dr. Priya Nair',
              email: 'priya.nair@srmist.edu.in',
              mobileNumber: '+91 9584246978',
              salesforceProductionUsername: 'priya@cc-prod.org',
              collegeId: 'col-srm',
              college: { id: 'col-srm', name: 'SRM Institute of Science & Technology — Chennai Campus', code: 'SRM' },
              accessScope: { title: 'Programme Coordinator' },
              status: 'ACTIVE',
              lastLoginAt: new Date(),
              passwordUpdatedAt: null,
            },
          }),
        },
        $transaction: vi.fn().mockImplementation(async (fn: any) =>
          fn({
            user: { update: vi.fn().mockImplementation((args: any) => { updatedUsers.push(args); return {}; }) },
            coordinator: { update: vi.fn().mockResolvedValue({}) },
            studentSession: { updateMany: vi.fn().mockImplementation((args: any) => { revokedSessions.push(args); return {}; }) },
          }),
        ),
      };

      const auditMock: any = { logAction: vi.fn().mockResolvedValue({}) };
      const svc = new CoordinatorProfileService(prismaMock, auditMock);
      const user = { userId: 'u-coord', sessionId: 'sess-current', roleCode: 'COLLEGE_COORDINATOR', collegeId: 'col-srm' } as any;

      const profile = await svc.getProfile(user);
      expect(profile.fullName).toBe('Dr. Priya Nair');
      expect(profile.initials).toBe('PN');
      expect(profile.roleLabel).toBe('College Manager');
      expect(profile.title).toBe('Programme Coordinator');
      expect((profile as any).passwordHash).toBeUndefined();

      // Reject wrong current password
      await expect(
        svc.changePassword(user, {
          currentPassword: 'WrongPassword1',
          newPassword: 'NewPassword12',
          confirmNewPassword: 'NewPassword12',
        }),
      ).rejects.toThrow('Current password is incorrect.');

      // Reject mismatched confirm password
      await expect(
        svc.changePassword(user, {
          currentPassword: 'OldPass123',
          newPassword: 'NewPassword12',
          confirmNewPassword: 'Mismatch99',
        }),
      ).rejects.toThrow('Confirm password must match the new password.');

      // Valid password update succeeds, hashes password, and revokes other sessions
      const res = await svc.changePassword(user, {
        currentPassword: 'OldPass123',
        newPassword: 'NewPassword12',
        confirmNewPassword: 'NewPassword12',
      });
      expect(res.ok).toBe(true);
      expect(updatedUsers[0].data.passwordHash).not.toBe('NewPassword12');
      expect(await bcrypt.compare('NewPassword12', updatedUsers[0].data.passwordHash)).toBe(true);
      expect(revokedSessions[0].where.id.not).toBe('sess-current');
      expect(auditMock.logAction).toHaveBeenCalledWith(expect.objectContaining({ action: 'PASSWORD_CHANGED' }));
    });
  });
});
