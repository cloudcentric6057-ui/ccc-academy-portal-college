import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

export default function nextConfig(phase: string): NextConfig {
  return {
    ...(phase === PHASE_DEVELOPMENT_SERVER ? { distDir: '.next-dev' } : {}),
    serverExternalPackages: ['@prisma/client', 'bcryptjs', 'exceljs'],
    outputFileTracingIncludes: {
      '/api/**': [
        './node_modules/.prisma/client/**/*',
        './node_modules/@prisma/client/**/*',
      ],
    },
    poweredByHeader: false,
  };
}
