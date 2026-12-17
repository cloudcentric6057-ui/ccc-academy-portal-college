import { LoginStatus, RoleCode } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'audit-logs',
  [
    {
      method: 'GET',
      path: '/',
      permissions: ['audit:read'],
      handler: async ({ user, query }) => {
        const { auditLogs } = getServices();
        const scopedCollege =
          user.roleCode === RoleCode.COLLEGE_COORDINATOR
            ? user.collegeId || undefined
            : query.collegeId;
        return auditLogs.findAuditLogs({
          collegeId: scopedCollege,
          sandboxOrgId: query.sandboxOrgId,
          studentId: query.studentId,
          action: query.action,
          status: query.status,
          search: query.search,
          page: query.page ? Number(query.page) : undefined,
          limit: query.limit ? Number(query.limit) : undefined,
        });
      },
    },
    {
      method: 'GET',
      path: '/logins',
      permissions: ['audit:read'],
      handler: async ({ user, query }) => {
        const { auditLogs } = getServices();
        const scopedCollege =
          user.roleCode === RoleCode.COLLEGE_COORDINATOR
            ? user.collegeId || undefined
            : query.collegeId;
        return auditLogs.findLoginHistory({
          collegeId: scopedCollege,
          studentId: query.studentId,
          salesforceOrgId: query.salesforceOrgId,
          status: query.status as LoginStatus | undefined,
          search: query.search,
          page: query.page ? Number(query.page) : undefined,
          limit: query.limit ? Number(query.limit) : undefined,
        });
      },
    },
  ],
  { defaultRoles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR] },
);
