import { RoleCode } from '@prisma/client';
import { binaryResponse } from '@/lib/http';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import {
  ConnectTrailheadDto,
  SyncTrailheadDto,
  UpdateTrailheadProfileDto,
} from '@/validators/salesforce-student.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('student', [
  // Certificates
  {
    method: 'GET',
    path: '/certificate',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { certificates } = getServices();
      return certificates.getStudentCertificateOverview(user);
    },
  },
  {
    method: 'GET',
    path: '/certificate/eligibility',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { certificates } = getServices();
      const overview = await certificates.getStudentCertificateOverview(user);
      return overview.eligibility;
    },
  },
  {
    method: 'GET',
    path: '/certificate/progress',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { certificates } = getServices();
      const overview = await certificates.getStudentCertificateOverview(user);
      return {
        attendance: overview.attendance,
        training: overview.training,
        trailhead: overview.trailhead,
        assessment: overview.assessment,
      };
    },
  },
  {
    method: 'GET',
    path: '/certificate/requirements',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { certificates } = getServices();
      const overview = await certificates.getStudentCertificateOverview(user);
      return overview.eligibility.requirements;
    },
  },
  {
    method: 'GET',
    path: '/certificate/preview',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { certificates } = getServices();
      const overview = await certificates.getStudentCertificateOverview(user);
      return {
        student: overview.student,
        certificate: overview.certificate,
        template: overview.template,
        attendance: overview.attendance,
      };
    },
  },
  {
    method: 'GET',
    path: '/certificate/status',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { certificates } = getServices();
      const overview = await certificates.getStudentCertificateOverview(user);
      return overview.certificate;
    },
  },
  {
    method: 'POST',
    path: '/certificate/request',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user, meta }) => {
      const { certificates } = getServices();
      return certificates.requestCertificate(user, meta);
    },
  },
  {
    method: 'GET',
    path: '/certificate/download',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ req, user }) => {
      const { certificates } = getServices();
      const { fileName, buffer } = await certificates.downloadCertificatePdf(user);
      return binaryResponse(req, buffer, 'application/pdf', fileName);
    },
  },

  // Trailhead
  {
    method: 'POST',
    path: '/trailhead/connect',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    dto: ConnectTrailheadDto,
    handler: async ({ user, body, meta }) => {
      const raw = body.input || body.profileUrl || body.trailblazerUsername || '';
      const { trailheadProfile } = getServices();
      return trailheadProfile.connectAccount(user, raw, meta);
    },
  },
  {
    method: 'POST',
    path: '/trailhead/verify',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    dto: ConnectTrailheadDto,
    handler: async ({ user, body }) => {
      const raw = body.input || body.profileUrl || body.trailblazerUsername || '';
      const { trailheadProfile } = getServices();
      return trailheadProfile.verifyInput(user, raw);
    },
  },
  {
    method: 'GET',
    path: '/trailhead/profile',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { trailheadProfile } = getServices();
      return trailheadProfile.getFullProfile(user);
    },
  },
  {
    method: 'PUT',
    path: '/trailhead/profile',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    dto: UpdateTrailheadProfileDto,
    handler: async ({ user, body, meta }) => {
      const { trailheadProfile } = getServices();
      return trailheadProfile.updateProfile(user, body, meta);
    },
  },
  {
    method: 'DELETE',
    path: '/trailhead/profile',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user, meta }) => {
      const { trailheadProfile } = getServices();
      return trailheadProfile.disconnectAccount(user, meta);
    },
  },
  {
    method: 'POST',
    path: '/trailhead/sync',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    dto: SyncTrailheadDto,
    handler: async ({ user, body, meta }) => {
      const { trailheadSync } = getServices();
      return trailheadSync.syncTrailheadData(user, body?.exportData, meta);
    },
  },
  {
    method: 'GET',
    path: '/trailhead/sync-status',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { trailheadSync } = getServices();
      return trailheadSync.getSyncStatus(user);
    },
  },
  {
    method: 'GET',
    path: '/trailhead/statistics',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { trailheadCerts } = getServices();
      return trailheadCerts.getStatistics(user);
    },
  },
  {
    method: 'GET',
    path: '/trailhead/badges',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user, query }) => {
      const { trailheadCerts } = getServices();
      return trailheadCerts.getBadges(user, {
        category: query.category,
        search: query.search,
      });
    },
  },
  {
    method: 'GET',
    path: '/trailhead/superbadges',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user, query }) => {
      const { trailheadCerts } = getServices();
      return trailheadCerts.getBadges(user, {
        search: query.search,
        superbadgesOnly: true,
      });
    },
  },
  {
    method: 'GET',
    path: '/trailhead/certifications',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { trailheadCerts } = getServices();
      return trailheadCerts.getCertifications(user);
    },
  },
  {
    method: 'GET',
    path: '/trailhead/skills',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { trailheadCerts } = getServices();
      return trailheadCerts.getSkills(user);
    },
  },
  {
    method: 'PATCH',
    path: '/trailhead/admin/students/:studentId',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    dto: ConnectTrailheadDto,
    handler: async ({ params, user, body, meta }) => {
      const raw = body.input || body.profileUrl || body.trailblazerUsername || '';
      const { trailheadProfile } = getServices();
      return trailheadProfile.adminConnectAccount(params.studentId, raw, user.userId, meta);
    },
  },
]);
