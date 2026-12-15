import { Request } from 'express';
import * as net from 'net';

const DEV_LOCAL_OR_LAN_ORIGIN_RE =
  /^https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})(?::\d+)?$/i;

const LOOPBACK_ENTRIES = ['127.0.0.1', '::1', '127.0.0.0/8'];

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

export function normalizeIpAddress(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  let candidate = raw.trim();
  if (!candidate) return undefined;

  // Strip stored display prefix if present (e.g. "IPv4: 122.176.158.93" or "IPv6: ::1")
  candidate = candidate.replace(/^IPv[46]:\s*/i, '').trim();
  if (!candidate) return undefined;

  // Strip surrounding brackets [::1] or [2001:db8::1]:8080
  if (candidate.startsWith('[')) {
    const closeIdx = candidate.indexOf(']');
    if (closeIdx > 1) {
      candidate = candidate.slice(1, closeIdx);
    }
  }

  // Strip IPv6 zone index (%eth0)
  const zoneIdx = candidate.indexOf('%');
  if (zoneIdx > -1) {
    candidate = candidate.slice(0, zoneIdx);
  }

  // Strip IPv4 :port when formatted like 203.0.113.5:54321
  if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(candidate)) {
    candidate = candidate.split(':')[0];
  }

  // Unwrap IPv4-mapped IPv6 ::ffff:203.0.113.5
  if (candidate.toLowerCase().startsWith('::ffff:')) {
    const v4Part = candidate.slice(7);
    if (net.isIPv4(v4Part)) {
      candidate = v4Part;
    }
  }

  const version = net.isIP(candidate);
  if (version === 4) return candidate;
  if (version === 6) return candidate.toLowerCase();
  return undefined;
}

export function formatStoredIpAddress(raw?: string | null): string | undefined {
  return normalizeIpAddress(raw);
}

export function isLoopbackOrPrivateIp(ip?: string | null): boolean {
  const norm = normalizeIpAddress(ip);
  if (!norm) return true;
  if (norm === '::1' || norm === '::') return true;
  if (net.isIPv6(norm)) {
    // Unique local fc00::/7 or link-local fe80::/10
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

  const endpoints = [
    'https://api4.ipify.org?format=text',
    'https://ipv4.icanhazip.com',
  ];

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;
      const text = (await res.text()).trim();
      const normalized = normalizeIpAddress(text);
      if (normalized && net.isIPv4(normalized) && !isLoopbackOrPrivateIp(normalized)) {
        cachedHostPublicIp = { value: normalized, expiresAt: now + 5 * 60_000 };
        return normalized;
      }
    } catch {
      // Ignore network/offline errors and try next endpoint or fallback
    }
  }

  cachedHostPublicIp = { value: undefined, expiresAt: now + 30_000 };
  return undefined;
}

export async function resolvePublicClientIp(
  req?: Request,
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

function ipv4ToInt(ip: string): number {
  return ip
    .split('.')
    .reduce((acc, oct) => ((acc << 8) | (Number(oct) & 0xff)) >>> 0, 0);
}

function expandIpv6(ip: string): bigint {
  const halves = ip.split('::');
  const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
  const right = halves[1] ? halves[1].split(':').filter(Boolean) : [];
  const missing = Math.max(0, 8 - left.length - right.length);
  const full = [...left, ...Array(missing).fill('0'), ...right];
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

export function extractClientIp(req?: Request, extraTrustedProxies: string[] = []): string | undefined {
  if (!req) return undefined;

  const rawSocketIp = req.socket?.remoteAddress || (req as any).connection?.remoteAddress;
  const directIp = normalizeIpAddress(rawSocketIp) || normalizeIpAddress(req.ip);
  const trustedProxies = parseTrustedProxies(extraTrustedProxies);

  // Only inspect forwarding headers when the immediate peer is an explicitly configured trusted proxy
  const trustAllProxies = trustedProxies.includes('true') || trustedProxies.includes('*');
  const peerIsTrusted = Boolean(directIp && (trustAllProxies || isIpInList(directIp, trustedProxies)));

  if (peerIsTrusted) {
    const xff = req.headers?.['x-forwarded-for'];
    const rawXff = Array.isArray(xff) ? xff.join(',') : typeof xff === 'string' ? xff : '';
    if (rawXff) {
      // Walk right-to-left: the leftmost entries can be spoofed by a client; trusted proxy appends at right
      const chain = rawXff
        .split(',')
        .map((part) => normalizeIpAddress(part))
        .filter((ip): ip is string => Boolean(ip));

      for (let i = chain.length - 1; i >= 0; i -= 1) {
        if (!isIpInList(chain[i], trustedProxies)) {
          return chain[i];
        }
      }
      if (chain.length > 0) {
        return chain[0];
      }
    }

    const cfConnecting = normalizeIpAddress(
      Array.isArray(req.headers?.['cf-connecting-ip'])
        ? req.headers?.['cf-connecting-ip'][0]
        : (req.headers?.['cf-connecting-ip'] as string | undefined),
    );
    if (cfConnecting) return cfConnecting;

    const realIp = normalizeIpAddress(
      Array.isArray(req.headers?.['x-real-ip'])
        ? req.headers?.['x-real-ip'][0]
        : (req.headers?.['x-real-ip'] as string | undefined),
    );
    if (realIp) return realIp;
  }

  return directIp;
}

export function getClientMeta(req?: Request, extraTrustedProxies: string[] = []) {
  if (!req) return { ipAddress: undefined, userAgent: undefined };
  return {
    ipAddress: extractClientIp(req, extraTrustedProxies),
    userAgent: req.headers?.['user-agent']?.slice(0, 512) || undefined,
  };
}
