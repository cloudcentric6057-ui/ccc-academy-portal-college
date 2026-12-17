import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['@prisma/client', 'bcryptjs', 'exceljs'],
  poweredByHeader: false,
};

export default nextConfig;
