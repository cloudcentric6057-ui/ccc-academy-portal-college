import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('notifications', [
  {
    method: 'GET',
    path: '/',
    handler: async ({ user }) => {
      const { notifications } = getServices();
      return notifications.listForUser(user.userId);
    },
  },
  {
    method: 'PATCH',
    path: '/read-all',
    handler: async ({ user }) => {
      const { notifications } = getServices();
      return notifications.markAllRead(user.userId);
    },
  },
  {
    method: 'PATCH',
    path: '/:id/read',
    handler: async ({ params, user }) => {
      const { notifications } = getServices();
      return notifications.markRead(params.id, user.userId);
    },
  },
]);
