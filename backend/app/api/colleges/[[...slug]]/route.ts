import { RecordStatus, RoleCode } from '@prisma/client';
import { ForbiddenException } from '@/lib/errors';
import { csvResponse } from '@/lib/http';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import {
  CreateCollegeDto,
  ToggleStatusDto,
  UpdateCollegeDto,
} from '@/validators/academic.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('colleges', [
  {
    method: 'GET',
    path: '/',
    permissions: ['colleges:read'],
    handler: async ({ user, query }) => {
      const { colleges } = getServices();
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && user.collegeId) {
        const c = await colleges.findOne(user.collegeId);
        return { items: [c], total: 1, page: 1, limit: 1, pages: 1 };
      }
      return colleges.list({
        search: query.search,
        status: query.status as RecordStatus | undefined,
        page: query.page ? Number(query.page) : undefined,
        limit: query.limit ? Number(query.limit) : undefined,
      });
    },
  },
  {
    method: 'GET',
    path: '/export-csv',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    handler: async ({ req, query }) => {
      const { colleges } = getServices();
      const csv = await colleges.exportCsv({
        search: query.search,
        status: query.status as RecordStatus | undefined,
      });
      return csvResponse(req, csv, 'admin-colleges.csv');
    },
  },
  {
    method: 'GET',
    path: '/:id/options',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR],
    handler: async ({ user, params }) => {
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && user.collegeId !== params.id) {
        throw new ForbiddenException('You can only access your assigned college.');
      }
      const { colleges } = getServices();
      return colleges.getFormOptions(params.id);
    },
  },
  {
    method: 'GET',
    path: '/:id',
    permissions: ['colleges:read'],
    handler: async ({ user, params }) => {
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && user.collegeId !== params.id) {
        throw new ForbiddenException('You can only view your assigned college.');
      }
      const { colleges } = getServices();
      return colleges.findOne(params.id);
    },
  },
  {
    method: 'POST',
    path: '/',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['colleges:write'],
    dto: CreateCollegeDto,
    handler: async ({ body, user, meta }) => {
      const { colleges } = getServices();
      return colleges.create(body, user.userId, meta);
    },
  },
  {
    method: 'PUT',
    path: '/:id',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['colleges:write'],
    dto: UpdateCollegeDto,
    handler: async ({ params, body, user, meta }) => {
      const { colleges } = getServices();
      return colleges.update(params.id, body, user.userId, meta);
    },
  },
  {
    method: 'PATCH',
    path: '/:id/status',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['colleges:write'],
    dto: ToggleStatusDto,
    handler: async ({ params, body, user, meta }) => {
      const { colleges } = getServices();
      return colleges.update(params.id, { status: body.status }, user.userId, meta);
    },
  },
  {
    method: 'DELETE',
    path: '/:id',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['colleges:delete'],
    handler: async ({ params, user, meta }) => {
      const { colleges } = getServices();
      return colleges.remove(params.id, user.userId, meta);
    },
  },
]);
