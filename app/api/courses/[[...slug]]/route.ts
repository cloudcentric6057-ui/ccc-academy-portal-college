import { RoleCode } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import { CreateCourseDto, UpdateCourseDto } from '@/validators/academic.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('courses', [
  {
    method: 'GET',
    path: '/',
    permissions: ['courses:read'],
    handler: async ({ user, query }) => {
      const { courses } = getServices();
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR) {
        return courses.list(user.collegeId || undefined);
      }
      if (user.roleCode === RoleCode.TRAINER && user.trainerId) {
        return courses.listForTrainer(user.trainerId, user.collegeId);
      }
      return courses.list(query.collegeId);
    },
  },
  {
    method: 'POST',
    path: '/',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['courses:write'],
    dto: CreateCourseDto,
    handler: async ({ body }) => {
      const { courses } = getServices();
      return courses.create(body);
    },
  },
  {
    method: 'PUT',
    path: '/:id',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['courses:write'],
    dto: UpdateCourseDto,
    handler: async ({ params, body }) => {
      const { courses } = getServices();
      return courses.update(params.id, body);
    },
  },
  {
    method: 'DELETE',
    path: '/:id',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['courses:write'],
    handler: async ({ params }) => {
      const { courses } = getServices();
      return courses.remove(params.id);
    },
  },
]);
