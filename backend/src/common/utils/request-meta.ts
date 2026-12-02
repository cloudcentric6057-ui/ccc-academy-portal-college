import { Request } from 'express';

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
