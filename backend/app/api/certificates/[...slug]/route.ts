import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('certificates', [
  {
    method: 'GET',
    path: '/verify/:certificateId',
    public: true,
    handler: async ({ params }) => {
      const { certificates } = getServices();
      return certificates.verifyPublicCertificate(params.certificateId);
    },
  },
]);
