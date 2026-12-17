import { RecordStatus, RoleCode } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import {
  CreateCoordinatorDto,
  ResetStaffPasswordDto,
  ToggleStatusDto,
  UpdateCoordinatorDto,
} from '@/validators/academic.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'coordinators',
  [
    {
      method: 'GET',
      path: '/',
      permissions: ['coordinators:read'],
      handler: async ({ query }) => {
        const { coordinators } = getServices();
        return coordinators.list({
          search: query.search,
          collegeId: query.collegeId,
          status: query.status as RecordStatus | undefined,
          page: query.page ? Number(query.page) : undefined,
          limit: query.limit ? Number(query.limit) : undefined,
        });
      },
    },
    {
      method: 'GET',
      path: '/:id',
      permissions: ['coordinators:read'],
      handler: async ({ params }) => {
        const { coordinators } = getServices();
        return coordinators.findOne(params.id);
      },
    },
    {
      method: 'POST',
      path: '/',
      permissions: ['coordinators:write'],
      dto: CreateCoordinatorDto,
      handler: async ({ body, user, meta }) => {
        const { coordinators } = getServices();
        return coordinators.create(body, user.userId, meta);
      },
    },
    {
      method: 'POST',
      path: '/:id/reset-password',
      permissions: ['coordinators:write'],
      dto: ResetStaffPasswordDto,
      handler: async ({ params, body, user, meta }) => {
        const { coordinators } = getServices();
        return coordinators.resetPassword(
          params.id,
          body.password,
          body.confirmPassword,
          user.userId,
          meta,
        );
      },
    },
    {
      method: 'PUT',
      path: '/:id',
      permissions: ['coordinators:write'],
      dto: UpdateCoordinatorDto,
      handler: async ({ params, body, user, meta }) => {
        const { coordinators } = getServices();
        return coordinators.update(params.id, body, user.userId, meta);
      },
    },
    {
      method: 'PATCH',
      path: '/:id/status',
      permissions: ['coordinators:write'],
      dto: ToggleStatusDto,
      handler: async ({ params, body, user, meta }) => {
        const { coordinators } = getServices();
        return coordinators.update(params.id, { status: body.status }, user.userId, meta);
      },
    },
    {
      method: 'DELETE',
      path: '/:id',
      permissions: ['coordinators:write'],
      handler: async ({ params, user, meta }) => {
        const { coordinators } = getServices();
        return coordinators.remove(params.id, user.userId, meta);
      },
    },
  ],
  { defaultRoles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN] },
);
