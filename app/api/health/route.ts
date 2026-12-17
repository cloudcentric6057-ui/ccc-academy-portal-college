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
    return jsonResponse(req, {
      status: 'ok',
      runtime: 'nextjs-app-router',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return formatErrorResponse(req, err);
  }
}
