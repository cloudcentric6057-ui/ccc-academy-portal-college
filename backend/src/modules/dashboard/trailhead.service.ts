import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { computeRankProgress } from '../trailhead/trailhead-rank.util';
import { fetchPublicTrailheadProfile } from '../trailhead/trailhead-public.client';

export interface TrailheadBadgeItem {
  id: string;
  name: string;
  earnedAt: string | null;
  earnedLabel: string;
  points: number | null;
  iconUrl: string | null;
  url: string | null;
  category?: string;
  description?: string | null;
  isSuperbadge?: boolean;
}

export interface TrailheadProfileResult {
  configured: boolean;
  username: string | null;
  profileUrl?: string | null;
  status: 'CONNECTED' | 'NOT_CONFIGURED' | 'UNAVAILABLE';
  points: number | null;
  badgesCount: number | null;
  trailsCount: number | null;
  superbadgesCount: number | null;
  certificationCount?: number | null;
  rankTitle: string | null;
  recentBadges: TrailheadBadgeItem[];
  lastSyncedAt?: string | null;
  error?: string;
}

function formatEarnedDate(raw?: Date | string | null): string {
  if (!raw) return 'Earned date unavailable';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Earned date unavailable';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
  }).format(d);
}

@Injectable()
export class TrailheadService {
  private readonly logger = new Logger(TrailheadService.name);
  private readonly cache = new Map<string, { expiresAt: number; data: TrailheadProfileResult }>();

  constructor(@Optional() private readonly prisma?: PrismaService) {}

  clearCache() {
    this.cache.clear();
  }

  private async readFromDb(clean: string): Promise<TrailheadProfileResult | null> {
    if (!this.prisma?.studentTrailheadProfile?.findFirst) return null;
    const record = await this.prisma.studentTrailheadProfile
      .findFirst({
        where: { trailblazerUsername: { equals: clean, mode: 'insensitive' } },
        include: {
          badges: { orderBy: [{ earnedAt: 'desc' }, { createdAt: 'desc' }], take: 100 },
        },
      })
      .catch(() => null);

    if (!record || (record.totalPoints === null && record.totalBadges === null)) return null;

    const rankInfo = computeRankProgress(
      record.totalPoints,
      record.totalBadges,
      record.currentRank,
    );
    return {
      configured: true,
      username: record.trailblazerUsername,
      profileUrl: record.profileUrl,
      status: 'CONNECTED',
      points: record.totalPoints,
      badgesCount: record.totalBadges,
      trailsCount: record.totalTrailsCompleted,
      superbadgesCount: record.totalSuperbadges,
      certificationCount: record.certificationCount,
      rankTitle: rankInfo.currentRank,
      lastSyncedAt: record.lastSyncedAt ? record.lastSyncedAt.toISOString() : null,
      recentBadges: record.badges.map((b) => ({
        id: b.id,
        name: b.badgeName,
        earnedAt: b.earnedAt ? b.earnedAt.toISOString() : null,
        earnedLabel: formatEarnedDate(b.earnedAt),
        points: b.pointsAwarded,
        iconUrl: b.badgeImageUrl,
        url: b.sourceUrl,
        category: b.badgeCategory,
        description: b.badgeDescription,
        isSuperbadge: b.isSuperbadge || b.badgeCategory === 'SUPERBADGES',
      })),
    };
  }

  /**
   * Resolves public Trailhead profile details for a given Trailblazer username directly from
   * Salesforce's public Trailhead GraphQL API (no Sandbox required) and persisted DB records.
   */
  async fetchPublicProfile(
    rawUsername?: string | null,
    forceRefresh = false,
  ): Promise<TrailheadProfileResult> {
    const clean = String(rawUsername || '').trim().replace(/^@/, '');
    if (!clean) {
      return {
        configured: false,
        username: null,
        profileUrl: null,
        status: 'NOT_CONFIGURED',
        points: null,
        badgesCount: null,
        trailsCount: null,
        superbadgesCount: null,
        certificationCount: null,
        rankTitle: null,
        recentBadges: [],
      };
    }

    const cacheKey = clean.toLowerCase();
    const cached = this.cache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }

    if (!forceRefresh) {
      const dbResult = await this.readFromDb(clean);
      if (dbResult) {
        this.cache.set(cacheKey, { expiresAt: Date.now() + 15 * 60_000, data: dbResult });
        return dbResult;
      }
    }

    // Direct public Trailhead profile lookup (no Sandbox needed)
    if (!process.env.VITEST || forceRefresh) {
      const live = await fetchPublicTrailheadProfile(clean, this.logger);
      if (live.found && !live.isPrivate && live.payload) {
        const rankInfo = computeRankProgress(
          live.payload.totalPoints,
          live.payload.totalBadges,
          live.payload.currentRank,
        );
        const liveResult: TrailheadProfileResult = {
          configured: true,
          username: live.slug,
          profileUrl: `https://www.salesforce.com/trailblazer/${encodeURIComponent(live.slug)}`,
          status: 'CONNECTED',
          points: live.payload.totalPoints ?? null,
          badgesCount: live.payload.totalBadges ?? null,
          trailsCount: live.payload.totalTrailsCompleted ?? null,
          superbadgesCount: live.payload.totalSuperbadges ?? null,
          certificationCount: live.payload.certificationCount ?? null,
          rankTitle: rankInfo.currentRank,
          lastSyncedAt: new Date().toISOString(),
          recentBadges: (live.payload.badges || []).slice(0, 100).map((b, idx) => ({
            id: `${live.slug}-b-${idx}`,
            name: b.badgeName,
            earnedAt: b.earnedAt || null,
            earnedLabel: b.earnedAt ? formatEarnedDate(b.earnedAt) : 'Verified badge',
            points: b.pointsAwarded ?? null,
            iconUrl: b.badgeImageUrl || null,
            url: b.sourceUrl || null,
            category: b.badgeCategory,
            description: b.badgeDescription || null,
            isSuperbadge: Boolean(b.isSuperbadge),
          })),
        };
        this.cache.set(cacheKey, { expiresAt: Date.now() + 15 * 60_000, data: liveResult });
        return liveResult;
      }
    }

    // Non-destructive fallback to persisted DB record if live public fetch is unavailable
    const fallbackDb = await this.readFromDb(clean);
    if (fallbackDb) {
      return fallbackDb;
    }

    return {
      configured: true,
      username: clean,
      profileUrl: `https://www.salesforce.com/trailblazer/${encodeURIComponent(clean)}`,
      status: 'UNAVAILABLE',
      points: null,
      badgesCount: null,
      trailsCount: null,
      superbadgesCount: null,
      certificationCount: null,
      rankTitle: null,
      recentBadges: [],
      error: 'Unable to fetch public Trailhead profile details right now.',
    };
  }
}
