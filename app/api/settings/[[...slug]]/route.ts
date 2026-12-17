import { RoleCode } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import { UpdateSettingDto } from '@/validators/auth-admin.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'settings',
  [
    {
      method: 'GET',
      path: '/',
      permissions: ['settings:manage'],
      handler: async () => {
        const { settings } = getServices();
        return settings.listAll();
      },
    },
    {
      method: 'PUT',
      path: '/:key',
      roles: [RoleCode.SUPER_ADMIN],
      permissions: ['settings:manage'],
      dto: UpdateSettingDto,
      handler: async ({ params, body, user, meta }) => {
        const { settings } = getServices();
        return settings.upsert(params.key, body.value, body.description, user.userId, meta);
      },
    },
  ],
  { defaultRoles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN] },
);
