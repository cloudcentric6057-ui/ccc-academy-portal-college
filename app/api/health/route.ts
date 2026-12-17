import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import { jsonResponse, preflightResponse, formatErrorResponse } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function OPTIONS(req: NextRequest) {
  return preflightResponse(req);
}

export async function GET(req: NextRequest) {
  try {
    await prisma.$queryRaw`SELECT 1`;
    let schema: 'ready' | 'missing_migrations' = 'ready';
    let userCount: number | null = null;
    try {
      userCount = await prisma.user.count();
    } catch {
      schema = 'missing_migrations';
    }
    return jsonResponse(req, {
      status: 'ok',
      runtime: 'nextjs-app-router',
      database: 'connected',
      schema,
      seeded: userCount !== null ? userCount > 0 : false,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return formatErrorResponse(req, err);
  }
}
