import { NextRequest, NextResponse } from 'next/server';
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from './auth';
import { getFrontendUrls, getPrimaryFrontendUrl, isProdEnv } from './env';
import { HttpException, HttpStatus, Logger } from './errors';
import { isAllowedOrigin } from './request-meta';
import { PARENT_DELETE_BLOCKED_MESSAGE } from '../utils/parent-child-guard';

const logger = new Logger('HttpAdapter');

export function resolveSafeFrontendOrigin(req: NextRequest): string {
  const defaultOrigin = getPrimaryFrontendUrl();
  const allowedOrigins = getFrontendUrls();
  const isProd = isProdEnv();
  const rawOrigin = (req.headers.get('origin') || '').trim().replace(/\/+$/, '');
  if (rawOrigin && isAllowedOrigin(rawOrigin, allowedOrigins, isProd)) {
    return rawOrigin;
  }
  const host = String(req.headers.get('x-forwarded-host') || req.headers.get('host') || '')
    .split(',')[0]
    .trim();
  if (host) {
    const protoHeader = String(req.headers.get('x-forwarded-proto') || '').split(',')[0].trim();
    const proto = protoHeader || (isProd ? 'https' : 'http');
    const derived = `${proto}://${host}`.replace(/\/+$/, '');
    if (isAllowedOrigin(derived, allowedOrigins, isProd)) {
      return derived;
    }
  }
  return defaultOrigin;
}

export function buildCorsHeaders(req: NextRequest): Record<string, string> {
  const origin = (req.headers.get('origin') || '').trim().replace(/\/+$/, '');
  const allowedOrigins = getFrontendUrls();
  const isProd = isProdEnv();
  const allowOrigin =
    origin && isAllowedOrigin(origin, allowedOrigins, isProd)
      ? origin
      : getPrimaryFrontendUrl();

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-CSRF-Token',
    Vary: 'Origin',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
  };
}

export function applyCorsHeaders(res: NextResponse | Response, req: NextRequest): void {
  const headers = buildCorsHeaders(req);
  for (const [k, v] of Object.entries(headers)) {
    res.headers.set(k, v);
  }
}

export function preflightResponse(req: NextRequest): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: buildCorsHeaders(req),
  });
}

export function jsonResponse(
  req: NextRequest,
  data: unknown,
  status = 200,
): NextResponse {
  return NextResponse.json(data, {
    status,
    headers: buildCorsHeaders(req),
  });
}

export function csvResponse(
  req: NextRequest,
  csv: string,
  filename: string,
): NextResponse {
  return new NextResponse(csv, {
    status: 200,
    headers: {
      ...buildCorsHeaders(req),
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}

export function binaryResponse(
  req: NextRequest,
  buffer: Buffer | Uint8Array,
  contentType: string,
  filename?: string,
): NextResponse {
  const headers: Record<string, string> = {
    ...buildCorsHeaders(req),
    'Content-Type': contentType,
  };
  if (filename) {
    headers['Content-Disposition'] = `attachment; filename="${filename}"`;
  }
  return new NextResponse(new Uint8Array(buffer), { status: 200, headers });
}

export function redirectResponse(req: NextRequest, location: string): NextResponse {
  const res = NextResponse.redirect(location, { status: 302 });
  applyCorsHeaders(res, req);
  return res;
}

export function applyAuthCookies(
  res: NextResponse,
  rawToken: string,
  csrfToken: string,
  expiresAt: Date,
): void {
  const isProd = isProdEnv();
  res.cookies.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });
  res.cookies.set(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure: isProd,
    sameSite: 'lax',
    expires: expiresAt,
    path: '/',
  });
}

export function clearAuthCookies(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE_NAME, '', { path: '/', maxAge: 0 });
  res.cookies.set(CSRF_COOKIE_NAME, '', { path: '/', maxAge: 0 });
}

export function formatErrorResponse(req: NextRequest, exception: unknown): NextResponse {
  let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
  let message: string | string[] = 'Internal server error';
  let code = 'INTERNAL_ERROR';
  const extra: Record<string, any> = {};

  const isHttpLike =
    exception instanceof HttpException ||
    (typeof exception === 'object' &&
      exception !== null &&
      typeof (exception as any).getStatus === 'function' &&
      typeof (exception as any).getResponse === 'function');

  if (isHttpLike) {
    const httpEx = exception as HttpException;
    status = httpEx.getStatus();
    const res = httpEx.getResponse();
    if (typeof res === 'string') {
      message = res;
    } else if (typeof res === 'object' && res !== null) {
      message = res.message || httpEx.message;
      code = res.error || code;
      for (const key of [
        'field',
        'fieldErrors',
        'parentEntity',
        'totalChildren',
        'childSummary',
        'childRecords',
      ]) {
        if (res[key] !== undefined) extra[key] = res[key];
      }
    }
  } else if (exception instanceof Error) {
    const prismaCode = (exception as any).code;
    const errName = exception.name || '';
    const errMsg = exception.message || '';

    if (prismaCode === 'P2002') {
      status = HttpStatus.CONFLICT;
      const target = (exception as any).meta?.target;
      const firstField = Array.isArray(target) ? String(target[target.length - 1]) : undefined;
      message = 'A record with the same unique identifier already exists.';
      code = 'DUPLICATE_RECORD';
      if (firstField) {
        extra.field = firstField;
        extra.fieldErrors = { [firstField]: message };
      }
    } else if (prismaCode === 'P2003' || prismaCode === 'P2014' || prismaCode === '23503') {
      status = HttpStatus.CONFLICT;
      message = PARENT_DELETE_BLOCKED_MESSAGE;
      code = 'PARENT_HAS_CHILDREN';
    } else if (prismaCode === 'P2025') {
      status = HttpStatus.NOT_FOUND;
      message = 'Requested record was not found.';
      code = 'NOT_FOUND';
    } else if (
      prismaCode === 'P2021' ||
      prismaCode === 'P2022' ||
      /does not exist in the current database/i.test(errMsg)
    ) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      code = 'DATABASE_SCHEMA_MISSING';
      message =
        'Database schema is not initialized or out of date. Run "npx prisma migrate deploy" and "npm run prisma:seed" against your PostgreSQL database.';
      logger.error(`Database schema error on ${req.method} ${req.nextUrl.pathname}: ${errMsg}`);
    } else if (
      errName === 'PrismaClientInitializationError' ||
      prismaCode === 'P1000' ||
      prismaCode === 'P1001' ||
      prismaCode === 'P1002' ||
      prismaCode === 'P1010' ||
      prismaCode === 'P1011' ||
      prismaCode === 'P1012' ||
      prismaCode === 'P1017' ||
      /Environment variable not found:\s*DATABASE_URL/i.test(errMsg) ||
      /Can't reach database server/i.test(errMsg) ||
      /Query Engine/i.test(errMsg)
    ) {
      status = HttpStatus.SERVICE_UNAVAILABLE;
      code = 'DATABASE_UNAVAILABLE';
      if (/Environment variable not found:\s*DATABASE_URL/i.test(errMsg) || !process.env.DATABASE_URL) {
        message = 'DATABASE_URL environment variable is not configured on this deployment.';
      } else if (/Query Engine|rhel-openssl|libquery_engine/i.test(errMsg)) {
        message =
          'Prisma Query Engine binary could not be loaded. Rebuild with "npx prisma generate" and rhel-openssl-3.0.x binaryTargets.';
      } else {
        message =
          'Database connection failed. Verify DATABASE_URL (including ?sslmode=require for hosted PostgreSQL) and database network access.';
      }
      logger.error(`Database initialization/connection error on ${req.method} ${req.nextUrl.pathname}: ${errMsg}`);
    } else {
      logger.error(
        `Unhandled error on ${req.method} ${req.nextUrl.pathname}: ${exception.message}`,
        exception.stack,
      );
    }
  }

  return NextResponse.json(
    {
      statusCode: status,
      error: code,
      message,
      ...extra,
      timestamp: new Date().toISOString(),
      path: `${req.nextUrl.pathname}${req.nextUrl.search}`,
    },
    {
      status,
      headers: buildCorsHeaders(req),
    },
  );
}
