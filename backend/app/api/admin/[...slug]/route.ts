import { RecordStatus, RoleCode, VerificationStatus } from '@prisma/client';
import { BadRequestException } from '@/lib/errors';
import { csvResponse } from '@/lib/http';
import { createModuleRouter, UploadedFilePayload } from '@/lib/router';
import { getServices } from '@/repositories/container';
import { CreateAdminSessionDto, UpdateSessionDto } from '@/validators/academic.dtos';
import {
  BulkSyncDto,
  CreateStudentDto,
  RefreshTrailheadDto,
  RejectReasonDto,
  StudentCertificateStatusDto,
  StudentCertificationDto,
  SyncStudentsSalesforceDto,
  UpdateStudentDto,
  UpsertRequirementDto,
  UpsertTemplateDto,
} from '@/validators/salesforce-student.dtos';
import type { MonitoringConnectionStatus } from '@/services/admin-salesforce.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function assertCsvOrXlsx(file?: UploadedFilePayload) {
  if (!file) throw new BadRequestException('Please attach a .csv or .xlsx file.');
  if (file.size > 5 * 1024 * 1024) {
    throw new BadRequestException('File size exceeds 5 MB limit.');
  }
  const name = (file.originalname || '').toLowerCase();
  if (!name.endsWith('.csv') && !name.endsWith('.xlsx')) {
    throw new BadRequestException('Only .csv or .xlsx files are supported.');
  }
}

const ADMIN_ONLY = [RoleCode.SUPER_ADMIN, RoleCode.ADMIN];
const ADMIN_AND_TRAINER = [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.TRAINER];
const SESSION_STAFF = [
  RoleCode.SUPER_ADMIN,
  RoleCode.ADMIN,
  RoleCode.COLLEGE_COORDINATOR,
  RoleCode.TRAINER,
];

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('admin', [
  // Leaderboard
  {
    method: 'GET',
    path: '/leaderboard',
    roles: ADMIN_ONLY,
    handler: async ({ query }) =>
      getServices().adminLeaderboard.getLeaderboard({
        category: query.category,
        collegeId: query.collegeId,
        batchId: query.batchId,
        search: query.search,
        page: query.page ? Number(query.page) : 1,
        limit: query.limit ? Number(query.limit) : 15,
      }),
  },
  {
    method: 'GET',
    path: '/leaderboard/export-csv',
    roles: ADMIN_ONLY,
    handler: async ({ req, query }) => {
      const csv = await getServices().adminLeaderboard.exportCsv({
        category: query.category,
        collegeId: query.collegeId,
        batchId: query.batchId,
        search: query.search,
      });
      return csvResponse(req, csv, 'admin-leaderboard.csv');
    },
  },

  // Trailhead
  {
    method: 'GET',
    path: '/trailhead',
    roles: ADMIN_ONLY,
    handler: async ({ query }) =>
      getServices().adminTrailhead.getOverview({
        collegeId: query.collegeId,
        batchId: query.batchId,
        rank: query.rank,
        search: query.search,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
        page: query.page ? Number(query.page) : 1,
        limit: query.limit ? Number(query.limit) : 12,
      }),
  },
  {
    method: 'GET',
    path: '/trailhead/export-csv',
    roles: ADMIN_ONLY,
    handler: async ({ req, query }) => {
      const csv = await getServices().adminTrailhead.exportCsv({
        collegeId: query.collegeId,
        batchId: query.batchId,
        rank: query.rank,
        search: query.search,
      });
      return csvResponse(req, csv, 'admin-trailhead-profiles.csv');
    },
  },
  {
    method: 'POST',
    path: '/trailhead/refresh',
    roles: ADMIN_ONLY,
    dto: RefreshTrailheadDto,
    handler: async ({ user, body, meta }) =>
      getServices().adminTrailhead.refreshFromSalesforce(
        user,
        { collegeId: body?.collegeId, batchId: body?.batchId },
        meta,
      ),
  },

  // Reports
  {
    method: 'GET',
    path: '/reports/overview',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, query }) =>
      getServices().coordinatorReports.getAdminOverview(user, {
        collegeId: query.collegeId,
        batchId: query.batchId,
      }),
  },
  {
    method: 'GET',
    path: '/reports/export/:reportKey',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ req, user, params, query, meta }) => {
      const { fileName, csv } = await getServices().coordinatorReports.exportAdminReportCsv(
        user,
        params.reportKey,
        { collegeId: query.collegeId, batchId: query.batchId },
        meta,
      );
      return csvResponse(req, csv, fileName);
    },
  },

  // Batches / Sessions Management
  {
    method: 'GET',
    path: '/sessions',
    roles: SESSION_STAFF,
    handler: async ({ user, query }) =>
      getServices().adminSessions.list(user, {
        page: query.page ? Number(query.page) : 1,
        limit: query.limit ? Number(query.limit) : 12,
        collegeId: query.collegeId,
        batchId: query.batchId,
        status: query.status,
        moduleCode: query.moduleCode,
        date: query.date,
        search: query.search,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
      }),
  },
  {
    method: 'GET',
    path: '/sessions/export-csv',
    roles: SESSION_STAFF,
    handler: async ({ req, user, query }) => {
      const csv = await getServices().adminSessions.exportCsv(user, {
        collegeId: query.collegeId,
        batchId: query.batchId,
        status: query.status,
        moduleCode: query.moduleCode,
        date: query.date,
        search: query.search,
      });
      return csvResponse(req, csv, 'admin-sessions.csv');
    },
  },
  {
    method: 'POST',
    path: '/sessions',
    roles: SESSION_STAFF,
    dto: CreateAdminSessionDto,
    handler: async ({ user, body, meta }) =>
      getServices().adminSessions.createSession(user, body, meta),
  },
  {
    method: 'GET',
    path: '/sessions/:batchId/:sessionNumber',
    roles: SESSION_STAFF,
    handler: async ({ user, params }) =>
      getServices().adminSessions.getSessionDetail(
        user,
        params.batchId,
        Number(params.sessionNumber),
      ),
  },
  {
    method: 'PUT',
    path: '/sessions/:batchId/:sessionNumber',
    roles: SESSION_STAFF,
    dto: UpdateSessionDto,
    handler: async ({ user, params, body, meta }) =>
      getServices().adminSessions.updateSession(
        user,
        params.batchId,
        Number(params.sessionNumber),
        body || {},
        meta,
      ),
  },

  // Admin Students Management (static routes before :id)
  {
    method: 'GET',
    path: '/students',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, query }) =>
      getServices().coordinatorStudents.list(user, {
        page: query.page ? Number(query.page) : 1,
        limit: query.limit ? Number(query.limit) : 12,
        collegeId: query.collegeId,
        batchId: query.batchId,
        search: query.search,
        salesforceCertified: query.salesforceCertified,
        certificateDownloaded: query.certificateDownloaded,
        programme: query.programme,
        sortBy: query.sortBy,
        sortOrder: query.sortOrder,
      }),
  },
  {
    method: 'GET',
    path: '/students/statistics',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, query }) =>
      getServices().coordinatorStudents.getStatistics(user, query.batchId, query.collegeId),
  },
  {
    method: 'GET',
    path: '/students/filters',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, query }) =>
      getServices().coordinatorStudents.getFilters(user, query.collegeId),
  },
  {
    method: 'GET',
    path: '/students/template-csv',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ req }) => {
      const csv = getServices().coordinatorStudents.getCsvTemplate();
      return csvResponse(req, csv, 'student-import-template.csv');
    },
  },
  {
    method: 'GET',
    path: '/students/export-csv',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ req, user, query }) => {
      const csv = await getServices().coordinatorStudents.exportCsv(user, {
        collegeId: query.collegeId,
        batchId: query.batchId,
        search: query.search,
        salesforceCertified: query.salesforceCertified,
        certificateDownloaded: query.certificateDownloaded,
        programme: query.programme,
      });
      return csvResponse(req, csv, 'admin-students.csv');
    },
  },
  {
    method: 'POST',
    path: '/students/import-csv',
    roles: ADMIN_AND_TRAINER,
    multipart: true,
    handler: async ({ user, file, body, meta }) => {
      assertCsvOrXlsx(file);
      const previewOnly = String(body?.previewOnly || '').toLowerCase() === 'true';
      return getServices().coordinatorStudents.importCsv(
        user,
        file as any,
        {
          collegeId: body?.collegeId || undefined,
          batchId: body?.batchId || undefined,
          courseId: body?.courseId || undefined,
          assignedSandboxId: body?.assignedSandboxId || undefined,
          previewOnly,
        },
        meta,
      );
    },
  },
  {
    method: 'POST',
    path: '/students/sync-salesforce',
    roles: ADMIN_AND_TRAINER,
    dto: SyncStudentsSalesforceDto,
    handler: async ({ user, body, meta }) =>
      getServices().coordinatorStudents.syncWithSalesforce(user, body || {}, meta),
  },
  {
    method: 'GET',
    path: '/students/:id/profile',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params }) =>
      getServices().coordinatorStudentDetails.getProfile(user, params.id),
  },
  {
    method: 'GET',
    path: '/students/:id/statistics',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params }) =>
      getServices().coordinatorStudentDetails.getStatistics(user, params.id),
  },
  {
    method: 'GET',
    path: '/students/:id/trailhead',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params }) =>
      getServices().coordinatorStudentDetails.getTrailhead(user, params.id),
  },
  {
    method: 'GET',
    path: '/students/:id/sandbox-activity',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params }) =>
      getServices().coordinatorStudentDetails.getSandboxActivity(user, params.id),
  },
  {
    method: 'GET',
    path: '/students/:id/trailhead-trend',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params }) =>
      getServices().coordinatorStudentDetails.getTrailheadTrend(user, params.id),
  },
  {
    method: 'GET',
    path: '/students/:id/salesforce-records',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params }) =>
      getServices().coordinatorStudentDetails.getSalesforceRecords(user, params.id),
  },
  {
    method: 'GET',
    path: '/students/:id/salesforce-metadata',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params, query }) =>
      getServices().coordinatorStudentDetails.getSalesforceMetadata(
        user,
        params.id,
        query.moduleKey,
      ),
  },
  {
    method: 'GET',
    path: '/students/:id/attendance',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params, query }) =>
      getServices().coordinatorStudentDetails.getAttendance(user, params.id, query.limit),
  },
  {
    method: 'POST',
    path: '/students/:id/sync-salesforce',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params, meta }) =>
      getServices().coordinatorStudentDetails.syncStudentSalesforce(user, params.id, meta),
  },
  {
    method: 'PUT',
    path: '/students/:id/certification',
    roles: ADMIN_AND_TRAINER,
    dto: StudentCertificationDto,
    handler: async ({ user, params, body, meta }) =>
      getServices().coordinatorStudentDetails.updateCertificationStatus(
        user,
        params.id,
        body.certified,
        meta,
      ),
  },
  {
    method: 'PUT',
    path: '/students/:id/certificate-status',
    roles: ADMIN_AND_TRAINER,
    dto: StudentCertificateStatusDto,
    handler: async ({ user, params, body, meta }) =>
      getServices().coordinatorStudentDetails.updateCertificateDownloadStatus(
        user,
        params.id,
        body.downloaded,
        meta,
      ),
  },
  {
    method: 'GET',
    path: '/students/:id',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params }) =>
      getServices().coordinatorStudents.findOne(user, params.id),
  },
  {
    method: 'POST',
    path: '/students',
    roles: ADMIN_AND_TRAINER,
    dto: CreateStudentDto,
    handler: async ({ user, body, meta }) =>
      getServices().coordinatorStudents.create(user, body, meta),
  },
  {
    method: 'PUT',
    path: '/students/:id',
    roles: ADMIN_AND_TRAINER,
    dto: UpdateStudentDto,
    handler: async ({ user, params, body, meta }) =>
      getServices().coordinatorStudents.update(user, params.id, body, meta),
  },
  {
    method: 'DELETE',
    path: '/students/:id',
    roles: ADMIN_AND_TRAINER,
    handler: async ({ user, params, meta }) =>
      getServices().coordinatorStudents.remove(user, params.id, meta),
  },

  // Admin Salesforce Monitoring & Sandbox Inspector
  {
    method: 'GET',
    path: '/salesforce/monitoring',
    roles: ADMIN_ONLY,
    handler: async ({ query }) =>
      getServices().adminSalesforce.getMonitoringList({
        search: query.search,
        collegeId: query.collegeId,
        batchId: query.batchId,
        trainerId: query.trainerId,
        sandboxId: query.sandboxId,
        connectionStatus: query.connectionStatus as MonitoringConnectionStatus | undefined,
        loginStatus: query.loginStatus as VerificationStatus | undefined,
        accountStatus: query.accountStatus as RecordStatus | undefined,
        sortBy: query.sortBy,
        sortDir: query.sortDir as 'ASC' | 'DESC' | undefined,
        page: query.page ? Number(query.page) : undefined,
        limit: query.limit ? Number(query.limit) : undefined,
      }),
  },
  {
    method: 'GET',
    path: '/salesforce/comparison',
    roles: ADMIN_ONLY,
    handler: async ({ query }) =>
      getServices().adminSalesforce.getComparisonOverview({
        collegeId: query.collegeId,
        batchId: query.batchId,
        trainerId: query.trainerId,
        studentId: query.studentId,
        sandboxId: query.sandboxId,
        connectionStatus: query.connectionStatus as MonitoringConnectionStatus | undefined,
      }),
  },
  {
    method: 'GET',
    path: '/salesforce/students/:studentId/overview',
    roles: ADMIN_ONLY,
    handler: async ({ user, params, query }) =>
      getServices().adminSalesforce.getStudentSandboxDashboard(
        user,
        params.studentId,
        query.refresh === 'true' || query.refresh === '1',
      ),
  },
  {
    method: 'POST',
    path: '/salesforce/students/:studentId/sync',
    roles: ADMIN_ONLY,
    handler: async ({ user, params }) =>
      getServices().adminSalesforce.syncSingleSandbox(user, {
        studentId: params.studentId,
        triggerMode: 'ADMIN_SINGLE',
      }),
  },
  {
    method: 'POST',
    path: '/salesforce/students/:studentId/renew-token',
    roles: ADMIN_ONLY,
    handler: async ({ params }) => {
      const { sfOAuth, sfVerification } = getServices();
      const tokenResult = await sfOAuth.ensureStudentAccessToken(params.studentId, { forceRenew: true });
      const verification = await sfVerification.resolveForStudent(params.studentId);
      return {
        renewed: tokenResult.renewed,
        method: tokenResult.method,
        expiresAt: tokenResult.expiresAt,
        verification,
      };
    },
  },
  {
    method: 'GET',
    path: '/salesforce/students/:studentId/objects/:apiName',
    roles: ADMIN_ONLY,
    handler: async ({ user, params, query }) => {
      const { adminSalesforce, sfApi } = getServices();
      const force = query.refresh === 'true' || query.refresh === '1';
      const ctx = await adminSalesforce.resolveTargetContext(user, {
        studentId: params.studentId,
        refresh: force,
      });
      return sfApi.describeObject(user, params.apiName, force, ctx);
    },
  },
  {
    method: 'GET',
    path: '/salesforce/students/:studentId/objects',
    roles: ADMIN_ONLY,
    handler: async ({ user, params, query }) => {
      const { adminSalesforce, sfApi } = getServices();
      const force = query.refresh === 'true' || query.refresh === '1';
      const ctx = await adminSalesforce.resolveTargetContext(user, {
        studentId: params.studentId,
        refresh: force,
      });
      return sfApi.listObjects(
        user,
        query.search,
        (query.type as 'all' | 'standard' | 'custom') || 'all',
        {
          sortBy: query.sortBy as 'name' | 'label' | 'custom' | undefined,
          sortDir: query.sortDir as 'ASC' | 'DESC' | undefined,
          page: query.page ? Number(query.page) : undefined,
          limit: query.limit ? Number(query.limit) : undefined,
          refresh: force,
        },
        ctx,
      );
    },
  },
  {
    method: 'GET',
    path: '/salesforce/students/:studentId/records/:apiName/export',
    roles: ADMIN_ONLY,
    handler: async ({ req, user, params, query }) => {
      const { adminSalesforce, sfApi } = getServices();
      const ctx = await adminSalesforce.resolveTargetContext(user, {
        studentId: params.studentId,
        refresh: true,
      });
      const result = await sfApi.exportRecordsCsv(
        user,
        params.apiName,
        {
          search: query.search,
          filterField: query.filterField,
          filterValue: query.filterValue,
          sortBy: query.sortBy,
          sortDir: query.sortDir as 'ASC' | 'DESC' | undefined,
        },
        ctx,
      );
      return csvResponse(req, result.csv, result.filename);
    },
  },
  {
    method: 'GET',
    path: '/salesforce/students/:studentId/records/:apiName/:recordId',
    roles: ADMIN_ONLY,
    handler: async ({ user, params }) => {
      const { adminSalesforce, sfApi } = getServices();
      const ctx = await adminSalesforce.resolveTargetContext(user, {
        studentId: params.studentId,
        refresh: true,
      });
      return sfApi.getRecordDetail(user, params.apiName, params.recordId, ctx);
    },
  },
  {
    method: 'GET',
    path: '/salesforce/students/:studentId/records/:apiName',
    roles: ADMIN_ONLY,
    handler: async ({ user, params, query }) => {
      const { adminSalesforce, sfApi } = getServices();
      const ctx = await adminSalesforce.resolveTargetContext(user, {
        studentId: params.studentId,
        refresh: true,
      });
      return sfApi.queryRecords(
        user,
        params.apiName,
        {
          search: query.search,
          filterField: query.filterField,
          filterValue: query.filterValue,
          sortBy: query.sortBy,
          sortDir: query.sortDir as 'ASC' | 'DESC' | undefined,
          page: query.page ? Number(query.page) : undefined,
          limit: query.limit ? Number(query.limit) : undefined,
        },
        ctx,
      );
    },
  },
  {
    method: 'GET',
    path: '/salesforce/students/:studentId/metadata/apex-classes/:recordId',
    roles: ADMIN_ONLY,
    handler: async ({ user, params }) => {
      const { adminSalesforce, sfApi } = getServices();
      const ctx = await adminSalesforce.resolveTargetContext(user, {
        studentId: params.studentId,
        refresh: true,
      });
      return sfApi.getApexClassDetail(user, params.recordId, ctx);
    },
  },
  {
    method: 'GET',
    path: '/salesforce/students/:studentId/metadata/validation-rules/:recordId',
    roles: ADMIN_ONLY,
    handler: async ({ user, params }) => {
      const { adminSalesforce, sfApi } = getServices();
      const ctx = await adminSalesforce.resolveTargetContext(user, {
        studentId: params.studentId,
        refresh: true,
      });
      return sfApi.getValidationRuleDetail(user, params.recordId, ctx);
    },
  },
  {
    method: 'GET',
    path: '/salesforce/students/:studentId/metadata/:module',
    roles: ADMIN_ONLY,
    handler: async ({ user, params, query }) =>
      getServices().adminSalesforce.fetchMetadataModule(
        user,
        { studentId: params.studentId },
        params.module,
        {
          refresh: query.refresh === 'true' || query.refresh === '1',
          sobjectType: query.sobjectType,
        },
      ),
  },
  {
    method: 'POST',
    path: '/salesforce/sandboxes/:sandboxId/sync',
    roles: ADMIN_ONLY,
    handler: async ({ user, params }) =>
      getServices().adminSalesforce.syncSingleSandbox(user, {
        sandboxId: params.sandboxId,
        triggerMode: 'ADMIN_SINGLE',
      }),
  },
  {
    method: 'POST',
    path: '/salesforce/sync-all',
    roles: ADMIN_ONLY,
    statusCode: 202,
    dto: BulkSyncDto,
    handler: async ({ user, body }) =>
      getServices().adminSalesforce.enqueueBulkSyncJob(user, body?.sandboxIds),
  },
  {
    method: 'GET',
    path: '/salesforce/sync-jobs',
    roles: ADMIN_ONLY,
    handler: async ({ query }) =>
      getServices().adminSalesforce.listSyncJobsAndHistory({
        sandboxId: query.sandboxId,
        studentId: query.studentId,
        status: query.status,
      }),
  },
  {
    method: 'POST',
    path: '/salesforce/sync-history/:syncId/retry',
    roles: ADMIN_ONLY,
    handler: async ({ user, params }) =>
      getServices().adminSalesforce.retrySyncHistory(user, params.syncId),
  },

  // Admin Certificates Management
  {
    method: 'POST',
    path: '/certificates/students/:studentId/approve',
    roles: ADMIN_ONLY,
    handler: async ({ params, user, meta }) =>
      getServices().certificates.adminApproveAndIssue(params.studentId, user.userId, meta),
  },
  {
    method: 'POST',
    path: '/certificates/students/:studentId/reject',
    roles: ADMIN_ONLY,
    dto: RejectReasonDto,
    handler: async ({ params, body, user, meta }) =>
      getServices().certificates.adminReject(
        params.studentId,
        body.reason || '',
        user.userId,
        meta,
      ),
  },
  {
    method: 'POST',
    path: '/certificates/:certificateId/revoke',
    roles: ADMIN_ONLY,
    dto: RejectReasonDto,
    handler: async ({ params, body, user, meta }) =>
      getServices().certificates.adminRevoke(
        params.certificateId,
        body.reason || '',
        user.userId,
        meta,
      ),
  },
  {
    method: 'PUT',
    path: '/certificates/templates',
    roles: ADMIN_ONLY,
    dto: UpsertTemplateDto,
    handler: async ({ body }) => getServices().certificates.adminUpsertTemplate(body),
  },
  {
    method: 'PUT',
    path: '/certificates/requirements',
    roles: ADMIN_ONLY,
    dto: UpsertRequirementDto,
    handler: async ({ body }) => getServices().certificates.adminUpsertRequirement(body),
  },
]);
