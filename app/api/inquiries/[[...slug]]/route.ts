import { RoleCode } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import {
  UpdateInquirySecuritySettingsDto,
  UpdateInquiryStatusDto,
} from '@/validators/auth-admin.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'inquiries',
  [
    {
      method: 'GET',
      path: '/security-settings',
      handler: async () => {
        const { inquiries } = getServices();
        return inquiries.getSecuritySettings();
      },
    },
    {
      method: 'PUT',
      path: '/security-settings',
      dto: UpdateInquirySecuritySettingsDto,
      handler: async ({ req, body, user }) => {
        const { inquiries } = getServices();
        const resolved = await inquiries.resolveRequestMeta(req);
        return inquiries.updateSecuritySettings(body, user.userId, {
          ipAddress: resolved.ipAddress,
          userAgent: resolved.userAgent,
        });
      },
    },
    {
      method: 'GET',
      path: '/',
      handler: async ({ query }) => {
        const { inquiries } = getServices();
        return inquiries.findAll({
          search: query.search,
          inquiryType: query.inquiryType,
          preferredTrack: query.preferredTrack,
          submissionStatus: query.submissionStatus,
          ipAddress: query.ipAddress,
          dateFrom: query.dateFrom,
          dateTo: query.dateTo,
          page: query.page ? Number(query.page) : undefined,
          limit: query.limit ? Number(query.limit) : undefined,
        });
      },
    },
    {
      method: 'PATCH',
      path: '/:id/status',
      dto: UpdateInquiryStatusDto,
      handler: async ({ params, body }) => {
        const { inquiries } = getServices();
        return inquiries.updateStatus(params.id, body.submissionStatus);
      },
    },
    {
      method: 'DELETE',
      path: '/:id',
      handler: async ({ params }) => {
        const { inquiries } = getServices();
        return inquiries.remove(params.id);
      },
    },
  ],
  { defaultRoles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN] },
);
