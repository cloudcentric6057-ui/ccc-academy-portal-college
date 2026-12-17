import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { RecordStatus, RoleCode } from '@prisma/client';
import { EncryptionService } from '../src/lib/encryption';
import { AppConfigService } from '../src/lib/env';
import { assertStudentSandboxParams, authenticateRequest } from '../src/lib/auth';
import { formatErrorResponse } from '../src/lib/http';
import { validateDto } from '../src/lib/validation';
import { CreateCollegeDto } from '../src/validators/academic.dtos';
import { AdminLoginDto } from '../src/validators/auth-admin.dtos';
import { GET as healthGet, OPTIONS as healthOptions } from '../app/api/health/route';
import { POST as authPost, GET as authGet } from '../app/api/auth/[...slug]/route';
import { SalesforceOAuthService } from '../src/services/salesforce-oauth.service';
import { SalesforceVerificationService } from '../src/services/salesforce-verification.service';
import { GET as adminGet } from '../app/api/admin/[...slug]/route';
import { GET as collegesGet, POST as collegesPost } from '../app/api/colleges/[[...slug]]/route';
import { GET as sfGet } from '../app/api/salesforce/[...slug]/route';
import { GET as publicGet, POST as publicPost } from '../app/api/public/[...slug]/route';
import { GET as coordGet } from '../app/api/coordinator/[...slug]/route';
import { GET as certGet } from '../app/api/certificates/[...slug]/route';
import { GET as coursesGet } from '../app/api/courses/[[...slug]]/route';
import { GET as batchesGet } from '../app/api/batches/[[...slug]]/route';
import { GET as trainersGet } from '../app/api/trainers/[[...slug]]/route';
import { GET as coordsGet } from '../app/api/coordinators/[[...slug]]/route';
import { GET as studentsGet } from '../app/api/students/[[...slug]]/route';
import { GET as sandboxesGet } from '../app/api/sandboxes/[[...slug]]/route';
import { GET as assignmentsGet } from '../app/api/sandbox-assignments/[[...slug]]/route';
import { GET as postmanGet } from '../app/api/postman-collections/[[...slug]]/route';
import { GET as dashboardGet } from '../app/api/dashboard/[...slug]/route';
import { GET as reportsGet } from '../app/api/reports/[...slug]/route';
import { GET as auditGet } from '../app/api/audit-logs/[[...slug]]/route';
import { GET as notifGet } from '../app/api/notifications/[[...slug]]/route';
import { GET as rolesGet } from '../app/api/roles/[[...slug]]/route';
import { GET as settingsGet } from '../app/api/settings/[[...slug]]/route';
import { GET as usersGet } from '../app/api/users/[...slug]/route';
import { GET as inquiriesGet } from '../app/api/inquiries/[[...slug]]/route';
import { GET as studentGet } from '../app/api/student/[...slug]/route';

vi.mock('../src/lib/prisma', () => {
  const prismaMock: any = {
    $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]),
    $transaction: vi.fn().mockImplementation((arg: any) =>
      Array.isArray(arg) ? Promise.all(arg) : arg(prismaMock),
    ),
    user: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn().mockResolvedValue([]), update: vi.fn() },
    studentSession: { findUnique: vi.fn(), findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0), create: vi.fn(), update: vi.fn().mockResolvedValue({}) },
    inquiry: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0), create: vi.fn() },
    publicInquiry: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0), create: vi.fn() },
    studentCertificate: { findUnique: vi.fn().mockResolvedValue(null), findFirst: vi.fn().mockResolvedValue(null) },
    studentTrailheadProfile: { findUnique: vi.fn().mockResolvedValue(null), findFirst: vi.fn().mockResolvedValue(null), findMany: vi.fn().mockResolvedValue([]) },
    loginHistory: { create: vi.fn().mockResolvedValue({}), findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
    auditLog: { create: vi.fn().mockResolvedValue({}), findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
    notification: { findMany: vi.fn().mockResolvedValue([]) },
    role: { findMany: vi.fn().mockResolvedValue([]) },
    permission: { findMany: vi.fn().mockResolvedValue([]) },
    systemSetting: { findUnique: vi.fn().mockResolvedValue(null), findMany: vi.fn().mockResolvedValue([]), upsert: vi.fn() },
    college: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn().mockResolvedValue(null),
      count: vi.fn().mockResolvedValue(0),
      create: vi.fn(),
    },
    course: { findMany: vi.fn().mockResolvedValue([]), count: vi.fn().mockResolvedValue(0) },
    batch: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
    student: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
    coordinator: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
    trainer: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
    salesforceOrg: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
    salesforceOAuthConnection: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
    salesforceSyncHistory: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) },
    studentSandboxAssignment: { findMany: vi.fn().mockResolvedValue([]) },
    postmanCollection: { findMany: vi.fn().mockResolvedValue([]) },
    $connect: vi.fn(),
  };
  return {
    prisma: prismaMock,
    getPrismaClient: () => prismaMock,
  };
});

import { prisma } from '../src/lib/prisma';

function makeNextReq(
  url: string,
  init: { method?: string; headers?: Record<string, string>; body?: any } = {},
) {
  const headers = new Headers(init.headers || {});
  if (init.body !== undefined && !headers.has('content-type')) {
    headers.set('content-type', 'application/json');
  }
  return new NextRequest(url, {
    method: init.method || 'GET',
    headers,
    ...(init.body !== undefined
      ? { body: typeof init.body === 'string' ? init.body : JSON.stringify(init.body) }
      : {}),
  });
}

describe('Next.js App Router Backend Migration Parity Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('serves /api/health GET & CORS OPTIONS preflight headers cleanly', async () => {
    const optRes = await healthOptions(
      makeNextReq('http://localhost:4000/api/health', {
        method: 'OPTIONS',
        headers: { origin: 'http://localhost:5173' },
      }),
    );
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get('access-control-allow-origin')).toBe('http://localhost:5173');
    expect(optRes.headers.get('access-control-allow-credentials')).toBe('true');

    const res = await healthGet(makeNextReq('http://localhost:4000/api/health'));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('ok');
    expect(json.runtime).toBe('nextjs-app-router');
    expect(json.database).toBe('connected');
  });

  it('enforces class-validator DTO validation with whitelist & forbidNonWhitelisted parity', async () => {
    await expect(
      validateDto(AdminLoginDto, { email: 'not-an-email', password: '123', extra: true }),
    ).rejects.toMatchObject({ status: 400 });

    const valid = await validateDto(CreateCollegeDto, {
      name: '  SRM Institute  ',
      code: 'SRM-CHN',
      email: 'priya@srmist.edu.in',
      contactNumber: '+91 9876543210',
      campusName: 'Chennai Campus',
      city: 'Chennai',
      coordinatorName: 'Dr. Priya Nair',
    });
    expect(valid.name).toBe('SRM Institute');
    expect(valid.code).toBe('SRM-CHN');
  });

  it('rejects unauthenticated requests to protected Next.js API routes with 401', async () => {
    const res = await authGet(makeNextReq('http://localhost:4000/api/auth/me'), {
      params: Promise.resolve({ slug: ['me'] }),
    });
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.message).toBe('Authentication required.');
  });

  it('enforces CSRF header parity, active session checks, RBAC roles, and StudentSandboxParamGuard', async () => {
    const encryption = new EncryptionService(new AppConfigService());
    const rawToken = 'valid-session-token-123';
    const tokenHash = encryption.hashToken(rawToken);

    (prisma.studentSession.findUnique as any).mockResolvedValue({
      id: 'sess-1',
      tokenHash,
      csrfToken: 'expected-csrf',
      roleCode: RoleCode.STUDENT,
      salesforceOrgId: 'sbx-1',
      verifiedOrgId: '00DEXPECTED1234',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 3600_000),
      user: {
        id: 'u-stu',
        email: 'aarav@srm.edu',
        fullName: 'Aarav Sharma',
        isActive: true,
        deletedAt: null,
        role: {
          code: RoleCode.STUDENT,
          permissions: [{ permission: { code: 'salesforce:explore' } }],
        },
        studentProfile: {
          id: 'stu-1',
          collegeId: 'col-1',
          assignedSandboxId: 'sbx-1',
          status: RecordStatus.ACTIVE,
          deletedAt: null,
          college: { status: RecordStatus.ACTIVE },
          assignedSandbox: { status: RecordStatus.ACTIVE },
        },
      },
    });

    // Wrong CSRF header on mutation throws 403
    await expect(
      authenticateRequest(
        makeNextReq('http://localhost:4000/api/auth/change-password', {
          method: 'POST',
          headers: {
            cookie: `ccc_portal_session=${rawToken}`,
            'x-csrf-token': 'wrong-csrf',
          },
        }),
        prisma as any,
        encryption,
      ),
    ).rejects.toMatchObject({ status: 403 });

    // Valid session context resolves cleanly
    const ctxUser = await authenticateRequest(
      makeNextReq('http://localhost:4000/api/salesforce/status', {
        headers: { cookie: `ccc_portal_session=${rawToken}` },
      }),
      prisma as any,
      encryption,
    );
    expect(ctxUser.studentId).toBe('stu-1');

    // Cross-sandbox param override blocked
    expect(() =>
      assertStudentSandboxParams(ctxUser, { sandboxId: 'other-sandbox' }, {}),
    ).toThrow(/Cross-Sandbox access denied/);

    // Student hitting /api/salesforce/overview with mismatched sandboxId gets 403
    const sfRes = await sfGet(
      makeNextReq('http://localhost:4000/api/salesforce/overview?sandboxId=other-sbx', {
        headers: { cookie: `ccc_portal_session=${rawToken}` },
      }),
      { params: Promise.resolve({ slug: ['overview'] }) },
    );
    expect(sfRes.status).toBe(403);

    // Student hitting Admin route gets 403
    const adminForbidden = await collegesGet(
      makeNextReq('http://localhost:4000/api/colleges', {
        headers: { cookie: `ccc_portal_session=${rawToken}` },
      }),
      { params: Promise.resolve({ slug: [] }) },
    );
    expect(adminForbidden.status).toBe(403);
  });

  it('allows authenticated SUPER_ADMIN to access /api/colleges and /api/admin/sessions', async () => {
    const encryption = new EncryptionService(new AppConfigService());
    const rawToken = 'admin-session-token';
    const tokenHash = encryption.hashToken(rawToken);

    (prisma.studentSession.findUnique as any).mockResolvedValue({
      id: 'sess-adm',
      tokenHash,
      csrfToken: 'admin-csrf',
      roleCode: RoleCode.SUPER_ADMIN,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 3600_000),
      user: {
        id: 'u-adm',
        email: 'superadmin@cccinfotech.com',
        fullName: 'Super Admin',
        isActive: true,
        deletedAt: null,
        role: { code: RoleCode.SUPER_ADMIN, permissions: [] },
      },
    });

    const colRes = await collegesGet(
      makeNextReq('http://localhost:4000/api/colleges', {
        headers: { cookie: `ccc_portal_session=${rawToken}` },
      }),
      { params: Promise.resolve({}) },
    );
    expect(colRes.status).toBe(200);
    const colJson = await colRes.json();
    expect(colJson.statistics).toBeDefined();

    const sessRes = await adminGet(
      makeNextReq('http://localhost:4000/api/admin/sessions?status=UPCOMING', {
        headers: { cookie: `ccc_portal_session=${rawToken}` },
      }),
      { params: Promise.resolve({ slug: ['sessions'] }) },
    );
    expect(sessRes.status).toBe(200);
    const sessJson = await sessRes.json();
    expect(sessJson.summary).toBeDefined();
    expect(sessJson.filters.modules).toHaveLength(9);

    // Invalid body returns structured 400 validation payload
    const badPost = await collegesPost(
      makeNextReq('http://localhost:4000/api/colleges', {
        method: 'POST',
        headers: {
          cookie: `ccc_portal_session=${rawToken}`,
          'x-csrf-token': 'admin-csrf',
        },
        body: { name: 'X' },
      }),
      { params: Promise.resolve({}) },
    );
    expect(badPost.status).toBe(400);
    const badJson = await badPost.json();
    expect(badJson.error).toBe('VALIDATION_ERROR');
    expect(badJson.fieldErrors).toBeDefined();
  });

  it('rejects unknown sub-routes cleanly with 404 JSON', async () => {
    const res = await authPost(
      makeNextReq('http://localhost:4000/api/auth/does-not-exist', { method: 'POST', body: {} }),
      { params: Promise.resolve({ slug: ['does-not-exist'] }) },
    );
    expect(res.status).toBe(404);
    const json = await res.json();
    expect(json.statusCode).toBe(404);
  });

  it('handles public inquiries security policy, public certificate lookup, and coordinator RBAC scoping', async () => {
    const policyRes = await publicGet(
      makeNextReq('http://localhost:4000/api/public/inquiries/security-policy'),
      { params: Promise.resolve({ slug: ['inquiries', 'security-policy'] }) },
    );
    expect(policyRes.status).toBe(200);
    const policyJson = await policyRes.json();
    expect(policyJson).toHaveProperty('captchaEnabled');

    const badInquiry = await publicPost(
      makeNextReq('http://localhost:4000/api/public/inquiries', {
        method: 'POST',
        body: { fullName: 'A', email: 'bad' },
      }),
      { params: Promise.resolve({ slug: ['inquiries'] }) },
    );
    expect(badInquiry.status).toBe(400);

    const certVerify = await certGet(
      makeNextReq('http://localhost:4000/api/certificates/verify/CCC-MISSING-1'),
      { params: Promise.resolve({ slug: ['verify', 'CCC-MISSING-1'] }) },
    );
    expect(certVerify.status).toBe(200);
    const certJson = await certVerify.json();
    expect(certJson.valid).toBe(false);
    expect(certJson.status).toBe('NOT_FOUND');

    // Non-coordinator (SUPER_ADMIN) blocked from Coordinator-only endpoint (403)
    const encryption = new EncryptionService(new AppConfigService());
    const adminToken = 'admin-token-for-coord-check';
    (prisma.studentSession.findUnique as any).mockResolvedValue({
      id: 'sess-adm-2',
      tokenHash: encryption.hashToken(adminToken),
      csrfToken: 'csrf-2',
      roleCode: RoleCode.SUPER_ADMIN,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 3600_000),
      user: {
        id: 'u-adm',
        email: 'admin@ccc.edu',
        fullName: 'Admin',
        isActive: true,
        deletedAt: null,
        role: { code: RoleCode.SUPER_ADMIN, permissions: [] },
      },
    });
    const forbiddenCoord = await coordGet(
      makeNextReq('http://localhost:4000/api/coordinator/profile', {
        headers: { cookie: `ccc_portal_session=${adminToken}` },
      }),
      { params: Promise.resolve({ slug: ['profile'] }) },
    );
    expect(forbiddenCoord.status).toBe(403);
  });

  it('exercises every domain Next.js App Router endpoint (admin, coordinator, student, and core CRUD)', async () => {
    const encryption = new EncryptionService(new AppConfigService());
    const adminToken = 'all-routes-admin-token';
    const studentToken = 'all-routes-student-token';

    (prisma.studentSession.findUnique as any).mockImplementation(async ({ where }: any) => {
      if (where?.tokenHash === encryption.hashToken(adminToken)) {
        return {
          id: 'sess-admin-all',
          tokenHash: where.tokenHash,
          csrfToken: 'csrf-admin',
          roleCode: RoleCode.SUPER_ADMIN,
          revokedAt: null,
          expiresAt: new Date(Date.now() + 3600_000),
          user: {
            id: 'u-admin-all',
            email: 'superadmin@cccinfotech.com',
            fullName: 'Super Admin',
            isActive: true,
            deletedAt: null,
            role: { code: RoleCode.SUPER_ADMIN, permissions: [] },
          },
        };
      }
      if (where?.tokenHash === encryption.hashToken(studentToken)) {
        return {
          id: 'sess-stu-all',
          tokenHash: where.tokenHash,
          csrfToken: 'csrf-stu',
          roleCode: RoleCode.STUDENT,
          salesforceOrgId: 'sbx-1',
          verifiedOrgId: '00D1234',
          revokedAt: null,
          expiresAt: new Date(Date.now() + 3600_000),
          user: {
            id: 'u-stu-all',
            email: 'student@ccc.edu',
            fullName: 'Aarav',
            isActive: true,
            deletedAt: null,
            role: { code: RoleCode.STUDENT, permissions: [] },
            studentProfile: {
              id: 'stu-1',
              collegeId: 'col-1',
              assignedSandboxId: 'sbx-1',
              status: RecordStatus.ACTIVE,
              deletedAt: null,
              college: { status: RecordStatus.ACTIVE },
              assignedSandbox: { status: RecordStatus.ACTIVE },
            },
          },
        };
      }
      return null;
    });

    (prisma.user.findUnique as any).mockResolvedValue({
      id: 'u-admin-all',
      email: 'superadmin@cccinfotech.com',
      fullName: 'Super Admin',
      role: { code: RoleCode.SUPER_ADMIN, name: 'Super Admin' },
      studentProfile: null,
      trainerProfile: null,
      coordinatorProfile: null,
    });

    const adminHdrs = { cookie: `ccc_portal_session=${adminToken}`, 'x-csrf-token': 'csrf-admin' };
    const studentHdrs = { cookie: `ccc_portal_session=${studentToken}` };

    const adminChecks = await Promise.all([
      authGet(makeNextReq('http://localhost:4000/api/auth/me', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['me'] }) }),
      coursesGet(makeNextReq('http://localhost:4000/api/courses', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      batchesGet(makeNextReq('http://localhost:4000/api/batches', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      trainersGet(makeNextReq('http://localhost:4000/api/trainers', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      coordsGet(makeNextReq('http://localhost:4000/api/coordinators', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      studentsGet(makeNextReq('http://localhost:4000/api/students', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      sandboxesGet(makeNextReq('http://localhost:4000/api/sandboxes', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      assignmentsGet(makeNextReq('http://localhost:4000/api/sandbox-assignments', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      postmanGet(makeNextReq('http://localhost:4000/api/postman-collections', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      dashboardGet(makeNextReq('http://localhost:4000/api/dashboard/admin', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['admin'] }) }),
      reportsGet(makeNextReq('http://localhost:4000/api/reports/batches', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['batches'] }) }),
      reportsGet(makeNextReq('http://localhost:4000/api/reports/export', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['export'] }) }),
      auditGet(makeNextReq('http://localhost:4000/api/audit-logs', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      auditGet(makeNextReq('http://localhost:4000/api/audit-logs/logins', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['logins'] }) }),
      notifGet(makeNextReq('http://localhost:4000/api/notifications', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      rolesGet(makeNextReq('http://localhost:4000/api/roles', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      settingsGet(makeNextReq('http://localhost:4000/api/settings', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      usersGet(makeNextReq('http://localhost:4000/api/users/admins', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['admins'] }) }),
      inquiriesGet(makeNextReq('http://localhost:4000/api/inquiries', { headers: adminHdrs }), { params: Promise.resolve({}) }),
      adminGet(makeNextReq('http://localhost:4000/api/admin/leaderboard', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['leaderboard'] }) }),
      adminGet(makeNextReq('http://localhost:4000/api/admin/trailhead', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['trailhead'] }) }),
      adminGet(makeNextReq('http://localhost:4000/api/admin/reports/overview', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['reports', 'overview'] }) }),
      adminGet(makeNextReq('http://localhost:4000/api/admin/salesforce/monitoring', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['salesforce', 'monitoring'] }) }),
      adminGet(makeNextReq('http://localhost:4000/api/admin/students', { headers: adminHdrs }), { params: Promise.resolve({ slug: ['students'] }) }),
    ]);

    for (const r of adminChecks) {
      expect(r.status).toBe(200);
    }

    const logoutRes = await authPost(
      makeNextReq('http://localhost:4000/api/auth/logout', { method: 'POST', headers: adminHdrs }),
      { params: Promise.resolve({ slug: ['logout'] }) },
    );
    expect(logoutRes.status).toBe(200);

    const trailheadStats = await studentGet(
      makeNextReq('http://localhost:4000/api/student/trailhead/statistics', { headers: studentHdrs }),
      { params: Promise.resolve({ slug: ['trailhead', 'statistics'] }) },
    );
    expect(trailheadStats.status).toBe(200);
  });

  it('auto-generates Salesforce OAuth tokens on expiry without refresh_token and heals verification status', async () => {
    const enc = new EncryptionService(new AppConfigService());
    const clientSecretEnc = enc.encrypt('sf-client-secret');
    const expiredConn: any = {
      id: 'conn-1',
      userId: 'u-stu-1',
      salesforceOrgId: 'sbx-1',
      salesforceUserId: '0051U000002XNmxQAG',
      salesforceUsername: 'pradip@cloudcentric.in.coep1',
      accessTokenEnc: enc.encrypt('old-expired-token'),
      refreshTokenEnc: null,
      instanceUrl: 'https://cloudcentric--coep1.sandbox.my.salesforce.com',
      expiresAt: new Date(Date.now() - 120_000),
      isRevoked: false,
      connectionStatus: 'VERIFIED',
    };

    const studentRecord: any = {
      id: 'stu-3',
      userId: 'u-stu-1',
      studentId: 'STU2026003',
      fullName: 'Chandra Kant Gangwar',
      status: RecordStatus.ACTIVE,
      verificationStatus: 'VERIFIED',
      salesforceUsername: 'pradip@cloudcentric.in.coep1',
      salesforceUserId: '0051U000002XNmxQAG',
      salesforceOrganizationId: '00D0100000SlVORAAA',
      salesforceEmail: 'pradip@cloudcentric.in',
      assignedSandboxId: 'sbx-1',
      user: { id: 'u-stu-1', isActive: true },
      assignments: [{ salesforceOrgId: 'sbx-1', isActive: true }],
      assignedSandbox: {
        id: 'sbx-1',
        name: 'Sandbox 02',
        orgId: '00D0100000SlVORAAA',
        orgKind: 'SANDBOX',
        sandboxType: 'DEVELOPER',
        status: RecordStatus.ACTIVE,
        loginUrl: 'https://test.salesforce.com',
        instanceUrl: 'https://cloudcentric--coep1.sandbox.my.salesforce.com',
        configuration: {
          oauthClientId: 'sf-cid',
          oauthClientSecretEnc: clientSecretEnc,
          scopes: 'api openid',
        },
      },
    };

    const mockPrisma: any = {
      student: {
        findFirst: vi.fn().mockImplementation(async () => ({ ...studentRecord })),
        update: vi.fn().mockImplementation(async ({ data }: any) => {
          Object.assign(studentRecord, data);
          return studentRecord;
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      user: { update: vi.fn().mockResolvedValue({}) },
      studentSession: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
      invitation: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) },
      salesforceOAuthConnection: {
        findUnique: vi.fn().mockImplementation(async () => ({ ...expiredConn })),
        upsert: vi.fn().mockImplementation(async ({ update }: any) => {
          Object.assign(expiredConn, update);
          return expiredConn;
        }),
      },
      metadataSyncHistory: { findFirst: vi.fn().mockResolvedValue(null) },
      $transaction: vi.fn().mockImplementation(async (fn: any) => fn(mockPrisma)),
    };

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: any) => {
      const url = String(input);
      if (url.includes('/services/oauth2/token')) {
        return new Response(
          JSON.stringify({
            access_token: 'fresh-auto-token-123',
            instance_url: 'https://cloudcentric--coep1.sandbox.my.salesforce.com',
            expires_in: 7200,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('/services/oauth2/userinfo')) {
        return new Response(
          JSON.stringify({
            user_id: '0051U000002XNmxQAG',
            organization_id: '00D0100000SlVORAAA',
            preferred_username: 'pradip@cloudcentric.in.coep1',
            email: 'pradip@cloudcentric.in',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('{}', { status: 404 });
    });

    try {
      const sfOAuth = new SalesforceOAuthService(mockPrisma, enc);
      const authUrl = new URL(
        sfOAuth.buildAuthorizationUrl({
          loginUrl: 'https://test.salesforce.com',
          clientId: 'sf-cid',
          callbackUrl: 'http://localhost:4000/callback',
          scopes: 'api openid',
          state: 'st1',
          codeChallenge: 'cc1',
        }),
      );
      expect(authUrl.searchParams.get('scope')).toContain('refresh_token');

      const verSvc = new SalesforceVerificationService(mockPrisma, sfOAuth);
      const status = await verSvc.resolveForStudent('stu-3');
      expect(status.verified).toBe(true);
      expect(status.status).toBe('VERIFIED');
      expect(enc.decrypt(expiredConn.accessTokenEnc)).toBe('fresh-auto-token-123');
      expect(expiredConn.expiresAt.getTime()).toBeGreaterThan(Date.now() + 3600_000);
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('maps missing schema (P2021) and Prisma initialization errors to safe 503 diagnostics without leaking credentials', async () => {
    const req = makeNextReq('http://localhost:4000/api/auth/admin/login', { method: 'POST' });

    const missingTableErr = Object.assign(new Error('The table `public.users` does not exist in the current database.'), {
      code: 'P2021',
    });
    const resSchema = formatErrorResponse(req, missingTableErr);
    expect(resSchema.status).toBe(503);
    const bodySchema = await resSchema.json();
    expect(bodySchema.error).toBe('DATABASE_SCHEMA_MISSING');
    expect(bodySchema.message).toContain('prisma migrate deploy');

    const initErr = Object.assign(
      new Error("Can't reach database server at `db.example.com`:`5432`"),
      { name: 'PrismaClientInitializationError', errorCode: 'P1001' },
    );
    const resInit = formatErrorResponse(req, initErr);
    expect(resInit.status).toBe(503);
    const bodyInit = await resInit.json();
    expect(bodyInit.error).toBe('DATABASE_UNAVAILABLE');
    expect(JSON.stringify(bodyInit)).not.toContain('postgres://');
  });
});
