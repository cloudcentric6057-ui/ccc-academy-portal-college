import * as net from 'net';
import type { NextRequest } from 'next/server';

const DEV_LOCAL_OR_LAN_ORIGIN_RE =
  /^https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?::\d+)?$/i;

const LOOPBACK_ENTRIES = ['127.0.0.1', '::1', '127.0.0.0/8'];

export function isAllowedOrigin(
  origin: string | undefined | null,
  allowedOrigins: string[],
  isProd: boolean,
): boolean {
  if (!origin) return true;
  const clean = origin.trim().replace(/\/+$/, '');
  if (allowedOrigins.includes(clean)) return true;
  if (!isProd && DEV_LOCAL_OR_LAN_ORIGIN_RE.test(clean)) return true;
  return false;
}

export function normalizeIpAddress(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  let candidate = raw.trim();
  if (!candidate) return undefined;

  candidate = candidate.replace(/^IPv[46]:\s*/i, '').trim();
  if (!candidate) return undefined;

  if (candidate.startsWith('[')) {
    const closeIdx = candidate.indexOf(']');
    if (closeIdx > 1) candidate = candidate.slice(1, closeIdx);
  }

  const zoneIdx = candidate.indexOf('%');
  if (zoneIdx > -1) candidate = candidate.slice(0, zoneIdx);

  if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
    candidate = candidate.split(':')[0];
  }

  if (candidate.toLowerCase().startsWith('::ffff:')) {
    const v4Part = candidate.slice(7);
    if (net.isIPv4(v4Part)) candidate = v4Part;
  }

  const version = net.isIP(candidate);
  if (version === 4) return candidate;
  if (version === 6) return candidate.toLowerCase();
  return undefined;
}

export function formatStoredIpAddress(raw?: string | null): string | undefined {
  return normalizeIpAddress(raw);
}

function ipv4ToInt(ip: string): number {
  return ip.split('.').reduce((acc, oct) => ((acc << 8) | (Number(oct) & 0xff)) >>> 0, 0);
}

function expandIpv6(ip: string): bigint {
  const halves = ip.split('::');
  const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
  const right = halves[1] ? halves[1].split(':').filter(Boolean) : [];
  const missing = Math.max(0, 8 - left.length - right.length);
  const full = [...left, ...Array(Math.max(0, missing)).fill('0'), ...right];
  return full.reduce((acc, part) => (acc << 16n) | BigInt(parseInt(part || '0', 16)), 0n);
}

export function isIpInCidr(ip: string, rule: string): boolean {
  const normIp = normalizeIpAddress(ip);
  if (!normIp) return false;

  const trimmedRule = rule.trim().toLowerCase();
  if (!trimmedRule) return false;

  if (trimmedRule === 'loopback') {
    return LOOPBACK_ENTRIES.some((entry) => isIpInCidr(normIp, entry));
  }

  if (!trimmedRule.includes('/')) {
    const normRule = normalizeIpAddress(trimmedRule);
    return Boolean(normRule && normIp === normRule);
  }

  const [rawNet, rawPrefix] = trimmedRule.split('/');
  const normNet = normalizeIpAddress(rawNet);
  const prefix = Number(rawPrefix);
  if (!normNet || !Number.isInteger(prefix) || prefix < 0) return false;

  if (net.isIPv4(normIp) && net.isIPv4(normNet) && prefix <= 32) {
    const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
    return (ipv4ToInt(normIp) & mask) === (ipv4ToInt(normNet) & mask);
  }

  if (net.isIPv6(normIp) && net.isIPv6(normNet) && prefix <= 128) {
    const shift = BigInt(128 - prefix);
    return (expandIpv6(normIp) >> shift) === (expandIpv6(normNet) >> shift);
  }

  return false;
}

export function isIpInList(ip: string | undefined, list: string[]): boolean {
  if (!ip || !Array.isArray(list) || list.length === 0) return false;
  return list.some((entry) => isIpInCidr(ip, entry));
}

export function parseTrustedProxies(extraTrustedProxies: string[] = []): string[] {
  const envRaw = process.env.TRUSTED_PROXIES || process.env.TRUST_PROXY || '';
  const fromEnv = envRaw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && s !== 'false' && s !== '0');
  const combined = [...fromEnv, ...extraTrustedProxies.map((s) => s.trim()).filter(Boolean)];
  return Array.from(new Set(combined));
}

export function isLoopbackOrPrivateIp(ip?: string | null): boolean {
  const norm = normalizeIpAddress(ip);
  if (!norm) return true;
  if (norm === '::1' || norm === '::') return true;
  if (net.isIPv6(norm)) {
    return /^f[cd][0-9a-f]{2}:/i.test(norm) || /^fe[89ab][0-9a-f]:/i.test(norm);
  }
  return (
    isIpInCidr(norm, '127.0.0.0/8') ||
    isIpInCidr(norm, '10.0.0.0/8') ||
    isIpInCidr(norm, '172.16.0.0/12') ||
    isIpInCidr(norm, '192.168.0.0/16') ||
    isIpInCidr(norm, '169.254.0.0/16')
  );
}

let cachedHostPublicIp: { value: string | undefined; expiresAt: number } | null = null;

export async function lookupHostPublicIpv4(): Promise<string | undefined> {
  if (
    process.env.NODE_ENV === 'test' ||
    process.env.VITEST ||
    process.env.RESOLVE_LOCAL_PUBLIC_IP === 'false'
  ) {
    return undefined;
  }

  const now = Date.now();
  if (cachedHostPublicIp && cachedHostPublicIp.expiresAt > now) {
    return cachedHostPublicIp.value;
  }

  for (const url of ['https://api4.ipify.org?format=text', 'https://ipv4.icanhazip.com']) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const normalized = normalizeIpAddress((await res.text()).trim());
      if (normalized && net.isIPv4(normalized) && !isLoopbackOrPrivateIp(normalized)) {
        cachedHostPublicIp = { value: normalized, expiresAt: now + 5 * 60_000 };
        return normalized;
      }
    } catch {
      // Ignore network/offline errors
    }
  }

  cachedHostPublicIp = { value: undefined, expiresAt: now + 30_000 };
  return undefined;
}

function readHeader(headers: Headers | Record<string, any> | undefined, name: string): string | undefined {
  if (!headers) return undefined;
  if (typeof (headers as Headers).get === 'function') {
    return (headers as Headers).get(name) || undefined;
  }
  const v = (headers as Record<string, any>)[name] ?? (headers as Record<string, any>)[name.toLowerCase()];
  if (Array.isArray(v)) return v[0];
  return typeof v === 'string' ? v : undefined;
}

export function extractClientIpFromHeaders(
  headers?: Headers | Record<string, any>,
  extraTrustedProxies: string[] = [],
): string | undefined {
  if (!headers) return undefined;

  const trustedProxies = parseTrustedProxies(extraTrustedProxies);
  const trustProxy =
    process.env.VERCEL === '1' ||
    trustedProxies.includes('true') ||
    trustedProxies.includes('*') ||
    trustedProxies.includes('1') ||
    process.env.NODE_ENV !== 'production';

  if (trustProxy) {
    const cfConnecting = normalizeIpAddress(readHeader(headers, 'cf-connecting-ip'));
    if (cfConnecting) return cfConnecting;

    const rawXff = readHeader(headers, 'x-forwarded-for');
    if (rawXff) {
      const chain = rawXff
        .split(',')
        .map((part) => normalizeIpAddress(part))
        .filter((ip): ip is string => Boolean(ip));
      for (let i = chain.length - 1; i >= 0; i -= 1) {
        if (trustedProxies.length === 0 || !isIpInList(chain[i], trustedProxies)) {
          return chain[i];
        }
      }
      if (chain.length > 0) return chain[0];
    }

    const realIp = normalizeIpAddress(readHeader(headers, 'x-real-ip'));
    if (realIp) return realIp;
  }

  if (process.env.NODE_ENV !== 'production') {
    return '127.0.0.1';
  }
  return undefined;
}

export function extractClientIp(
  req?: NextRequest | Record<string, any>,
  extraTrustedProxies: string[] = [],
): string | undefined {
  if (!req) return undefined;
  const rawSocketIp = (req as any).socket?.remoteAddress || (req as any).connection?.remoteAddress || (req as any).ip;
  const directIp = normalizeIpAddress(rawSocketIp);
  const headers = (req as any).headers;
  const trustedProxies = parseTrustedProxies(extraTrustedProxies);

  if (process.env.VERCEL === '1' || trustedProxies.includes('true') || trustedProxies.includes('*') || trustedProxies.includes('1')) {
    return extractClientIpFromHeaders(headers, extraTrustedProxies) || directIp;
  }
  if (directIp && trustedProxies.length > 0 && isIpInList(directIp, trustedProxies)) {
    return extractClientIpFromHeaders(headers, extraTrustedProxies) || directIp;
  }
  if (directIp) return directIp;
  return extractClientIpFromHeaders(headers, extraTrustedProxies);
}

export async function resolvePublicClientIp(
  req?: NextRequest | Record<string, any>,
  extraTrustedProxies: string[] = [],
): Promise<string | undefined> {
  const directOrForwarded = extractClientIp(req, extraTrustedProxies);
  if (directOrForwarded && !isLoopbackOrPrivateIp(directOrForwarded)) {
    return directOrForwarded;
  }
  const hostPublic = await lookupHostPublicIpv4();
  if (hostPublic) return hostPublic;
  if (directOrForwarded === '::1') return '127.0.0.1';
  return directOrForwarded;
}

export function getClientMetaFromRequest(
  req?: NextRequest,
  extraTrustedProxies: string[] = [],
): { ipAddress?: string; userAgent?: string } {
  if (!req) return { ipAddress: undefined, userAgent: undefined };
  return {
    ipAddress: extractClientIp(req, extraTrustedProxies),
    userAgent: req.headers.get('user-agent')?.slice(0, 512) || undefined,
  };
}
