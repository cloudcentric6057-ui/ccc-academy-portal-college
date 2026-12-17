import { OrgKind, RecordStatus, RoleCode, SandboxType } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import { ToggleStatusDto } from '@/validators/academic.dtos';
import { CreateSandboxDto, UpdateSandboxDto } from '@/validators/salesforce-student.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'sandboxes',
  [
    {
      method: 'GET',
      path: '/',
      permissions: ['sandboxes:read'],
      handler: async ({ query }) => {
        const { sandboxes } = getServices();
        return sandboxes.list({
          search: query.search,
          orgKind: query.orgKind as OrgKind | undefined,
          sandboxType: query.sandboxType as SandboxType | undefined,
          status: query.status as RecordStatus | undefined,
          collegeId: query.collegeId,
          page: query.page ? Number(query.page) : undefined,
          limit: query.limit ? Number(query.limit) : undefined,
        });
      },
    },
    {
      method: 'GET',
      path: '/:id',
      permissions: ['sandboxes:read'],
      handler: async ({ params }) => {
        const { sandboxes } = getServices();
        return sandboxes.findOne(params.id);
      },
    },
    {
      method: 'POST',
      path: '/',
      roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
      permissions: ['sandboxes:write'],
      dto: CreateSandboxDto,
      handler: async ({ body, user, meta }) => {
        const { sandboxes } = getServices();
        return sandboxes.create(body, user.userId, meta);
      },
    },
    {
      method: 'POST',
      path: '/:id/test-connection',
      roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
      permissions: ['sandboxes:write'],
      handler: async ({ params, user, meta }) => {
        const { sandboxes } = getServices();
        return sandboxes.testConnection(params.id, user.userId, meta);
      },
    },
    {
      method: 'POST',
      path: '/:id/assign-batch/:batchId',
      roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
      permissions: ['sandboxes:write'],
      handler: async ({ params, user }) => {
        const { sandboxes } = getServices();
        return sandboxes.assignToBatch(params.id, params.batchId, user.userId);
      },
    },
    {
      method: 'PUT',
      path: '/:id',
      roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
      permissions: ['sandboxes:write'],
      dto: UpdateSandboxDto,
      handler: async ({ params, body, user, meta }) => {
        const { sandboxes } = getServices();
        return sandboxes.update(params.id, body, user.userId, meta);
      },
    },
    {
      method: 'PATCH',
      path: '/:id/status',
      roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
      permissions: ['sandboxes:write'],
      dto: ToggleStatusDto,
      handler: async ({ params, body, user, meta }) => {
        const { sandboxes } = getServices();
        return sandboxes.update(params.id, { status: body.status }, user.userId, meta);
      },
    },
    {
      method: 'DELETE',
      path: '/:id',
      roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
      permissions: ['sandboxes:write'],
      handler: async ({ params, user, meta }) => {
        const { sandboxes } = getServices();
        return sandboxes.remove(params.id, user.userId, meta);
      },
    },
  ],
  { defaultRoles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR] },
);
