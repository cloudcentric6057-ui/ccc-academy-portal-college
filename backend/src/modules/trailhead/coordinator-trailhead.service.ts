import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import {
  SalesforceConnectionStatusDto,
  SalesforceVerificationService,
  SF_STATUS_LABELS,
} from '../salesforce-api/salesforce-verification.service';
import { fetchPublicTrailheadProfile } from './trailhead-public.client';
import { persistTrailheadSyncPayload } from './trailhead-persistence.helper';

export interface CoordinatorTrailheadQuery {
  batchId?: string;
  rank?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
  page?: number;
  limit?: number;
}

const RANK_COLORS: Record<string, string> = {
  Hiker: '#CBD5E1',
  Explorer: '#1E88E5',
  Adventurer: '#0EA5E9',
  Mountaineer: '#8B5CF6',
  Expeditioner: '#F59E0B',
  Ranger: '#10B981',
  'All Star Ranger': '#059669',
  Scout: '#94A3B8',
};

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function getInitials(fullName: string): string {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function toIsoDay(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDay(date: Date): string {
  return `${date.getUTCDate()} ${SHORT_MONTHS[date.getUTCMonth()]}`;
}

function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

@Injectable()
export class CoordinatorTrailheadService {
  private readonly logger = new Logger(CoordinatorTrailheadService.name);
  private readonly syncLocks = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
  ) {}

  private assertCoordinatorCollege(user: AuthenticatedContextUser): string {
    if (!user?.collegeId) {
      throw new ForbiddenException('Your coordinator account is not associated with a college.');
    }
    return user.collegeId;
  }

  private async loadDataset(user: AuthenticatedContextUser, batchIdParam?: string) {
    const collegeId = this.assertCoordinatorCollege(user);
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000);
    const eightyFourDaysAgo = new Date(now.getTime() - 84 * 86_400_000);
    const normalizedBatchId =
      batchIdParam && batchIdParam !== 'all' ? batchIdParam.trim() : undefined;

    const [college, batches, students] = await Promise.all([
      this.prisma.college.findUnique({
        where: { id: collegeId },
        select: { id: true, name: true, code: true },
      }),
      this.prisma.batch.findMany({
        where: { collegeId, deletedAt: null },
        select: { id: true, code: true, name: true },
        orderBy: { code: 'asc' },
      }),
      this.prisma.student.findMany({
        where: {
          collegeId,
          deletedAt: null,
          ...(normalizedBatchId ? { batchId: normalizedBatchId } : {}),
        },
        include: {
          user: { select: { id: true, trailblazerUsername: true } },
          batch: { select: { id: true, code: true, name: true } },
          assignedSandbox: {
            select: {
              id: true,
              name: true,
              orgId: true,
              instanceUrl: true,
              orgKind: true,
              sandboxType: true,
              status: true,
            },
          },
          trailheadProfile: {
            include: {
              badges: {
                where: { earnedAt: { gte: eightyFourDaysAgo } },
                select: { pointsAwarded: true, earnedAt: true },
              },
              syncLogs: {
                where: { syncedAt: { gte: eightyFourDaysAgo } },
                orderBy: { syncedAt: 'asc' },
                select: { pointsBefore: true, pointsAfter: true, syncedAt: true },
              },
            },
          },
        },
        orderBy: { fullName: 'asc' },
      }),
    ]);

    if (!college) {
      throw new NotFoundException('Assigned college not found.');
    }

    // Build 12-week buckets ending today
    const weekBuckets: Array<{
      startIso: string;
      endIso: string;
      weekLabel: string;
      points: number;
    }> = [];
    for (let w = 11; w >= 0; w -= 1) {
      const end = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - w * 7),
      );
      const start = new Date(end.getTime() - 6 * 86_400_000);
      weekBuckets.push({
        startIso: toIsoDay(start),
        endIso: toIsoDay(end),
        weekLabel: formatShortDay(end),
        points: 0,
      });
    }

    const verificationMap =
      this.sfVerification && students.length > 0
        ? await this.sfVerification.batchEvaluateStudents(students)
        : new Map<string, SalesforceConnectionStatusDto>();

    let totalPoints = 0;
    let totalBadges = 0;
    let totalTrailsCompleted = 0;
    let totalSuperbadges = 0;
    let linkedProfilesCount = 0;
    let verifiedStudentsCount = 0;
    let latestSyncedMs: number | null = null;
    const rankCounts = new Map<string, number>();

    const rows = students.map((st: any) => {
      const ev = verificationMap.get(st.id);
      const sfVerified = ev ? ev.verified : st.verificationStatus === VerificationStatus.VERIFIED;
      const sfStatus = ev?.status || (sfVerified ? 'VERIFIED' : 'PENDING_VERIFICATION');
      const sfLabel = ev?.statusLabel || SF_STATUS_LABELS[sfStatus] || 'Pending Verification';

      if (sfVerified) verifiedStudentsCount += 1;
      const th = st.trailheadProfile;
      const username = (
        th?.trailblazerUsername ||
        st.user?.trailblazerUsername ||
        ''
      ).trim();
      const linked = Boolean(username);
      if (linked) linkedProfilesCount += 1;

      const pts = typeof th?.totalPoints === 'number' ? th.totalPoints : null;
      const badges = typeof th?.totalBadges === 'number' ? th.totalBadges : null;
      const trails = typeof th?.totalTrailsCompleted === 'number' ? th.totalTrailsCompleted : null;
      const superbadges = typeof th?.totalSuperbadges === 'number' ? th.totalSuperbadges : null;
      const rank = th?.currentRank || (linked ? 'Scout' : null);

      if (pts !== null) totalPoints += pts;
      if (badges !== null) totalBadges += badges;
      if (trails !== null) totalTrailsCompleted += trails;
      if (superbadges !== null) totalSuperbadges += superbadges;
      if (rank) {
        rankCounts.set(rank, (rankCounts.get(rank) || 0) + 1);
      }

      if (th?.lastSyncedAt) {
        const ms = new Date(th.lastSyncedAt).getTime();
        if (!Number.isNaN(ms) && (latestSyncedMs === null || ms > latestSyncedMs)) {
          latestSyncedMs = ms;
        }
      }

      // Compute authentic 7-day gain from dated badges or sync logs in last 7 days
      let sevenDayGain: number | null = linked && pts !== null ? 0 : null;
      const datedBadges = Array.isArray(th?.badges) ? th.badges : [];
      const syncLogs = Array.isArray(th?.syncLogs) ? th.syncLogs : [];

      if (datedBadges.length > 0) {
        let gain7d = 0;
        for (const b of datedBadges) {
          if (!b.earnedAt || typeof b.pointsAwarded !== 'number') continue;
          const earnedDt = new Date(b.earnedAt);
          if (earnedDt >= sevenDaysAgo) {
            gain7d += b.pointsAwarded;
          }
          const earnedDay = toIsoDay(earnedDt);
          for (const bucket of weekBuckets) {
            if (earnedDay >= bucket.startIso && earnedDay <= bucket.endIso) {
              bucket.points += b.pointsAwarded;
              break;
            }
          }
        }
        sevenDayGain = gain7d;
      } else if (syncLogs.length > 0) {
        let gain7d = 0;
        for (const log of syncLogs) {
          if (typeof log.pointsBefore === 'number' && typeof log.pointsAfter === 'number') {
            const delta = Math.max(0, log.pointsAfter - log.pointsBefore);
            const syncDt = new Date(log.syncedAt);
            if (syncDt >= sevenDaysAgo) gain7d += delta;
            const syncDay = toIsoDay(syncDt);
            for (const bucket of weekBuckets) {
              if (syncDay >= bucket.startIso && syncDay <= bucket.endIso) {
                bucket.points += delta;
                break;
              }
            }
          }
        }
        sevenDayGain = gain7d;
      }

      return {
        id: st.id,
        studentId: st.studentId,
        fullName: st.fullName,
        initials: getInitials(st.fullName),
        email: st.email,
        batchId: st.batchId,
        batchCode: st.batch?.code || 'N/A',
        salesforceVerified: sfVerified,
        salesforceVerificationStatus: sfStatus,
        salesforceVerificationLabel: sfLabel,
        trailblazerUsername: username || null,
        profileUrl: username ? `https://www.salesforce.com/trailblazer/${username}` : null,
        linked,
        rank,
        totalPoints: pts,
        totalBadges: badges,
        totalTrailsCompleted: trails,
        totalSuperbadges: superbadges,
        sevenDayGain,
        lastSyncedAt: th?.lastSyncedAt ? new Date(th.lastSyncedAt).toISOString() : null,
      };
    });

    const totalStudentsCount = students.length;
    const avgPoints =
      totalStudentsCount > 0 ? Math.round(totalPoints / totalStudentsCount) : 0;

    const totalRanked = Array.from(rankCounts.values()).reduce((a, b) => a + b, 0);
    const rankDistribution = Array.from(rankCounts.entries())
      .map(([rank, count]) => ({
        rank,
        count,
        pct: totalRanked > 0 ? Math.round((count / totalRanked) * 100) : 0,
        color: RANK_COLORS[rank] || '#64748B',
      }))
      .sort((a, b) => b.count - a.count);

    return {
      college,
      batches,
      summary: {
        totalPoints,
        avgPoints,
        totalBadges,
        totalTrailsCompleted,
        totalSuperbadges,
        linkedProfilesCount,
        totalStudentsCount,
        lastSyncedAt: latestSyncedMs !== null ? new Date(latestSyncedMs).toISOString() : null,
      },
      weeklyPoints: weekBuckets,
      rankDistribution,
      totalRankedStudents: totalRanked,
      availableRanks: Array.from(rankCounts.keys()),
      rows,
    };
  }

  private filterAndSort(rows: any[], query: CoordinatorTrailheadQuery) {
    const search = String(query.search || '').trim().toLowerCase();
    const rankFilter = String(query.rank || 'all').trim();

    let filtered = rows.filter((r) => {
      if (rankFilter && rankFilter.toLowerCase() !== 'all') {
        if ((r.rank || '').toLowerCase() !== rankFilter.toLowerCase()) return false;
      }
      if (search) {
        const hit =
          r.fullName.toLowerCase().includes(search) ||
          (r.trailblazerUsername || '').toLowerCase().includes(search) ||
          r.email.toLowerCase().includes(search) ||
          r.batchCode.toLowerCase().includes(search);
        if (!hit) return false;
      }
      return true;
    });

    const sortBy = String(query.sortBy || 'name');
    const dir = String(query.sortOrder || 'asc').toLowerCase() === 'desc' ? -1 : 1;

    filtered = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'points':
          return dir * ((a.totalPoints ?? -1) - (b.totalPoints ?? -1));
        case 'badges':
          return dir * ((a.totalBadges ?? -1) - (b.totalBadges ?? -1));
        case 'trails':
          return dir * ((a.totalTrailsCompleted ?? -1) - (b.totalTrailsCompleted ?? -1));
        case 'superbadges':
          return dir * ((a.totalSuperbadges ?? -1) - (b.totalSuperbadges ?? -1));
        case 'sevenDayGain':
          return dir * ((a.sevenDayGain ?? -1) - (b.sevenDayGain ?? -1));
        case 'rank':
          return dir * (a.rank || '').localeCompare(b.rank || '');
        case 'name':
        default:
          return dir * a.fullName.localeCompare(b.fullName);
      }
    });

    return filtered;
  }

  async getOverview(user: AuthenticatedContextUser, query: CoordinatorTrailheadQuery) {
    const dataset = await this.loadDataset(user, query.batchId);
    const filtered = this.filterAndSort(dataset.rows, query);

    const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
    const total = filtered.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(pages, Math.max(1, Number(query.page) || 1));
    const skip = (page - 1) * limit;
    const items = filtered.slice(skip, skip + limit);

    return {
      college: dataset.college,
      summary: dataset.summary,
      weeklyPoints: dataset.weeklyPoints,
      rankDistribution: dataset.rankDistribution,
      totalRankedStudents: dataset.totalRankedStudents,
      filters: {
        batches: dataset.batches,
        ranks: dataset.availableRanks,
      },
      items,
      pagination: {
        total,
        page,
        limit,
        pages,
        startIndex: total === 0 ? 0 : skip + 1,
        endIndex: total === 0 ? 0 : skip + items.length,
      },
    };
  }

  async exportCsv(user: AuthenticatedContextUser, query: CoordinatorTrailheadQuery) {
    const dataset = await this.loadDataset(user, query.batchId);
    const filtered = this.filterAndSort(dataset.rows, query);

    const headers = [
      'Student Name',
      'Email',
      'Batch',
      'Trailblazer Username',
      'Trailhead Rank',
      'Total Points',
      'Badges',
      'Trails Completed',
      'Superbadges',
      '7-day Points Gain',
      'Last Synced Date',
    ];
    const lines = [headers.map(escapeCsvCell).join(',')];

    for (const r of filtered) {
      lines.push(
        [
          r.fullName,
          r.email,
          r.batchCode,
          r.trailblazerUsername || 'Unlinked',
          r.rank || 'Unavailable',
          r.totalPoints ?? 'Unavailable',
          r.totalBadges ?? 'Unavailable',
          r.totalTrailsCompleted ?? 'Unavailable',
          r.totalSuperbadges ?? 'Unavailable',
          r.sevenDayGain !== null ? r.sevenDayGain : 'Unavailable',
          r.lastSyncedAt ? new Date(r.lastSyncedAt).toISOString() : 'Never',
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }
    return lines.join('\n');
  }

  async refreshFromSalesforce(
    user: AuthenticatedContextUser,
    batchIdParam?: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const collegeId = this.assertCoordinatorCollege(user);
    if (this.syncLocks.has(collegeId)) {
      throw new ConflictException(
        'Trailhead refresh from Salesforce is already in progress for your college.',
      );
    }

    this.syncLocks.add(collegeId);
    try {
      const normalizedBatchId =
        batchIdParam && batchIdParam !== 'all' ? batchIdParam.trim() : undefined;

      const students = await this.prisma.student.findMany({
        where: {
          collegeId,
          deletedAt: null,
          ...(normalizedBatchId ? { batchId: normalizedBatchId } : {}),
        },
        include: {
          user: { select: { id: true, trailblazerUsername: true } },
          assignedSandbox: {
            select: {
              id: true,
              name: true,
              orgId: true,
              instanceUrl: true,
              orgKind: true,
              sandboxType: true,
              status: true,
            },
          },
          trailheadProfile: {
            include: {
              badges: { select: { badgeName: true } },
              certifications: { select: { certificationName: true } },
            },
          },
        },
        orderBy: { fullName: 'asc' },
      });

      const refreshVerMap =
        this.sfVerification && students.length > 0
          ? await this.sfVerification.batchEvaluateStudents(students)
          : new Map<string, SalesforceConnectionStatusDto>();

      let syncedCount = 0;
      let skippedCount = 0;
      let failedCount = 0;

      const CHUNK_SIZE = 4;
      for (let i = 0; i < students.length; i += CHUNK_SIZE) {
        const chunk = students.slice(i, i + CHUNK_SIZE);
        await Promise.all(
          chunk.map(async (st: any) => {
            const slug =
              st.trailheadProfile?.trailblazerUsername || st.user?.trailblazerUsername || '';
            if (!slug) {
              skippedCount += 1;
              return;
            }
            try {
              const publicRes = await fetchPublicTrailheadProfile(slug);
              if (!publicRes.found || !publicRes.payload) {
                failedCount += 1;
                return;
              }
              let profile = st.trailheadProfile;
              if (!profile && this.prisma.studentTrailheadProfile?.upsert) {
                profile = await this.prisma.studentTrailheadProfile.upsert({
                  where: { studentId: st.id },
                  create: {
                    studentId: st.id,
                    trailblazerUsername: slug,
                    profileUrl: `https://www.salesforce.com/trailblazer/${slug}`,
                    syncStatus: 'CONNECTED',
                    syncSource: 'PUBLIC_TRAILHEAD_API',
                  },
                  update: { trailblazerUsername: slug },
                  include: {
                    badges: { select: { badgeName: true } },
                    certifications: { select: { certificationName: true } },
                  },
                });
              }
              if (profile) {
                await persistTrailheadSyncPayload(this.prisma, {
                  studentId: st.id,
                  profile,
                  payload: publicRes.payload,
                  syncSource: 'PUBLIC_TRAILHEAD_API',
                  syncMessage: 'Synchronized via Coordinator Trailhead Tracking.',
                });
              }
              syncedCount += 1;
            } catch (err: any) {
              failedCount += 1;
              this.logger.warn(`Trailhead refresh failed for ${st.id}: ${err?.message || err}`);
            }
          }),
        );
      }

      await this.auditLogs.logAction({
        userId: user.userId,
        collegeId,
        action: 'COORDINATOR_TRAILHEAD_REFRESH',
        metadata: {
          batchId: normalizedBatchId || 'all',
          totalAttempted: students.length,
          syncedCount,
          skippedCount,
          failedCount,
        },
        ...meta,
      });

      return {
        totalAttempted: students.length,
        syncedCount,
        skippedCount,
        failedCount,
        syncedAt: new Date().toISOString(),
      };
    } finally {
      this.syncLocks.delete(collegeId);
    }
  }
}
