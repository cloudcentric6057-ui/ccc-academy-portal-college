import { RoleCode } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'roles',
  [
    {
      method: 'GET',
      path: '/',
      handler: async () => {
        const { roles } = getServices();
        return roles.listRoles();
      },
    },
    {
      method: 'GET',
      path: '/permissions',
      handler: async () => {
        const { roles } = getServices();
        return roles.listPermissions();
      },
    },
  ],
  { defaultRoles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN] },
);
