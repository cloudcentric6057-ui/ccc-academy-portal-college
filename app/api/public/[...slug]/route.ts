import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import { CreatePublicInquiryDto } from '@/validators/auth-admin.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('public', [
  {
    method: 'GET',
    path: '/inquiries/security-policy',
    public: true,
    handler: async () => {
      const { inquiries } = getServices();
      return inquiries.getPublicSecurityPolicy();
    },
  },
  {
    method: 'POST',
    path: '/inquiries',
    public: true,
    rateLimit: { limit: 15, ttlMs: 60_000 },
    dto: CreatePublicInquiryDto,
    handler: async ({ req, body }) => {
      const { inquiries } = getServices();
      const resolved = await inquiries.resolveRequestMeta(req);
      return inquiries.create(body, resolved);
    },
  },
]);
