import { Request } from 'express';

const DEV_LOCAL_OR_LAN_ORIGIN_RE =
  /^https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?::\d+)?$/i;

export function isAllowedOrigin(
  origin: string | undefined,
  allowedOrigins: string[],
  isProd: boolean,
): boolean {
  if (!origin) return true;
  const clean = origin.trim().replace(/\/+$/, '');
  if (allowedOrigins.includes(clean)) return true;
  if (!isProd && DEV_LOCAL_OR_LAN_ORIGIN_RE.test(clean)) return true;
  return false;
}

export function getClientMeta(req?: Request) {
  if (!req) return { ipAddress: undefined, userAgent: undefined };
  const forwarded = req.headers['x-forwarded-for'];
  const ip = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
    ? forwarded.split(',')[0].trim()
    : req.ip;
  return {
    ipAddress: ip || undefined,
    userAgent: req.headers['user-agent'] || undefined,
  };
}
