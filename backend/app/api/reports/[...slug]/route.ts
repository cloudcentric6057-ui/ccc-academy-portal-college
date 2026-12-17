import { RoleCode } from '@prisma/client';
import { csvResponse } from '@/lib/http';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'reports',
  [
    {
      method: 'GET',
      path: '/batches',
      permissions: ['reports:read'],
      handler: async ({ user, query }) => {
        const { reports } = getServices();
        return reports.batchSummary(user, query.collegeId);
      },
    },
    {
      method: 'GET',
      path: '/export',
      permissions: ['reports:read'],
      handler: async ({ req, user, query }) => {
        const { reports } = getServices();
        const type = (query.type as 'students' | 'batches' | 'assignments' | 'logins') || 'students';
        const csv = await reports.exportReportCsv(type, user, {
          collegeId: query.collegeId,
          batchId: query.batchId,
        });
        return csvResponse(
          req,
          csv,
          `${type}-report-${new Date().toISOString().slice(0, 10)}.csv`,
        );
      },
    },
  ],
  {
    defaultRoles: [
      RoleCode.SUPER_ADMIN,
      RoleCode.ADMIN,
      RoleCode.COLLEGE_COORDINATOR,
      RoleCode.TRAINER,
    ],
  },
);
