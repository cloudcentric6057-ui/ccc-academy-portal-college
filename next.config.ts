import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['@prisma/client', 'bcryptjs', 'exceljs'],
  outputFileTracingIncludes: {
    '/api/**': [
      './node_modules/.prisma/client/**/*',
      './node_modules/@prisma/client/**/*',
    ],
  },
  poweredByHeader: false,
};

export default nextConfig;
