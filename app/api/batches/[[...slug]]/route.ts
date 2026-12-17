import { RecordStatus, RoleCode } from '@prisma/client';
import { ForbiddenException } from '@/lib/errors';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import {
  AssignBatchStudentsDto,
  CreateBatchDto,
  UpdateBatchDto,
} from '@/validators/academic.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('batches', [
  {
    method: 'GET',
    path: '/',
    permissions: ['batches:read'],
    handler: async ({ user, query }) => {
      const { batches } = getServices();
      const scopedCollege =
        user.roleCode === RoleCode.COLLEGE_COORDINATOR
          ? user.collegeId || undefined
          : query.collegeId;
      const scopedTrainer =
        user.roleCode === RoleCode.TRAINER ? user.trainerId || undefined : query.trainerId;
      return batches.list({
        search: query.search,
        collegeId: scopedCollege,
        trainerId: scopedTrainer,
        status: query.status as RecordStatus | undefined,
        page: query.page ? Number(query.page) : undefined,
        limit: query.limit ? Number(query.limit) : undefined,
      });
    },
  },
  {
    method: 'GET',
    path: '/:id',
    permissions: ['batches:read'],
    handler: async ({ user, params }) => {
      const { batches } = getServices();
      const batch = await batches.findOne(params.id);
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && batch.collegeId !== user.collegeId) {
        throw new ForbiddenException('You can only access batches of your college.');
      }
      if (user.roleCode === RoleCode.TRAINER && batch.trainerId !== user.trainerId) {
        throw new ForbiddenException('You can only access your assigned batches.');
      }
      return batch;
    },
  },
  {
    method: 'POST',
    path: '/',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR],
    permissions: ['batches:write'],
    dto: CreateBatchDto,
    handler: async ({ user, body, meta }) => {
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && body.collegeId !== user.collegeId) {
        throw new ForbiddenException('You can only create batches in your assigned college.');
      }
      const { batches } = getServices();
      return batches.create(body, user.userId, meta);
    },
  },
  {
    method: 'POST',
    path: '/:id/students',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR],
    permissions: ['batches:write'],
    dto: AssignBatchStudentsDto,
    handler: async ({ user, params, body }) => {
      const { batches } = getServices();
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR) {
        const existing = await batches.findOne(params.id);
        if (existing.collegeId !== user.collegeId) {
          throw new ForbiddenException('Access denied.');
        }
      }
      return batches.assignStudents(params.id, body.studentIds);
    },
  },
  {
    method: 'PUT',
    path: '/:id',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR],
    permissions: ['batches:write'],
    dto: UpdateBatchDto,
    handler: async ({ user, params, body, meta }) => {
      const { batches } = getServices();
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR) {
        const existing = await batches.findOne(params.id);
        if (existing.collegeId !== user.collegeId) {
          throw new ForbiddenException('Access denied.');
        }
      }
      return batches.update(params.id, body, user.userId, meta);
    },
  },
  {
    method: 'DELETE',
    path: '/:id',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['batches:write'],
    handler: async ({ params, user, meta }) => {
      const { batches } = getServices();
      return batches.remove(params.id, user.userId, meta);
    },
  },
]);
