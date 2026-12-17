import { RoleCode } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('dashboard', [
  {
    method: 'GET',
    path: '/admin',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    handler: async () => {
      const { dashboard } = getServices();
      return dashboard.getAdminDashboard();
    },
  },
  {
    method: 'GET',
    path: '/student',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { dashboard } = getServices();
      return dashboard.getStudentDashboard(user);
    },
  },
  {
    method: 'GET',
    path: '/student/performance',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user, query }) => {
      const { dashboard } = getServices();
      return dashboard.getStudentPerformance(user, {
        refresh: query.refresh === 'true' || query.refresh === '1',
      });
    },
  },
  {
    method: 'GET',
    path: '/student/sessions',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user }) => {
      const { studentSessions } = getServices();
      return studentSessions.getStudentSessions(user);
    },
  },
  {
    method: 'GET',
    path: '/student/leaderboard',
    roles: [RoleCode.STUDENT],
    sandboxGuard: true,
    handler: async ({ user, query }) => {
      const { studentLeaderboard } = getServices();
      return studentLeaderboard.getStudentLeaderboard(user, {
        scope: query.scope,
        category: query.category,
      });
    },
  },
  {
    method: 'GET',
    path: '/trainer',
    roles: [RoleCode.TRAINER],
    handler: async ({ user }) => {
      const { dashboard } = getServices();
      return dashboard.getTrainerDashboard(user);
    },
  },
  {
    method: 'GET',
    path: '/coordinator',
    roles: [RoleCode.COLLEGE_COORDINATOR],
    handler: async ({ user }) => {
      const { dashboard } = getServices();
      return dashboard.getCoordinatorDashboard(user);
    },
  },
]);
