import { RecordStatus, RoleCode } from '@prisma/client';
import { ForbiddenException } from '@/lib/errors';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import {
  CreateTrainerDto,
  ResetStaffPasswordDto,
  ToggleStatusDto,
  UpdateTrainerDto,
} from '@/validators/academic.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('trainers', [
  {
    method: 'GET',
    path: '/',
    permissions: ['trainers:read'],
    handler: async ({ user, query }) => {
      const { trainers } = getServices();
      const scopedCollege =
        user.roleCode === RoleCode.COLLEGE_COORDINATOR
          ? user.collegeId || undefined
          : query.collegeId;
      return trainers.list({
        search: query.search,
        collegeId: scopedCollege,
        status: query.status as RecordStatus | undefined,
        page: query.page ? Number(query.page) : undefined,
        limit: query.limit ? Number(query.limit) : undefined,
      });
    },
  },
  {
    method: 'GET',
    path: '/:id',
    permissions: ['trainers:read'],
    handler: async ({ user, params }) => {
      const { trainers } = getServices();
      const trainer = await trainers.findOne(params.id);
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && trainer.collegeId !== user.collegeId) {
        throw new ForbiddenException('You can only view trainers assigned to your college.');
      }
      if (user.roleCode === RoleCode.TRAINER && trainer.id !== user.trainerId) {
        throw new ForbiddenException('You can only view your own trainer profile.');
      }
      return trainer;
    },
  },
  {
    method: 'POST',
    path: '/',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['trainers:write'],
    dto: CreateTrainerDto,
    handler: async ({ body, user, meta }) => {
      const { trainers } = getServices();
      return trainers.create(body, user.userId, meta);
    },
  },
  {
    method: 'POST',
    path: '/:id/reset-password',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['trainers:write'],
    dto: ResetStaffPasswordDto,
    handler: async ({ params, body, user, meta }) => {
      const { trainers } = getServices();
      return trainers.resetPassword(params.id, body.password, body.confirmPassword, user.userId, meta);
    },
  },
  {
    method: 'PUT',
    path: '/:id',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['trainers:write'],
    dto: UpdateTrainerDto,
    handler: async ({ params, body, user, meta }) => {
      const { trainers } = getServices();
      return trainers.update(params.id, body, user.userId, meta);
    },
  },
  {
    method: 'PATCH',
    path: '/:id/status',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['trainers:write'],
    dto: ToggleStatusDto,
    handler: async ({ params, body, user, meta }) => {
      const { trainers } = getServices();
      return trainers.update(params.id, { status: body.status }, user.userId, meta);
    },
  },
  {
    method: 'DELETE',
    path: '/:id',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['trainers:write'],
    handler: async ({ params, user, meta }) => {
      const { trainers } = getServices();
      return trainers.remove(params.id, user.userId, meta);
    },
  },
]);
