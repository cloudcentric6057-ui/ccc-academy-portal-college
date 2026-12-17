import { RoleCode } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import { CreateAdminDto, ToggleUserDto } from '@/validators/auth-admin.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'users',
  [
    {
      method: 'GET',
      path: '/admins',
      handler: async () => {
        const { users } = getServices();
        return users.listAdmins();
      },
    },
    {
      method: 'POST',
      path: '/admins',
      dto: CreateAdminDto,
      handler: async ({ body }) => {
        const { users } = getServices();
        return users.createAdmin(body);
      },
    },
    {
      method: 'PATCH',
      path: '/:id/status',
      dto: ToggleUserDto,
      handler: async ({ params, body }) => {
        const { users } = getServices();
        return users.toggleActive(params.id, body.isActive);
      },
    },
  ],
  { defaultRoles: [RoleCode.SUPER_ADMIN] },
);
