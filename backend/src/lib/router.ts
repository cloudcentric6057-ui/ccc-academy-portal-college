import { NextRequest, NextResponse } from 'next/server';
import { RoleCode } from '@prisma/client';
import {
  authenticateRequest,
  assertPermissions,
  assertRoles,
  assertStudentSandboxParams,
  AuthenticatedContextUser,
} from './auth';
import { NotFoundException } from './errors';
import {
  applyCorsHeaders,
  formatErrorResponse,
  jsonResponse,
  preflightResponse,
} from './http';
import { assertRateLimit } from './rate-limit';
import { extractClientIpFromHeaders, getClientMetaFromRequest } from './request-meta';
import { DtoConstructor, parseJsonBody, validateDto } from './validation';
import { prisma } from './prisma';
import { EncryptionService } from './encryption';
import { AppConfigService } from './env';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface UploadedFilePayload {
  fieldname: string;
  originalname: string;
  encoding?: string;
  mimetype: string;
  buffer: Buffer;
  size: number;
}

export interface RouteContext<TBody = any> {
  req: NextRequest;
  params: Record<string, string>;
  query: Record<string, string>;
  body: TBody;
  file?: UploadedFilePayload;
  user: AuthenticatedContextUser;
  meta: { ipAddress?: string; userAgent?: string };
}

export interface RouteDef<TBody = any> {
  method: HttpMethod;
  /** Relative path within this route group, e.g. '' or '/' or '/:id' or '/export-csv' */
  path: string;
  public?: boolean;
  roles?: RoleCode[];
  permissions?: string[];
  sandboxGuard?: boolean;
  rateLimit?: { limit: number; ttlMs?: number };
  dto?: DtoConstructor<TBody>;
  multipart?: boolean;
  statusCode?: number;
  handler: (ctx: RouteContext<TBody>) => Promise<any>;
}

const configSingleton = new AppConfigService();
const encryptionSingleton = new EncryptionService(configSingleton);

function matchSegments(
  pattern: string,
  segments: string[],
): Record<string, string> | null {
  const normalized = pattern.replace(/^\/+|\/+$/g, '');
  const patParts = normalized ? normalized.split('/') : [];
  if (patParts.length !== segments.length) return null;

  const params: Record<string, string> = {};
  for (let i = 0; i < patParts.length; i += 1) {
    const p = patParts[i];
    const s = decodeURIComponent(segments[i]);
    if (p.startsWith(':')) {
      params[p.slice(1)] = s;
    } else if (p !== s) {
      return null;
    }
  }
  return params;
}

function queryToRecord(req: NextRequest): Record<string, string> {
  const out: Record<string, string> = {};
  req.nextUrl.searchParams.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}

export function createModuleRouter(
  baseSegment: string,
  routes: RouteDef[],
  opts?: {
    defaultRoles?: RoleCode[];
    defaultSandboxGuard?: boolean;
    globalRateLimit?: { limit: number; ttlMs?: number };
  },
) {
  const dispatch = async (
    req: NextRequest,
    context: { params: Promise<{ slug?: string[] }> },
    method: HttpMethod,
  ): Promise<NextResponse> => {
    try {
      const resolvedParams = await context?.params;
      const segments = Array.isArray(resolvedParams?.slug) ? resolvedParams.slug : [];
      const subPath = `/${segments.join('/')}`;

      const clientIp = extractClientIpFromHeaders(req.headers) || 'unknown';
      const globalLimit = Number(process.env.THROTTLE_LIMIT) || 120;
      const globalTtl = (Number(process.env.THROTTLE_TTL_SECONDS) || 60) * 1000;
      assertRateLimit(`global:${clientIp}`, globalLimit, globalTtl);

      let matched: { def: RouteDef; params: Record<string, string> } | null = null;
      for (const def of routes) {
        if (def.method !== method) continue;
        const params = matchSegments(def.path, segments);
        if (params !== null) {
          matched = { def, params };
          break;
        }
      }

      if (!matched) {
        throw new NotFoundException(`Cannot ${method} /api/${baseSegment}${subPath === '/' ? '' : subPath}`);
      }

      const { def, params } = matched;

      if (def.rateLimit) {
        assertRateLimit(
          `route:${method}:${baseSegment}:${def.path}:${clientIp}`,
          def.rateLimit.limit,
          def.rateLimit.ttlMs || 60_000,
        );
      }

      let user = null as unknown as AuthenticatedContextUser;
      if (!def.public) {
        user = await authenticateRequest(req, prisma, encryptionSingleton);
        const requiredRoles = def.roles ?? opts?.defaultRoles;
        assertRoles(user, requiredRoles);
        assertPermissions(user, def.permissions);
      }

      const query = queryToRecord(req);
      let body: any = {};
      let file: UploadedFilePayload | undefined;

      if (def.multipart) {
        const formData = await req.formData();
        const uploaded = formData.get('file');
        if (uploaded && typeof uploaded === 'object' && 'arrayBuffer' in uploaded) {
          const arrayBuf = await uploaded.arrayBuffer();
          file = {
            fieldname: 'file',
            originalname: uploaded.name || 'upload.csv',
            mimetype: uploaded.type || 'application/octet-stream',
            buffer: Buffer.from(arrayBuf),
            size: uploaded.size ?? arrayBuf.byteLength,
          };
        }
        formData.forEach((value, key) => {
          if (key !== 'file' && typeof value === 'string') {
            body[key] = value;
          }
        });
      } else if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        const raw = await parseJsonBody(req);
        body = def.dto ? await validateDto(def.dto, raw) : raw;
      }

      if (def.sandboxGuard ?? opts?.defaultSandboxGuard) {
        assertStudentSandboxParams(user, query, body);
      }

      const meta = getClientMetaFromRequest(req);
      const result = await def.handler({
        req,
        params,
        query,
        body,
        file,
        user,
        meta,
      });

      if (result instanceof NextResponse || result instanceof Response) {
        applyCorsHeaders(result, req);
        return result as NextResponse;
      }

      return jsonResponse(req, result ?? null, def.statusCode || 200);
    } catch (err) {
      return formatErrorResponse(req, err);
    }
  };

  return {
    OPTIONS: async (req: NextRequest) => preflightResponse(req),
    GET: (req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) =>
      dispatch(req, ctx, 'GET'),
    POST: (req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) =>
      dispatch(req, ctx, 'POST'),
    PUT: (req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) =>
      dispatch(req, ctx, 'PUT'),
    PATCH: (req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) =>
      dispatch(req, ctx, 'PATCH'),
    DELETE: (req: NextRequest, ctx: { params: Promise<{ slug?: string[] }> }) =>
      dispatch(req, ctx, 'DELETE'),
  };
}
