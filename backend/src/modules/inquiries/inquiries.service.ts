import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import * as net from 'net';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';
import {
  formatStoredIpAddress,
  isIpInList,
  normalizeIpAddress,
  resolvePublicClientIp,
} from '../../common/utils/request-meta';

export const INQUIRY_SECURITY_SETTINGS_KEY = 'inquiry_security_settings';
export const DUPLICATE_INQUIRY_MESSAGE =
  'You have already submitted an inquiry recently. Please try again after some time.';

export const VALID_INQUIRY_STATUSES = [
  'RECEIVED',
  'IN_REVIEW',
  'CONTACTED',
  'RESOLVED',
  'SPAM',
] as const;

export type InquirySubmissionStatus = (typeof VALID_INQUIRY_STATUSES)[number];

export interface InquirySecuritySettings {
  ipPreventionEnabled: boolean;
  restrictionMinutes: number;
  maxSubmissionsPerIp: number;
  emailPreventionEnabled: boolean;
  captchaEnabled: boolean;
  trustedIps: string[];
  trustedProxies: string[];
}

export const DEFAULT_INQUIRY_SECURITY_SETTINGS: InquirySecuritySettings = {
  ipPreventionEnabled: true,
  restrictionMinutes: 30,
  maxSubmissionsPerIp: 1,
  emailPreventionEnabled: true,
  captchaEnabled: false,
  trustedIps: [],
  trustedProxies: [],
};

export interface CreateInquiryPayload {
  fullName: string;
  email: string;
  phone?: string;
  organization: string;
  city?: string;
  inquiryType: string;
  organizationType?: string;
  interestedProgramme: string;
  preferredTrack: string;
  message?: string;
  website?: string; // Honeypot field (must stay blank)
  captchaToken?: string;
  captchaAnswer?: string;
}

export interface FindInquiriesQuery {
  search?: string;
  inquiryType?: string;
  preferredTrack?: string;
  submissionStatus?: string;
  ipAddress?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number | string;
  limit?: number | string;
}

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;
const SCRIPT_TAG_RE = /<script[\s\S]*?>[\s\S]*?<\/script>/gi;
const HTML_TAG_RE = /<\/?[a-z][^>]*>/gi;

export function sanitizeText(value?: string | null, maxLen = 2000): string {
  if (!value || typeof value !== 'string') return '';
  return value
    .replace(SCRIPT_TAG_RE, '')
    .replace(HTML_TAG_RE, '')
    .replace(CONTROL_CHARS_RE, '')
    .trim()
    .slice(0, maxLen);
}

function isValidIpOrCidr(entry: string): boolean {
  const trimmed = entry.trim();
  if (!trimmed) return false;
  if (!trimmed.includes('/')) {
    return Boolean(normalizeIpAddress(trimmed));
  }
  const [ipPart, prefixPart] = trimmed.split('/');
  const norm = normalizeIpAddress(ipPart);
  const prefix = Number(prefixPart);
  if (!norm || !Number.isInteger(prefix) || prefix < 0) return false;
  return net.isIPv4(norm) ? prefix <= 32 : prefix <= 128;
}

function getCaptchaSecret(): string {
  return process.env.CAPTCHA_SECRET || process.env.COOKIE_SECRET || 'ccc-academy-captcha-secret';
}

// Per-key in-memory async mutex preventing concurrent duplicate race conditions on single instance
const activeKeyQueues = new Map<string, Promise<void>>();

async function withOrderedKeys<T>(keys: string[], fn: () => Promise<T>): Promise<T> {
  const uniqueKeys = Array.from(new Set(keys.filter(Boolean))).sort();
  if (uniqueKeys.length === 0) return fn();

  const releases: Array<() => void> = [];
  for (const key of uniqueKeys) {
    const prev = activeKeyQueues.get(key) || Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chained = prev.then(() => next);
    activeKeyQueues.set(key, chained);
    releases.push(() => {
      release();
      if (activeKeyQueues.get(key) === chained) {
        activeKeyQueues.delete(key);
      }
    });
    await prev;
  }

  try {
    return await fn();
  } finally {
    for (const rel of releases.reverse()) {
      rel();
    }
  }
}

@Injectable()
export class InquiriesService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeSettings(raw: any): InquirySecuritySettings {
    const src = raw && typeof raw === 'object' ? raw : {};
    return {
      ipPreventionEnabled:
        typeof src.ipPreventionEnabled === 'boolean'
          ? src.ipPreventionEnabled
          : DEFAULT_INQUIRY_SECURITY_SETTINGS.ipPreventionEnabled,
      restrictionMinutes: Math.min(
        10080,
        Math.max(
          1,
          Number(src.restrictionMinutes) || DEFAULT_INQUIRY_SECURITY_SETTINGS.restrictionMinutes,
        ),
      ),
      maxSubmissionsPerIp: Math.min(
        100,
        Math.max(
          1,
          Number(src.maxSubmissionsPerIp) || DEFAULT_INQUIRY_SECURITY_SETTINGS.maxSubmissionsPerIp,
        ),
      ),
      emailPreventionEnabled:
        typeof src.emailPreventionEnabled === 'boolean'
          ? src.emailPreventionEnabled
          : DEFAULT_INQUIRY_SECURITY_SETTINGS.emailPreventionEnabled,
      captchaEnabled:
        typeof src.captchaEnabled === 'boolean'
          ? src.captchaEnabled
          : DEFAULT_INQUIRY_SECURITY_SETTINGS.captchaEnabled,
      trustedIps: Array.isArray(src.trustedIps)
        ? src.trustedIps.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
      trustedProxies: Array.isArray(src.trustedProxies)
        ? src.trustedProxies.map((s: unknown) => String(s).trim()).filter(Boolean)
        : [],
    };
  }

  async getSecuritySettings(): Promise<InquirySecuritySettings> {
    if (!this.prisma.systemSetting?.findUnique) {
      return { ...DEFAULT_INQUIRY_SECURITY_SETTINGS };
    }
    const row = await this.prisma.systemSetting.findUnique({
      where: { key: INQUIRY_SECURITY_SETTINGS_KEY },
    });
    return this.normalizeSettings(row?.value);
  }

  async updateSecuritySettings(
    input: Partial<InquirySecuritySettings>,
    updatedById: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ): Promise<InquirySecuritySettings> {
    const trustedIps = Array.isArray(input.trustedIps)
      ? input.trustedIps.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const trustedProxies = Array.isArray(input.trustedProxies)
      ? input.trustedProxies.map((s) => String(s).trim()).filter(Boolean)
      : [];

    for (const ip of [...trustedIps, ...trustedProxies]) {
      if (!isValidIpOrCidr(ip)) {
        throw new BadRequestException(`Invalid IP address or CIDR rule: "${ip}"`);
      }
    }

    const next = this.normalizeSettings({
      ...input,
      trustedIps,
      trustedProxies,
    });

    if (this.prisma.systemSetting?.upsert) {
      await this.prisma.systemSetting.upsert({
        where: { key: INQUIRY_SECURITY_SETTINGS_KEY },
        update: {
          value: next as unknown as Prisma.InputJsonValue,
          description: 'Inquiry IP duplicate prevention, CAPTCHA, and trusted proxy policy',
          updatedById,
        },
        create: {
          key: INQUIRY_SECURITY_SETTINGS_KEY,
          value: next as unknown as Prisma.InputJsonValue,
          description: 'Inquiry IP duplicate prevention, CAPTCHA, and trusted proxy policy',
          updatedById,
        },
      });
    }

    if (this.prisma.auditLog?.create) {
      await this.prisma.auditLog
        .create({
          data: {
            userId: updatedById,
            action: 'INQUIRY_SECURITY_SETTINGS_UPDATED',
            metadata: next as unknown as Prisma.InputJsonValue,
            ipAddress: meta?.ipAddress || null,
            userAgent: meta?.userAgent || null,
          },
        })
        .catch(() => {});
    }

    return next;
  }

  createCaptchaChallenge() {
    const a = crypto.randomInt(2, 10);
    const b = crypto.randomInt(2, 10);
    const nonce = crypto.randomBytes(8).toString('hex');
    const exp = Date.now() + 10 * 60_000;
    const payload = `${a}:${b}:${nonce}:${exp}`;
    const sig = crypto
      .createHmac('sha256', getCaptchaSecret())
      .update(payload)
      .digest('hex');
    const token = Buffer.from(`${payload}:${sig}`).toString('base64url');
    return {
      token,
      question: `What is ${a} + ${b}?`,
      expiresAt: new Date(exp).toISOString(),
    };
  }

  verifyCaptchaChallenge(token?: string, answer?: string): boolean {
    if (!token || !answer) return false;
    try {
      const decoded = Buffer.from(token, 'base64url').toString('utf8');
      const parts = decoded.split(':');
      if (parts.length !== 5) return false;
      const [aStr, bStr, nonce, expStr, sig] = parts;
      const exp = Number(expStr);
      if (!Number.isFinite(exp) || Date.now() > exp) return false;

      const payload = `${aStr}:${bStr}:${nonce}:${expStr}`;
      const expectedSig = crypto
        .createHmac('sha256', getCaptchaSecret())
        .update(payload)
        .digest('hex');

      const sigBuf = Buffer.from(sig, 'utf8');
      const expectedBuf = Buffer.from(expectedSig, 'utf8');
      if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        return false;
      }

      const expectedAnswer = Number(aStr) + Number(bStr);
      return Number(answer.trim()) === expectedAnswer;
    } catch {
      return false;
    }
  }

  async getPublicSecurityPolicy() {
    const settings = await this.getSecuritySettings();
    return {
      captchaEnabled: settings.captchaEnabled,
      challenge: settings.captchaEnabled ? this.createCaptchaChallenge() : null,
    };
  }

  async resolveRequestMeta(req?: Request, explicitMeta?: { ipAddress?: string; userAgent?: string }) {
    const settings = await this.getSecuritySettings();
    if (!req) {
      return {
        settings,
        ipAddress: normalizeIpAddress(explicitMeta?.ipAddress) || undefined,
        userAgent: explicitMeta?.userAgent?.slice(0, 512) || undefined,
      };
    }
    const ipAddress = await resolvePublicClientIp(req, settings.trustedProxies);
    const userAgent = req.headers?.['user-agent']?.slice(0, 512) || undefined;
    return { settings, ipAddress, userAgent };
  }

  async create(
    payload: CreateInquiryPayload,
    meta?: { ipAddress?: string; userAgent?: string; settings?: InquirySecuritySettings },
  ) {
    // Anti-spam honeypot check
    if (payload.website && payload.website.trim().length > 0) {
      throw new BadRequestException('Invalid inquiry submission detected.');
    }

    const settings = meta?.settings || (await this.getSecuritySettings());

    if (settings.captchaEnabled) {
      if (!this.verifyCaptchaChallenge(payload.captchaToken, payload.captchaAnswer)) {
        throw new BadRequestException('Please complete the verification challenge correctly.');
      }
    }

    const sanitizedFullName = sanitizeText(payload.fullName, 120);
    const normalizedEmail = sanitizeText(payload.email, 180).toLowerCase();
    const sanitizedPhone = sanitizeText(payload.phone, 32) || 'Not provided';
    const sanitizedOrg = sanitizeText(payload.organization, 180);
    const sanitizedCity = sanitizeText(payload.city, 100) || 'Pan-India';
    const sanitizedInquiryType = sanitizeText(payload.inquiryType, 80);
    const sanitizedOrgType = sanitizeText(payload.organizationType, 80) || null;
    const sanitizedProgramme = sanitizeText(payload.interestedProgramme, 120);
    const sanitizedTrack = sanitizeText(payload.preferredTrack, 120);
    const sanitizedMessage = sanitizeText(payload.message, 2000) || null;

    const rawNormalizedIp = normalizeIpAddress(meta?.ipAddress) || null;
    const storedIpAddress = formatStoredIpAddress(meta?.ipAddress) || null;
    const ipMatchCandidates = Array.from(
      new Set(
        [
          storedIpAddress,
          rawNormalizedIp,
          rawNormalizedIp ? `IPv4: ${rawNormalizedIp}` : null,
          rawNormalizedIp ? `IPv6: ${rawNormalizedIp}` : null,
        ].filter((v): v is string => Boolean(v)),
      ),
    );
    const userAgent = sanitizeText(meta?.userAgent, 512) || null;
    const isTrustedIp = Boolean(rawNormalizedIp && isIpInList(rawNormalizedIp, settings.trustedIps));

    const lockKeys = [
      rawNormalizedIp && !isTrustedIp ? `ip:${rawNormalizedIp}` : '',
      normalizedEmail && !isTrustedIp ? `email:${normalizedEmail}` : '',
    ];

    const executeCheckAndInsert = async (tx: any) => {
      const repo = tx.publicInquiry;
      const now = new Date();
      const windowStart = new Date(now.getTime() - settings.restrictionMinutes * 60_000);

      if (!isTrustedIp && settings.ipPreventionEnabled && ipMatchCandidates.length > 0) {
        const ipWhereFilter =
          ipMatchCandidates.length === 1
            ? ipMatchCandidates[0]
            : { in: ipMatchCandidates };
        const recentIpCount = repo.count
          ? await repo.count({
              where: {
                ipAddress: ipWhereFilter,
                submittedAt: { gte: windowStart },
              },
            })
          : (await repo.findFirst?.({
              where: {
                ipAddress: ipWhereFilter,
                submittedAt: { gte: windowStart },
              },
              select: { id: true },
            }))
            ? 1
            : 0;

        if (recentIpCount >= settings.maxSubmissionsPerIp) {
          throw new HttpException(DUPLICATE_INQUIRY_MESSAGE, HttpStatus.TOO_MANY_REQUESTS);
        }
      }

      if (!isTrustedIp && settings.emailPreventionEnabled && repo.findFirst) {
        const recentByEmail = await repo.findFirst({
          where: {
            email: normalizedEmail,
            submittedAt: { gte: windowStart },
          },
          select: { id: true },
        });
        if (recentByEmail) {
          throw new HttpException(DUPLICATE_INQUIRY_MESSAGE, HttpStatus.TOO_MANY_REQUESTS);
        }
      }

      return repo.create({
        data: {
          fullName: sanitizedFullName,
          email: normalizedEmail,
          phone: sanitizedPhone,
          organization: sanitizedOrg,
          city: sanitizedCity,
          inquiryType: sanitizedInquiryType,
          organizationType: sanitizedOrgType,
          interestedProgramme: sanitizedProgramme,
          preferredTrack: sanitizedTrack,
          message: sanitizedMessage,
          ipAddress: storedIpAddress,
          userAgent,
          submissionStatus: 'RECEIVED',
          submittedAt: now,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          inquiryType: true,
          interestedProgramme: true,
          preferredTrack: true,
          submissionStatus: true,
          submittedAt: true,
          createdAt: true,
        },
      });
    };

    const record = await withOrderedKeys(lockKeys, async () => {
      if (typeof (this.prisma as any).$transaction === 'function') {
        return (this.prisma as any).$transaction(
          async (tx: any) => executeCheckAndInsert(tx),
          { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
        );
      }
      return executeCheckAndInsert(this.prisma);
    });

    return {
      ok: true,
      inquiryId: record.id,
      message: 'Thank you! Your inquiry has been received by the CloudCentric Academy team.',
      inquiry: record,
    };
  }

  async findAll(query: FindInquiriesQuery = {}) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: Prisma.PublicInquiryWhereInput = {};

    if (query.inquiryType?.trim()) {
      where.inquiryType = query.inquiryType.trim();
    }
    if (query.preferredTrack?.trim()) {
      where.preferredTrack = query.preferredTrack.trim();
    }
    if (query.submissionStatus?.trim()) {
      where.submissionStatus = query.submissionStatus.trim();
    }
    if (query.ipAddress?.trim()) {
      where.ipAddress = { contains: query.ipAddress.trim(), mode: 'insensitive' };
    }
    if (query.dateFrom || query.dateTo) {
      const range: Prisma.DateTimeFilter = {};
      if (query.dateFrom) {
        const from = new Date(`${query.dateFrom}T00:00:00.000Z`);
        if (!Number.isNaN(from.getTime())) range.gte = from;
      }
      if (query.dateTo) {
        const to = new Date(`${query.dateTo}T23:59:59.999Z`);
        if (!Number.isNaN(to.getTime())) range.lte = to;
      }
      if (range.gte || range.lte) {
        where.submittedAt = range;
      }
    }
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { fullName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { organization: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
        { ipAddress: { contains: q, mode: 'insensitive' } },
        { preferredTrack: { contains: q, mode: 'insensitive' } },
        { inquiryType: { contains: q, mode: 'insensitive' } },
        { submissionStatus: { contains: q, mode: 'insensitive' } },
        { message: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [total, items] = await Promise.all([
      this.prisma.publicInquiry.count({ where }),
      this.prisma.publicInquiry.findMany({
        where,
        orderBy: { submittedAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          organization: true,
          city: true,
          inquiryType: true,
          organizationType: true,
          interestedProgramme: true,
          preferredTrack: true,
          message: true,
          ipAddress: true,
          userAgent: true,
          submissionStatus: true,
          submittedAt: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      items,
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async updateStatus(id: string, submissionStatus: string) {
    if (!VALID_INQUIRY_STATUSES.includes(submissionStatus as InquirySubmissionStatus)) {
      throw new BadRequestException(
        `Status must be one of: ${VALID_INQUIRY_STATUSES.join(', ')}`,
      );
    }
    const existing = await this.prisma.publicInquiry.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Inquiry not found.');
    }
    return this.prisma.publicInquiry.update({
      where: { id },
      data: { submissionStatus },
      select: {
        id: true,
        submissionStatus: true,
      },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.publicInquiry.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Inquiry not found.');
    }
    await this.prisma.publicInquiry.delete({ where: { id } });
    return { ok: true, id };
  }
}
