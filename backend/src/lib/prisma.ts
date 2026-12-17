import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  __cccPrisma?: PrismaClient;
};

export function getPrismaClient(): PrismaClient {
  if (!globalForPrisma.__cccPrisma) {
    globalForPrisma.__cccPrisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
  }
  return globalForPrisma.__cccPrisma;
}

export type PrismaService = PrismaClient;
export const prisma = getPrismaClient();
