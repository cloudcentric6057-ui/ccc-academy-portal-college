import {
  InvitationStatus,
  OrgKind,
  PrismaClient,
  RecordStatus,
  RoleCode,
  SandboxType,
  VerificationStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const seedDbUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
const prisma = new PrismaClient(
  seedDbUrl ? { datasources: { db: { url: seedDbUrl } } } : undefined,
);

function deriveEncryptionKey(): Buffer {
  const rawKey = process.env.ENCRYPTION_KEY || '';
  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    return Buffer.from(rawKey, 'hex');
  }
  if (rawKey.length >= 32) {
    return crypto.createHash('sha256').update(rawKey).digest();
  }
  return crypto.createHash('sha256').update('ccc-academy-portal-dev-fallback-key').digest();
}

function encryptSecret(plaintext: string): string {
  const key = deriveEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

const ROLES: Array<{ code: RoleCode; name: string; description: string }> = [
  {
    code: RoleCode.SUPER_ADMIN,
    name: 'Super Admin',
    description: 'Full access to all colleges, users, sandboxes, assignments, and system configurations.',
  },
  {
    code: RoleCode.ADMIN,
    name: 'Admin',
    description: 'Manage colleges, students, trainers, coordinators, batches, sandboxes, and assignments.',
  },
  {
    code: RoleCode.COLLEGE_COORDINATOR,
    name: 'College Coordinator',
    description: 'Access assigned college students, batches, trainers, and college reports.',
  },
  {
    code: RoleCode.TRAINER,
    name: 'Trainer',
    description: 'Access assigned batches, students, activity, and batch reports.',
  },
  {
    code: RoleCode.STUDENT,
    name: 'Student',
    description: 'Access only assigned Salesforce Sandbox org data, objects, records, and metadata.',
  },
];

const PERMISSIONS: Array<{ code: string; module: string; description: string }> = [
  { code: 'dashboard:admin', module: 'dashboard', description: 'View admin dashboard analytics' },
  { code: 'dashboard:coordinator', module: 'dashboard', description: 'View coordinator dashboard' },
  { code: 'dashboard:trainer', module: 'dashboard', description: 'View trainer dashboard' },
  { code: 'dashboard:student', module: 'dashboard', description: 'View student dashboard' },
  { code: 'colleges:read', module: 'colleges', description: 'View colleges' },
  { code: 'colleges:write', module: 'colleges', description: 'Create, update, and toggle colleges' },
  { code: 'colleges:delete', module: 'colleges', description: 'Delete colleges' },
  { code: 'courses:read', module: 'courses', description: 'View courses/departments' },
  { code: 'courses:write', module: 'courses', description: 'Manage courses/departments' },
  { code: 'students:read', module: 'students', description: 'View students' },
  { code: 'students:write', module: 'students', description: 'Create, update, import, and toggle students' },
  { code: 'students:delete', module: 'students', description: 'Delete students' },
  { code: 'trainers:read', module: 'trainers', description: 'View trainers' },
  { code: 'trainers:write', module: 'trainers', description: 'Manage trainers' },
  { code: 'coordinators:read', module: 'coordinators', description: 'View coordinators' },
  { code: 'coordinators:write', module: 'coordinators', description: 'Manage coordinators' },
  { code: 'batches:read', module: 'batches', description: 'View batches' },
  { code: 'batches:write', module: 'batches', description: 'Manage batches' },
  { code: 'sandboxes:read', module: 'sandboxes', description: 'View Salesforce org configurations' },
  { code: 'sandboxes:write', module: 'sandboxes', description: 'Manage Salesforce org configurations' },
  { code: 'postman:read', module: 'postman', description: 'View Postman collections and endpoints' },
  { code: 'postman:write', module: 'postman', description: 'Upload and manage Postman collections' },
  { code: 'assignments:read', module: 'assignments', description: 'View sandbox assignments' },
  { code: 'assignments:write', module: 'assignments', description: 'Assign and revoke student sandboxes' },
  { code: 'salesforce:explore', module: 'salesforce', description: 'Explore assigned Salesforce Sandbox data & metadata' },
  { code: 'reports:read', module: 'reports', description: 'View and export portal reports' },
  { code: 'audit:read', module: 'audit', description: 'View audit logs and login history' },
  { code: 'settings:manage', module: 'settings', description: 'Manage system settings and RBAC' },
];

const ROLE_PERMISSION_MAP: Record<RoleCode, string[]> = {
  SUPER_ADMIN: PERMISSIONS.map((p) => p.code),
  ADMIN: PERMISSIONS.filter((p) => p.code !== 'settings:manage').map((p) => p.code),
  COLLEGE_COORDINATOR: [
    'dashboard:coordinator',
    'colleges:read',
    'courses:read',
    'students:read',
    'students:write',
    'trainers:read',
    'batches:read',
    'batches:write',
    'assignments:read',
    'reports:read',
  ],
  TRAINER: [
    'dashboard:trainer',
    'courses:read',
    'students:read',
    'batches:read',
    'assignments:read',
    'reports:read',
  ],
  STUDENT: ['dashboard:student', 'salesforce:explore'],
};

async function main() {
  console.log('Seeding CloudCentric Multi-Sandbox Portal...');

  const roleRecords: Record<string, string> = {};
  for (const r of ROLES) {
    const role = await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description },
      create: r,
    });
    roleRecords[r.code] = role.id;
  }

  const permRecords: Record<string, string> = {};
  const existingPerms = await prisma.permission.findMany({
    select: { id: true, code: true, module: true, description: true },
  });
  const permByCode = new Map(existingPerms.map((p) => [p.code, p]));
  const missingPerms = PERMISSIONS.filter((p) => !permByCode.has(p.code));
  if (missingPerms.length > 0) {
    await prisma.permission.createMany({ data: missingPerms, skipDuplicates: true });
  }
  const allPerms = await prisma.permission.findMany({ select: { id: true, code: true } });
  for (const p of allPerms) {
    permRecords[p.code] = p.id;
  }

  const rolePermRows: Array<{ roleId: string; permissionId: string }> = [];
  for (const [roleCode, permCodes] of Object.entries(ROLE_PERMISSION_MAP)) {
    const roleId = roleRecords[roleCode];
    for (const code of permCodes) {
      if (roleId && permRecords[code]) {
        rolePermRows.push({ roleId, permissionId: permRecords[code] });
      }
    }
  }
  if (rolePermRows.length > 0) {
    await prisma.rolePermission.createMany({ data: rolePermRows, skipDuplicates: true });
  }

  const superAdminEmail = process.env.SEED_SUPER_ADMIN_EMAIL || 'superadmin@cccinfotech.com';
  const superAdminPassword = process.env.SEED_SUPER_ADMIN_PASSWORD || 'ChangeMe!SuperAdmin123';
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@cccinfotech.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe!Admin123';

  await prisma.user.upsert({
    where: { email: superAdminEmail },
    update: {},
    create: {
      email: superAdminEmail,
      fullName: 'Portal Super Administrator',
      passwordHash: await bcrypt.hash(superAdminPassword, 12),
      roleId: roleRecords[RoleCode.SUPER_ADMIN],
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      email: adminEmail,
      fullName: 'Programme Administrator',
      passwordHash: await bcrypt.hash(adminPassword, 12),
      roleId: roleRecords[RoleCode.ADMIN],
      isActive: true,
    },
  });

  const defaultSettings = [
    {
      key: 'inactive_college_login_policy',
      value: { rejectInactiveCollege: true, message: 'Your college is currently inactive. Contact your administrator.' },
      description: 'Controls whether students/coordinators of an inactive college may sign in.',
    },
    {
      key: 'session_policy',
      value: { ttlHours: 12, revokeOnSandboxReassign: true, singleActiveSessionPerStudent: false },
      description: 'Portal session lifetime and automatic revocation policy.',
    },
    {
      key: 'cross_college_assignment_policy',
      value: { allowCrossCollegeSandboxAssignment: false },
      description: 'Prevents assigning a college-scoped Sandbox to a student in another college.',
    },
    {
      key: 'default_salesforce_api_version',
      value: { version: 'v66.0' },
      description: 'Default Salesforce REST/Tooling API version when creating new org configurations.',
    },
  ];

  for (const s of defaultSettings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: {},
      create: s,
    });
  }

  // 1. Seed Colleges
  const coep = await prisma.college.upsert({
    where: { code: 'COEP' },
    update: {},
    create: {
      name: 'COEP Technological University',
      code: 'COEP',
      email: 'tpo@coep.ac.in',
      contactNumber: '+91-20-25507000',
      address: 'Wellesley Road, Shivajinagar, Pune, Maharashtra 411005',
      coordinatorName: 'Dr. Sneha Kulkarni',
      status: RecordStatus.ACTIVE,
    },
  });

  const srm = await prisma.college.upsert({
    where: { code: 'SRM' },
    update: {},
    create: {
      name: 'SRM Institute of Science & Technology',
      code: 'SRM',
      email: 'placement@srmist.edu.in',
      contactNumber: '+91-44-27417000',
      address: 'SRM Nagar, Kattankulathur, Chengalpattu, Tamil Nadu 603203',
      coordinatorName: 'Prof. Rajeshwari Iyer',
      status: RecordStatus.ACTIVE,
    },
  });

  // 2. Seed Courses / Departments
  const coepAdminCourse = await prisma.course.upsert({
    where: { collegeId_code: { collegeId: coep.id, code: 'SF-ADM' } },
    update: {},
    create: {
      collegeId: coep.id,
      name: 'Salesforce Administrator & App Builder',
      code: 'SF-ADM',
      description: 'Core Salesforce Data Modeling, Security, Automation, and Lightning App Builder track.',
      status: RecordStatus.ACTIVE,
    },
  });

  const coepDevCourse = await prisma.course.upsert({
    where: { collegeId_code: { collegeId: coep.id, code: 'SF-DEV' } },
    update: {},
    create: {
      collegeId: coep.id,
      name: 'Salesforce Platform Developer I',
      code: 'SF-DEV',
      description: 'Apex Classes, Triggers, SOQL/SOSL, Asynchronous Apex, Aura & Lightning Web Components.',
      status: RecordStatus.ACTIVE,
    },
  });

  const srmAdminCourse = await prisma.course.upsert({
    where: { collegeId_code: { collegeId: srm.id, code: 'SF-ADM' } },
    update: {},
    create: {
      collegeId: srm.id,
      name: 'Salesforce CRM & Administration',
      code: 'SF-ADM',
      description: 'Salesforce Administration, Flows, Reports & Dashboards.',
      status: RecordStatus.ACTIVE,
    },
  });

  // 3. Seed Salesforce Production & Sandbox Orgs (placeholders until Admin sets live Connected App credentials)
  const callbackUrl = process.env.SEED_OAUTH_CALLBACK_URL || 'http://localhost:4000/api/auth/salesforce/callback';
  const prodOrg = await prisma.salesforceOrg.upsert({
    where: { orgId: process.env.SEED_SF_PROD_ORG_ID || '00D000000000001AAA' },
    update: {},
    create: {
      name: 'CloudCentric Production Org',
      orgId: process.env.SEED_SF_PROD_ORG_ID || '00D000000000001AAA',
      instanceUrl: process.env.SEED_SF_PROD_INSTANCE_URL || 'https://cloudcentric-prod.my.salesforce.com',
      loginUrl: process.env.SEED_SF_PROD_LOGIN_URL || 'https://login.salesforce.com',
      orgKind: OrgKind.PRODUCTION,
      sandboxType: SandboxType.PRODUCTION,
      status: RecordStatus.ACTIVE,
      description: 'Production Salesforce org used for Trainer & Coordinator OAuth PKCE authentication.',
      configuration: {
        create: {
          oauthClientId: process.env.SEED_SF_PROD_CLIENT_ID || 'CONFIGURE_PROD_CONNECTED_APP_CLIENT_ID',
          oauthClientSecretEnc: encryptSecret(
            process.env.SEED_SF_PROD_CLIENT_SECRET || 'CONFIGURE_PROD_CONNECTED_APP_SECRET',
          ),
          apiVersion: 'v66.0',
          callbackUrl,
          scopes: 'api refresh_token openid profile email',
        },
      },
      apiConfig: { create: {} },
    },
  });

  const sandbox01 = await prisma.salesforceOrg.upsert({
    where: { orgId: process.env.SEED_SF_SBX1_ORG_ID || '00D000000000101AAA' },
    update: {},
    create: {
      name: 'Sandbox 01',
      orgId: process.env.SEED_SF_SBX1_ORG_ID || '00D000000000101AAA',
      instanceUrl: process.env.SEED_SF_SBX1_INSTANCE_URL || 'https://cloudcentric--coep2.sandbox.my.salesforce.com',
      loginUrl: process.env.SEED_SF_SBX1_LOGIN_URL || 'https://test.salesforce.com',
      orgKind: OrgKind.SANDBOX,
      sandboxType: SandboxType.DEVELOPER,
      status: RecordStatus.ACTIVE,
      capacity: 40,
      collegeId: coep.id,
      description: 'COEP Batch Sandbox 01 environment (update Org ID & Connected App credentials in Admin UI).',
      configuration: {
        create: {
          oauthClientId: process.env.SEED_SF_SBX1_CLIENT_ID || 'CONFIGURE_SANDBOX_01_CLIENT_ID',
          oauthClientSecretEnc: encryptSecret(
            process.env.SEED_SF_SBX1_CLIENT_SECRET || 'CONFIGURE_SANDBOX_01_SECRET',
          ),
          apiVersion: 'v66.0',
          callbackUrl,
          scopes: 'api refresh_token openid profile email',
        },
      },
      apiConfig: { create: {} },
    },
  });

  const sandbox02 = await prisma.salesforceOrg.upsert({
    where: { orgId: process.env.SEED_SF_SBX2_ORG_ID || '00D000000000102AAA' },
    update: {},
    create: {
      name: 'Sandbox 02',
      orgId: process.env.SEED_SF_SBX2_ORG_ID || '00D000000000102AAA',
      instanceUrl: process.env.SEED_SF_SBX2_INSTANCE_URL || 'https://cloudcentric--srm1.sandbox.my.salesforce.com',
      loginUrl: process.env.SEED_SF_SBX2_LOGIN_URL || 'https://test.salesforce.com',
      orgKind: OrgKind.SANDBOX,
      sandboxType: SandboxType.DEVELOPER,
      status: RecordStatus.ACTIVE,
      capacity: 40,
      collegeId: srm.id,
      description: 'SRM Batch Sandbox 02 environment.',
      configuration: {
        create: {
          oauthClientId: process.env.SEED_SF_SBX2_CLIENT_ID || 'CONFIGURE_SANDBOX_02_CLIENT_ID',
          oauthClientSecretEnc: encryptSecret(
            process.env.SEED_SF_SBX2_CLIENT_SECRET || 'CONFIGURE_SANDBOX_02_SECRET',
          ),
          apiVersion: 'v66.0',
          callbackUrl,
          scopes: 'api refresh_token openid profile email',
        },
      },
      apiConfig: { create: {} },
    },
  });

  // 4. Seed Trainers (Portal Password + Production OAuth accounts)
  const defaultStaffPwHash = await bcrypt.hash(process.env.SEED_STAFF_PASSWORD || 'ChangeMe!Staff123', 12);

  const trainerUser1 = await prisma.user.upsert({
    where: { email: 'arjun.mehta@cccinfotech.com' },
    update: {},
    create: {
      email: 'arjun.mehta@cccinfotech.com',
      fullName: 'Arjun Mehta',
      passwordHash: defaultStaffPwHash,
      roleId: roleRecords[RoleCode.TRAINER],
      salesforceUsername: 'arjun.mehta@cloudcentric.prod',
      isActive: true,
    },
  });
  if (!trainerUser1.passwordHash) {
    await prisma.user.update({ where: { id: trainerUser1.id }, data: { passwordHash: defaultStaffPwHash } });
  }

  const trainer1 = await prisma.trainer.upsert({
    where: { trainerId: 'TRN-2026-001' },
    update: {},
    create: {
      trainerId: 'TRN-2026-001',
      userId: trainerUser1.id,
      fullName: 'Arjun Mehta',
      email: 'arjun.mehta@cccinfotech.com',
      mobileNumber: '+91-9820011223',
      salesforceProductionUsername: 'arjun.mehta@cloudcentric.prod',
      collegeId: coep.id,
      status: RecordStatus.ACTIVE,
      passwordUpdatedAt: new Date(),
    },
  });

  const trainerUser2 = await prisma.user.upsert({
    where: { email: 'neha.verma@cccinfotech.com' },
    update: {},
    create: {
      email: 'neha.verma@cccinfotech.com',
      fullName: 'Neha Verma',
      passwordHash: defaultStaffPwHash,
      roleId: roleRecords[RoleCode.TRAINER],
      salesforceUsername: 'neha.verma@cloudcentric.prod',
      isActive: true,
    },
  });
  if (!trainerUser2.passwordHash) {
    await prisma.user.update({ where: { id: trainerUser2.id }, data: { passwordHash: defaultStaffPwHash } });
  }

  const trainer2 = await prisma.trainer.upsert({
    where: { trainerId: 'TRN-2026-002' },
    update: {},
    create: {
      trainerId: 'TRN-2026-002',
      userId: trainerUser2.id,
      fullName: 'Neha Verma',
      email: 'neha.verma@cccinfotech.com',
      mobileNumber: '+91-9820044556',
      salesforceProductionUsername: 'neha.verma@cloudcentric.prod',
      collegeId: srm.id,
      status: RecordStatus.ACTIVE,
      passwordUpdatedAt: new Date(),
    },
  });

  // 5. Seed Coordinators (Portal Password + Production OAuth accounts)
  const coordUser1 = await prisma.user.upsert({
    where: { email: 'sneha.kulkarni@coep.ac.in' },
    update: {},
    create: {
      email: 'sneha.kulkarni@coep.ac.in',
      fullName: 'Dr. Sneha Kulkarni',
      passwordHash: defaultStaffPwHash,
      roleId: roleRecords[RoleCode.COLLEGE_COORDINATOR],
      salesforceUsername: 'sneha.kulkarni@cloudcentric.prod',
      isActive: true,
    },
  });
  if (!coordUser1.passwordHash) {
    await prisma.user.update({ where: { id: coordUser1.id }, data: { passwordHash: defaultStaffPwHash } });
  }

  await prisma.coordinator.upsert({
    where: { coordinatorCode: 'CRD-COEP-01' },
    update: {},
    create: {
      coordinatorCode: 'CRD-COEP-01',
      userId: coordUser1.id,
      fullName: 'Dr. Sneha Kulkarni',
      email: 'sneha.kulkarni@coep.ac.in',
      mobileNumber: '+91-9823012345',
      salesforceProductionUsername: 'sneha.kulkarni@cloudcentric.prod',
      collegeId: coep.id,
      status: RecordStatus.ACTIVE,
      passwordUpdatedAt: new Date(),
    },
  });

  const coordUser2 = await prisma.user.upsert({
    where: { email: 'rajeshwari.iyer@srmist.edu.in' },
    update: {},
    create: {
      email: 'rajeshwari.iyer@srmist.edu.in',
      fullName: 'Prof. Rajeshwari Iyer',
      passwordHash: defaultStaffPwHash,
      roleId: roleRecords[RoleCode.COLLEGE_COORDINATOR],
      salesforceUsername: 'rajeshwari.iyer@cloudcentric.prod',
      isActive: true,
    },
  });
  if (!coordUser2.passwordHash) {
    await prisma.user.update({ where: { id: coordUser2.id }, data: { passwordHash: defaultStaffPwHash } });
  }

  await prisma.coordinator.upsert({
    where: { coordinatorCode: 'CRD-SRM-01' },
    update: {},
    create: {
      coordinatorCode: 'CRD-SRM-01',
      userId: coordUser2.id,
      fullName: 'Prof. Rajeshwari Iyer',
      email: 'rajeshwari.iyer@srmist.edu.in',
      mobileNumber: '+91-9840012345',
      salesforceProductionUsername: 'rajeshwari.iyer@cloudcentric.prod',
      collegeId: srm.id,
      status: RecordStatus.ACTIVE,
      passwordUpdatedAt: new Date(),
    },
  });

  // 6. Seed Batches
  const coepBatch = await prisma.batch.upsert({
    where: { code: 'COEP-SF-2026-B1' },
    update: {},
    create: {
      name: 'COEP Salesforce Batch 01',
      code: 'COEP-SF-2026-B1',
      collegeId: coep.id,
      courseId: coepDevCourse.id,
      trainerId: trainer1.id,
      sandboxOrgId: sandbox01.id,
      startDate: new Date('2026-08-01T00:00:00Z'),
      endDate: new Date('2026-12-31T00:00:00Z'),
      status: RecordStatus.ACTIVE,
      description: 'COEP cohort assigned to Sandbox 01.',
    },
  });

  const srmBatch = await prisma.batch.upsert({
    where: { code: 'SRM-SF-2026-B1' },
    update: {},
    create: {
      name: 'SRM Salesforce Batch 01',
      code: 'SRM-SF-2026-B1',
      collegeId: srm.id,
      courseId: srmAdminCourse.id,
      trainerId: trainer2.id,
      sandboxOrgId: sandbox02.id,
      startDate: new Date('2026-08-15T00:00:00Z'),
      endDate: new Date('2026-12-31T00:00:00Z'),
      status: RecordStatus.ACTIVE,
      description: 'SRM cohort assigned to Sandbox 02.',
    },
  });

  // Keep reference to coepAdminCourse so unused variable warning cannot occur
  void coepAdminCourse;

  // 7. Seed Initial Students (Portal password hashed separately — NEVER storing Salesforce passwords)
  const adminActor = await prisma.user.findUnique({ where: { email: adminEmail } });
  const studentPortalPassword = process.env.SEED_STUDENT_PORTAL_PASSWORD || 'ChangeMe!Student123';
  const studentPasswordHash = await bcrypt.hash(studentPortalPassword, 12);

  const seedStudents = [
    {
      studentId: 'STU2026001',
      fullName: 'Pradip Rajput',
      email: 'rohit.m@cccinfotech.com',
      mobileNumber: '+91-9800000001',
      collegeId: coep.id,
      courseId: coepDevCourse.id,
      batchId: coepBatch.id,
      trainerId: trainer1.id,
      sandbox: sandbox01,
      salesforceUsername: 'pradip@cloudcentric.in.coep2',
      salesforceEmail: 'rohit.m@cccinfotech.com',
    },
    {
      studentId: 'STU2026002',
      fullName: 'Ananya Deshmukh',
      email: 'ananya.deshmukh@coep.ac.in',
      mobileNumber: '+91-9800000002',
      collegeId: coep.id,
      courseId: coepDevCourse.id,
      batchId: coepBatch.id,
      trainerId: trainer1.id,
      sandbox: sandbox01,
      salesforceUsername: 'ananya.d@cloudcentric.in.coep2',
      salesforceEmail: 'ananya.deshmukh@coep.ac.in',
    },
    {
      studentId: 'STU2026003',
      fullName: 'Karthik Subramanian',
      email: 'karthik.s@srmist.edu.in',
      mobileNumber: '+91-9800000003',
      collegeId: srm.id,
      courseId: srmAdminCourse.id,
      batchId: srmBatch.id,
      trainerId: trainer2.id,
      sandbox: sandbox02,
      salesforceUsername: 'karthik.s@cloudcentric.in.srm1',
      salesforceEmail: 'karthik.s@srmist.edu.in',
    },
  ];

  for (const s of seedStudents) {
    const existingStudent = await prisma.student.findFirst({
      where: {
        OR: [
          { studentId: s.studentId },
          { email: s.email },
          { salesforceUsername: s.salesforceUsername },
        ],
      },
      include: { user: true },
    });
    if (existingStudent) {
      if (existingStudent.user && !existingStudent.user.passwordHash) {
        await prisma.user.update({
          where: { id: existingStudent.userId },
          data: { passwordHash: studentPasswordHash },
        });
      }
      continue;
    }

    const existingUser = await prisma.user.findUnique({ where: { email: s.email } });
    const u = existingUser
      ? await prisma.user.update({
          where: { id: existingUser.id },
          data: existingUser.passwordHash ? {} : { passwordHash: studentPasswordHash },
        })
      : await prisma.user.create({
          data: {
            email: s.email,
            fullName: s.fullName,
            passwordHash: studentPasswordHash,
            roleId: roleRecords[RoleCode.STUDENT],
            salesforceUsername: s.salesforceUsername,
            isActive: true,
          },
        });

    const st = await prisma.student.create({
      data: {
        studentId: s.studentId,
        userId: u.id,
        fullName: s.fullName,
        email: s.email,
        mobileNumber: s.mobileNumber,
        collegeId: s.collegeId,
        courseId: s.courseId,
        batchId: s.batchId,
        trainerId: s.trainerId,
        salesforceUsername: s.salesforceUsername,
        salesforceEmail: s.salesforceEmail,
        salesforceOrganizationId: s.sandbox.orgId,
        assignedSandboxId: s.sandbox.id,
        salesforceSandboxName: s.sandbox.name,
        verificationStatus: VerificationStatus.INVITED,
        status: RecordStatus.ACTIVE,
      },
    });

    await prisma.studentSandboxAssignment.create({
      data: {
        studentId: st.id,
        salesforceOrgId: s.sandbox.id,
        collegeId: s.collegeId,
        batchId: s.batchId,
        assignedById: adminActor?.id || null,
        isActive: true,
      },
    });

    await prisma.invitation.create({
      data: {
        studentId: st.id,
        email: s.email,
        token: crypto.randomBytes(24).toString('hex'),
        status: InvitationStatus.SENT,
        expiresAt: new Date(Date.now() + 7 * 86400_000),
        createdById: adminActor?.id || null,
      },
    });
  }

  // 8. Seed Reference Postman Collection (redacted — never storing raw client_secret) if present
  const postmanPath = path.resolve('C:/salesforce/postman/CCC .postman_collection.json');
  if (fs.existsSync(postmanPath)) {
    const existingCollection = await prisma.postmanCollection.findFirst({
      where: { salesforceOrgId: sandbox01.id },
    });
    if (!existingCollection) {
      try {
        const raw = JSON.parse(fs.readFileSync(postmanPath, 'utf8'));
        const sanitize = (node: any): any => {
          if (Array.isArray(node)) return node.map(sanitize);
          if (node && typeof node === 'object') {
            const out: Record<string, any> = {};
            for (const [k, v] of Object.entries(node)) {
              if (/secret|password|token|authorization|apikey/i.test(k) && typeof v === 'string') {
                out[k] = v.startsWith('{{') ? v : '[REDACTED]';
              } else if (k === 'raw' && typeof v === 'string') {
                out[k] = v.replace(/([?&](?:client_secret|password|refresh_token|access_token)=)[^&]+/gi, '$1[REDACTED]');
              } else if (
                k === 'value' &&
                typeof node.key === 'string' &&
                /secret|password|token|authorization|apikey/i.test(node.key) &&
                typeof v === 'string'
              ) {
                out[k] = v.startsWith('{{') ? v : '[REDACTED]';
              } else {
                out[k] = sanitize(v);
              }
            }
            return out;
          }
          return node;
        };

        const sanitized = sanitize(raw);
        const items: any[] = Array.isArray(sanitized.item) ? sanitized.item : [];
        const endpoints = items
          .filter((i) => i?.request)
          .map((i) => {
            const rawUrl = String(typeof i.request.url === 'string' ? i.request.url : i.request.url?.raw || '');
            return {
              name: String(i.name || 'Request'),
              folder: 'Root',
              category: 'Salesforce API Reference',
              method: String(i.request.method || 'GET').toUpperCase(),
              rawUrl,
              path: rawUrl.replace(/^\{\{[^}]+\}\}/, '').split('?')[0],
            };
          });

        const col = await prisma.postmanCollection.create({
          data: {
            salesforceOrgId: sandbox01.id,
            name: String(raw?.info?.name || 'CCC Reference Collection').trim(),
            postmanId: raw?.info?._postman_id || null,
            schemaUrl: raw?.info?.schema || null,
            description: 'Reference Salesforce REST & Tooling API endpoints (credentials redacted).',
            createdById: adminActor?.id || null,
          },
        });

        const ver = await prisma.postmanCollectionVersion.create({
          data: {
            collectionId: col.id,
            versionNumber: 1,
            fileName: 'CCC .postman_collection.json',
            rawSanitized: sanitized,
            endpoints,
            endpointCount: endpoints.length,
            uploadedById: adminActor?.id || null,
            notes: 'Seeded sanitized reference Postman collection.',
          },
        });

        await prisma.postmanCollection.update({
          where: { id: col.id },
          data: { activeVersionId: ver.id },
        });
      } catch {
        // Ignore malformed external collection file during seed
      }
    }
  }

  console.log(
    `Seed completed: colleges (2), courses (3), orgs (prod=${prodOrg.name}, sandboxes=${sandbox01.name}, ${sandbox02.name}), trainers (2), coordinators (2), batches (2), students (3).`,
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
