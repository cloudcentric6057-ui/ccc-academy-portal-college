import { RoleCode } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import {
  AssignBatchSandboxDto,
  AssignStudentSandboxDto,
  RevokeAssignmentDto,
} from '@/validators/salesforce-student.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'sandbox-assignments',
  [
    {
      method: 'GET',
      path: '/',
      permissions: ['assignments:read'],
      handler: async ({ user, query }) => {
        const { sandboxAssignments } = getServices();
        const scopedCollege =
          user.roleCode === RoleCode.COLLEGE_COORDINATOR
            ? user.collegeId || undefined
            : query.collegeId;
        return sandboxAssignments.list({
          studentId: query.studentId,
          salesforceOrgId: query.salesforceOrgId,
          collegeId: scopedCollege,
          batchId: query.batchId,
          activeOnly: query.activeOnly === 'true',
        });
      },
    },
    {
      method: 'POST',
      path: '/student',
      roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
      permissions: ['assignments:write'],
      dto: AssignStudentSandboxDto,
      handler: async ({ body, user, meta }) => {
        const { sandboxAssignments } = getServices();
        return sandboxAssignments.assignStudent(
          body.studentId,
          body.salesforceOrgId,
          user.userId,
          body.reason,
          meta,
        );
      },
    },
    {
      method: 'POST',
      path: '/batch',
      roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
      permissions: ['assignments:write'],
      dto: AssignBatchSandboxDto,
      handler: async ({ body, user, meta }) => {
        const { sandboxAssignments } = getServices();
        return sandboxAssignments.assignBatch(
          body.batchId,
          body.salesforceOrgId,
          user.userId,
          meta,
        );
      },
    },
    {
      method: 'PATCH',
      path: '/:id/revoke',
      roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
      permissions: ['assignments:write'],
      dto: RevokeAssignmentDto,
      handler: async ({ params, body, user }) => {
        const { sandboxAssignments } = getServices();
        return sandboxAssignments.revokeAssignment(params.id, user.userId, body.reason);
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
