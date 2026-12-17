import { RoleCode } from '@prisma/client';
import { BadRequestException } from '@/lib/errors';
import { csvResponse } from '@/lib/http';
import { createModuleRouter, UploadedFilePayload } from '@/lib/router';
import { getServices } from '@/repositories/container';
import {
  CoordinatorChangePasswordDto,
  UpdateSessionDto,
} from '@/validators/academic.dtos';
import {
  CreateStudentDto,
  RefreshTrailheadDto,
  StudentCertificateStatusDto,
  StudentCertificationDto,
  SyncStudentsSalesforceDto,
  UpdateStudentDto,
} from '@/validators/salesforce-student.dtos';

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

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'coordinator',
  [
    // Profile
    {
      method: 'GET',
      path: '/profile',
      handler: async ({ user }) => {
        const { coordinatorProfile } = getServices();
        return coordinatorProfile.getProfile(user);
      },
    },
    {
      method: 'PUT',
      path: '/profile/password',
      dto: CoordinatorChangePasswordDto,
      handler: async ({ user, body, meta }) => {
        const { coordinatorProfile } = getServices();
        return coordinatorProfile.changePassword(user, body, meta);
      },
    },

    // Dashboard
    {
      method: 'GET',
      path: '/dashboard/overview',
      handler: async ({ user }) => getServices().coordinatorDashboard.getOverview(user),
    },
    {
      method: 'GET',
      path: '/dashboard/student-activity',
      handler: async ({ user }) => getServices().coordinatorDashboard.getStudentActivity(user),
    },
    {
      method: 'GET',
      path: '/dashboard/leaderboard',
      handler: async ({ user }) => getServices().coordinatorDashboard.getLeaderboard(user),
    },
    {
      method: 'GET',
      path: '/dashboard/trailhead',
      handler: async ({ user }) => getServices().coordinatorDashboard.getTrailhead(user),
    },
    {
      method: 'GET',
      path: '/dashboard/batches',
      handler: async ({ user }) => getServices().coordinatorDashboard.getBatches(user),
    },
    {
      method: 'GET',
      path: '/dashboard/upcoming-sessions',
      handler: async ({ user }) => getServices().coordinatorDashboard.getUpcomingSessions(user),
    },
    {
      method: 'GET',
      path: '/dashboard/students-attention',
      handler: async ({ user }) => getServices().coordinatorDashboard.getStudentsAttention(user),
    },
    {
      method: 'GET',
      path: '/dashboard/curriculum-progress',
      handler: async ({ user }) => getServices().coordinatorDashboard.getCurriculumProgress(user),
    },

    // Students (static routes first)
    {
      method: 'GET',
      path: '/students',
      handler: async ({ user, query }) =>
        getServices().coordinatorStudents.list(user, {
          page: query.page ? Number(query.page) : 1,
          limit: query.limit ? Number(query.limit) : 12,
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
      handler: async ({ user, query }) =>
        getServices().coordinatorStudents.getStatistics(user, query.batchId),
    },
    {
      method: 'GET',
      path: '/students/filters',
      handler: async ({ user }) => getServices().coordinatorStudents.getFilters(user),
    },
    {
      method: 'GET',
      path: '/students/template-csv',
      handler: async ({ req }) => {
        const csv = getServices().coordinatorStudents.getCsvTemplate();
        return csvResponse(req, csv, 'student-import-template.csv');
      },
    },
    {
      method: 'GET',
      path: '/students/export-csv',
      handler: async ({ req, user, query }) => {
        const csv = await getServices().coordinatorStudents.exportCsv(user, {
          batchId: query.batchId,
          search: query.search,
          salesforceCertified: query.salesforceCertified,
          certificateDownloaded: query.certificateDownloaded,
          programme: query.programme,
        });
        return csvResponse(req, csv, 'coordinator-students.csv');
      },
    },
    {
      method: 'POST',
      path: '/students/import-csv',
      multipart: true,
      handler: async ({ user, file, body, meta }) => {
        assertCsvOrXlsx(file);
        const previewOnly = String(body?.previewOnly || '').toLowerCase() === 'true';
        return getServices().coordinatorStudents.importCsv(
          user,
          file as any,
          {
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
      dto: SyncStudentsSalesforceDto,
      handler: async ({ user, body, meta }) =>
        getServices().coordinatorStudents.syncWithSalesforce(user, body || {}, meta),
    },
    {
      method: 'GET',
      path: '/students/:id/profile',
      handler: async ({ user, params }) =>
        getServices().coordinatorStudentDetails.getProfile(user, params.id),
    },
    {
      method: 'GET',
      path: '/students/:id/statistics',
      handler: async ({ user, params }) =>
        getServices().coordinatorStudentDetails.getStatistics(user, params.id),
    },
    {
      method: 'GET',
      path: '/students/:id/trailhead',
      handler: async ({ user, params }) =>
        getServices().coordinatorStudentDetails.getTrailhead(user, params.id),
    },
    {
      method: 'GET',
      path: '/students/:id/sandbox-activity',
      handler: async ({ user, params }) =>
        getServices().coordinatorStudentDetails.getSandboxActivity(user, params.id),
    },
    {
      method: 'GET',
      path: '/students/:id/trailhead-trend',
      handler: async ({ user, params }) =>
        getServices().coordinatorStudentDetails.getTrailheadTrend(user, params.id),
    },
    {
      method: 'GET',
      path: '/students/:id/salesforce-records',
      handler: async ({ user, params }) =>
        getServices().coordinatorStudentDetails.getSalesforceRecords(user, params.id),
    },
    {
      method: 'GET',
      path: '/students/:id/salesforce-metadata',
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
      handler: async ({ user, params, query }) =>
        getServices().coordinatorStudentDetails.getAttendance(user, params.id, query.limit),
    },
    {
      method: 'POST',
      path: '/students/:id/sync-salesforce',
      handler: async ({ user, params, meta }) =>
        getServices().coordinatorStudentDetails.syncStudentSalesforce(user, params.id, meta),
    },
    {
      method: 'PUT',
      path: '/students/:id/certification',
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
      handler: async ({ user, params }) =>
        getServices().coordinatorStudents.findOne(user, params.id),
    },
    {
      method: 'POST',
      path: '/students',
      dto: CreateStudentDto,
      handler: async ({ user, body, meta }) =>
        getServices().coordinatorStudents.create(user, body, meta),
    },
    {
      method: 'PUT',
      path: '/students/:id',
      dto: UpdateStudentDto,
      handler: async ({ user, params, body, meta }) =>
        getServices().coordinatorStudents.update(user, params.id, body, meta),
    },
    {
      method: 'DELETE',
      path: '/students/:id',
      handler: async ({ user, params, meta }) =>
        getServices().coordinatorStudents.remove(user, params.id, meta),
    },

    // Sessions
    {
      method: 'GET',
      path: '/sessions',
      handler: async ({ user, query }) =>
        getServices().coordinatorSessions.list(user, {
          page: query.page ? Number(query.page) : 1,
          limit: query.limit ? Number(query.limit) : 12,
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
      handler: async ({ req, user, query }) => {
        const csv = await getServices().coordinatorSessions.exportCsv(user, {
          batchId: query.batchId,
          status: query.status,
          moduleCode: query.moduleCode,
          date: query.date,
          search: query.search,
        });
        return csvResponse(req, csv, 'coordinator-sessions.csv');
      },
    },
    {
      method: 'GET',
      path: '/sessions/:batchId/:sessionNumber',
      handler: async ({ user, params }) =>
        getServices().coordinatorSessions.getSessionDetail(
          user,
          params.batchId,
          Number(params.sessionNumber),
        ),
    },
    {
      method: 'PUT',
      path: '/sessions/:batchId/:sessionNumber',
      dto: UpdateSessionDto,
      handler: async ({ user, params, body, meta }) =>
        getServices().coordinatorSessions.updateSession(
          user,
          params.batchId,
          Number(params.sessionNumber),
          body || {},
          meta,
        ),
    },

    // Leaderboard
    {
      method: 'GET',
      path: '/leaderboard',
      handler: async ({ user, query }) =>
        getServices().coordinatorLeaderboard.getLeaderboard(user, {
          category: query.category,
          batchId: query.batchId,
          search: query.search,
          page: query.page ? Number(query.page) : 1,
          limit: query.limit ? Number(query.limit) : 15,
        }),
    },
    {
      method: 'GET',
      path: '/leaderboard/export-csv',
      handler: async ({ req, user, query }) => {
        const csv = await getServices().coordinatorLeaderboard.exportCsv(user, {
          category: query.category,
          batchId: query.batchId,
          search: query.search,
        });
        return csvResponse(req, csv, 'coordinator-leaderboard.csv');
      },
    },

    // Trailhead
    {
      method: 'GET',
      path: '/trailhead',
      handler: async ({ user, query }) =>
        getServices().coordinatorTrailhead.getOverview(user, {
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
      handler: async ({ req, user, query }) => {
        const csv = await getServices().coordinatorTrailhead.exportCsv(user, {
          batchId: query.batchId,
          rank: query.rank,
          search: query.search,
        });
        return csvResponse(req, csv, 'coordinator-trailhead-profiles.csv');
      },
    },
    {
      method: 'POST',
      path: '/trailhead/refresh',
      dto: RefreshTrailheadDto,
      handler: async ({ user, body, meta }) =>
        getServices().coordinatorTrailhead.refreshFromSalesforce(user, body?.batchId, meta),
    },

    // Reports
    {
      method: 'GET',
      path: '/reports/overview',
      handler: async ({ user, query }) =>
        getServices().coordinatorReports.getOverview(user, query.batchId),
    },
    {
      method: 'GET',
      path: '/reports/export/:reportKey',
      handler: async ({ req, user, params, query, meta }) => {
        const { fileName, csv } = await getServices().coordinatorReports.exportReportCsv(
          user,
          params.reportKey,
          query.batchId,
          meta,
        );
        return csvResponse(req, csv, fileName);
      },
    },
  ],
  { defaultRoles: [RoleCode.COLLEGE_COORDINATOR] },
);
