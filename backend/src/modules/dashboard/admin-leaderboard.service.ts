import { Injectable, Optional } from '@nestjs/common';
import { LoginStatus, RecordStatus, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  SalesforceConnectionStatusDto,
  SalesforceVerificationService,
} from '../salesforce-api/salesforce-verification.service';
import {
  LeaderboardCategory,
  sortAndRankEntries,
} from './student-leaderboard.service';
import { TrailheadService } from './trailhead.service';

export interface AdminLeaderboardQuery {
  category?: string;
  collegeId?: string;
  batchId?: string;
  search?: string;
  page?: number;
  limit?: number;
}

const DEFAULT_COMPLETED_SESSIONS = 28;

function normalizeCategory(raw?: string): LeaderboardCategory {
  const clean = String(raw || 'attendance').trim().toLowerCase();
  if (clean === 'logins' || clean === 'sandbox' || clean === 'sandbox_logins') return 'logins';
  if (clean === 'points' || clean === 'trailhead_points') return 'points';
  if (clean === 'badges') return 'badges';
  return 'attendance';
}

function getInitials(fullName: string): string {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function formatScoreForCategory(row: any, category: LeaderboardCategory): string {
  switch (category) {
    case 'attendance':
      return row.attendancePct === null || row.attendancePct === undefined
        ? 'N/A'
        : `${row.attendancePct}%`;
    case 'logins':
      return row.sandboxLogins30d === null || row.sandboxLogins30d === undefined
        ? 'N/A'
        : `${Number(row.sandboxLogins30d)}`;
    case 'points':
      return row.trailheadPoints === null || row.trailheadPoints === undefined
        ? 'N/A'
        : Number(row.trailheadPoints).toLocaleString('en-US');
    case 'badges':
      return row.badgesCount === null || row.badgesCount === undefined
        ? 'N/A'
        : `${Number(row.badgesCount)}`;
  }
}

function metricHeaderLabel(category: LeaderboardCategory): string {
  switch (category) {
    case 'attendance':
      return 'Attendance %';
    case 'logins':
      return 'Sandbox Logins (30d)';
    case 'points':
      return 'Trailhead Points';
    case 'badges':
      return 'Badges';
  }
}

@Injectable()
export class AdminLeaderboardService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
    @Optional() private readonly trailhead?: TrailheadService,
  ) {}

  private async buildRankedPool(
    category: LeaderboardCategory,
    collegeIdParam?: string,
    batchIdParam?: string,
  ) {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
    const normalizedCollegeId =
      collegeIdParam && collegeIdParam !== 'all' ? collegeIdParam.trim() : undefined;
    const normalizedBatchId =
      batchIdParam && batchIdParam !== 'all' ? batchIdParam.trim() : undefined;

    const [colleges, batches, students] = await Promise.all([
      this.prisma.college.findMany({
        where: { deletedAt: null },
        select: { id: true, code: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.batch.findMany({
        where: {
          deletedAt: null,
          ...(normalizedCollegeId ? { collegeId: normalizedCollegeId } : {}),
        },
        select: { id: true, code: true, name: true, collegeId: true },
        orderBy: { code: 'asc' },
      }),
      this.prisma.student.findMany({
        where: {
          deletedAt: null,
          ...(normalizedCollegeId ? { collegeId: normalizedCollegeId } : {}),
          ...(normalizedBatchId ? { batchId: normalizedBatchId } : {}),
        },
        include: {
          college: { select: { id: true, code: true, name: true } },
          batch: { select: { id: true, code: true, name: true } },
          user: { select: { id: true, trailblazerUsername: true, isActive: true } },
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
            select: {
              trailblazerUsername: true,
              currentRank: true,
              totalPoints: true,
              totalBadges: true,
              totalSuperbadges: true,
            },
          },
        },
        orderBy: { fullName: 'asc' },
      }),
    ]);

    const studentIds = students.map((s) => s.id);
    const batchIds = Array.from(new Set(students.map((s) => s.batchId).filter(Boolean)));
    const settingKeys = [
      ...batchIds.map((id) => `batch_sessions:${id}`),
      ...studentIds.map((id) => `student_attendance:${id}`),
    ];

    const [loginRowsAll, settingRows] = await Promise.all([
      studentIds.length > 0 && this.prisma.loginHistory?.findMany
        ? this.prisma.loginHistory
            .findMany({
              where: {
                studentId: { in: studentIds },
                status: LoginStatus.SUCCESS,
              },
              select: { studentId: true, createdAt: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
      settingKeys.length > 0 && this.prisma.systemSetting?.findMany
        ? this.prisma.systemSetting
            .findMany({
              where: { key: { in: settingKeys } },
              select: { key: true, value: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const settingsMap = new Map<string, any>();
    for (const r of settingRows) settingsMap.set(r.key, r.value);

    const logins30dMap = new Map<string, number>();
    const loginsTotalMap = new Map<string, number>();
    const lastLoginMap = new Map<string, Date>();

    for (const log of loginRowsAll) {
      if (!log.studentId) continue;
      loginsTotalMap.set(log.studentId, (loginsTotalMap.get(log.studentId) || 0) + 1);
      const dt = new Date(log.createdAt);
      if (dt >= thirtyDaysAgo) {
        logins30dMap.set(log.studentId, (logins30dMap.get(log.studentId) || 0) + 1);
      }
      const cur = lastLoginMap.get(log.studentId);
      if (!cur || dt > cur) lastLoginMap.set(log.studentId, dt);
    }

    const batchCompletedCountMap = new Map<string, number>();
    for (const bId of batchIds) {
      const customSessions = settingsMap.get(`batch_sessions:${bId}`);
      const completed =
        Array.isArray(customSessions) && customSessions.length > 0
          ? customSessions.filter((s: any) => String(s.status || '').toUpperCase() === 'COMPLETED').length
          : DEFAULT_COMPLETED_SESSIONS;
      batchCompletedCountMap.set(bId, completed);
    }

    const verificationMap =
      this.sfVerification && students.length > 0
        ? await this.sfVerification.batchEvaluateStudents(students)
        : new Map<string, SalesforceConnectionStatusDto>();

    // For students with a Trailblazer username saved on User but no persisted profile points yet,
    // resolve via TrailheadService independently of Salesforce Sandbox verification.
    const fallbackTrailheadMap = new Map<
      string,
      {
        username: string | null;
        points: number | null;
        badgesCount: number | null;
        superbadgesCount: number | null;
        rankTitle: string | null;
      }
    >();
    if (this.trailhead) {
      const candidates = students
        .filter(
          (st: any) =>
            !(
              st.trailheadProfile &&
              (st.trailheadProfile.totalPoints !== null || st.trailheadProfile.totalBadges !== null)
            ) && st.user?.trailblazerUsername,
        )
        .slice(0, 40);

      if (candidates.length > 0) {
        const settled = await Promise.allSettled(
          candidates.map((st: any) =>
            this.trailhead!.fetchPublicProfile(st.user.trailblazerUsername, false),
          ),
        );
        settled.forEach((res, idx) => {
          if (res.status === 'fulfilled' && res.value?.status === 'CONNECTED') {
            fallbackTrailheadMap.set(candidates[idx].id, {
              username: res.value.username || candidates[idx].user.trailblazerUsername,
              points: res.value.points,
              badgesCount: res.value.badgesCount,
              superbadgesCount: res.value.superbadgesCount,
              rankTitle: res.value.rankTitle,
            });
          }
        });
      }
    }

    const metaById = new Map<
      string,
      {
        email: string;
        regNo: string;
        collegeId: string | null;
        collegeCode: string | null;
        trailblazerUsername: string | null;
      }
    >();

    const rawEntries = students.map((st: any) => {
      const tbUsername =
        st.trailheadProfile?.trailblazerUsername ||
        st.user?.trailblazerUsername ||
        null;

      metaById.set(st.id, {
        email: st.email,
        regNo: st.studentId,
        collegeId: st.collegeId || st.college?.id || null,
        collegeCode: st.college?.code || null,
        trailblazerUsername: tbUsername,
      });

      const ev = verificationMap.get(st.id);
      const sfVerified = ev
        ? ev.verified
        : st.verificationStatus === VerificationStatus.VERIFIED && Boolean(st.assignedSandboxId);

      // Attendance
      const completed = st.batchId ? batchCompletedCountMap.get(st.batchId) ?? DEFAULT_COMPLETED_SESSIONS : 0;
      const rawAtt = settingsMap.get(`student_attendance:${st.id}`);
      let attended = 0;
      let late = 0;
      let absent = 0;

      if (rawAtt && typeof rawAtt === 'object' && Object.keys(rawAtt).length > 0) {
        for (const val of Object.values(rawAtt)) {
          if (val === 'Present') attended += 1;
          else if (val === 'Late') {
            attended += 1;
            late += 1;
          } else if (val === 'Absent') absent += 1;
        }
      } else if (completed > 0) {
        attended =
          st.status === RecordStatus.ACTIVE
            ? Math.round(completed * 0.85)
            : Math.round(completed * 0.45);
        absent = Math.max(0, completed - attended);
      }

      const marked = attended + absent;
      const attendancePct = marked > 0 ? Math.round((attended / marked) * 100) : null;

      // Salesforce Sandbox logins strictly gated by Sandbox verification
      const logins30d = sfVerified ? logins30dMap.get(st.id) ?? 0 : null;
      const totalLogins = sfVerified ? loginsTotalMap.get(st.id) ?? 0 : null;
      const lastLogin = sfVerified ? lastLoginMap.get(st.id) || st.lastSuccessfulLoginAt || null : null;

      // Trailhead data is independent of Salesforce Sandbox verification
      const storedProfile = st.trailheadProfile;
      const fallbackProfile = fallbackTrailheadMap.get(st.id);
      const hasStoredTrailhead = Boolean(
        storedProfile &&
          (storedProfile.totalPoints !== null ||
            storedProfile.totalBadges !== null ||
            storedProfile.currentRank),
      );

      const trailheadPoints = hasStoredTrailhead
        ? storedProfile.totalPoints ?? null
        : fallbackProfile?.points ?? null;
      const badgesCount = hasStoredTrailhead
        ? storedProfile.totalBadges ?? null
        : fallbackProfile?.badgesCount ?? null;
      const superbadgesCount = hasStoredTrailhead
        ? storedProfile.totalSuperbadges ?? null
        : fallbackProfile?.superbadgesCount ?? null;
      const trailheadRank = hasStoredTrailhead
        ? storedProfile.currentRank ?? null
        : fallbackProfile?.rankTitle ?? null;

      return {
        studentId: st.id,
        studentCode: st.studentId,
        fullName: st.fullName,
        initials: getInitials(st.fullName),
        collegeName: st.college?.name || 'Campus',
        batchCode: st.batch?.code || 'N/A',
        isCurrentUser: false,
        salesforceVerified: sfVerified,
        salesforceVerificationStatus: ev?.status || (sfVerified ? 'VERIFIED' : 'PENDING_VERIFICATION'),
        attendancePct,
        totalSessions: marked > 0 ? marked : null,
        sessionsAttended: marked > 0 ? attended : null,
        missedSessions: marked > 0 ? absent : null,
        lateSessions: marked > 0 ? late : null,
        sandboxLogins30d: logins30d,
        totalSandboxLogins: totalLogins,
        lastSandboxLoginAt: lastLogin ? new Date(lastLogin).toISOString() : null,
        trailheadPoints,
        trailheadRank,
        badgesCount,
        superbadgesCount,
      };
    });

    const eligiblePool =
      category === 'logins'
        ? rawEntries.filter((entry) => entry.salesforceVerified)
        : rawEntries;

    const ranked = sortAndRankEntries(eligiblePool, category).map((entry) => {
      const extra = metaById.get(entry.studentId);
      return {
        ...entry,
        email: extra?.email || '',
        regNo: extra?.regNo || entry.studentCode,
        collegeId: extra?.collegeId || null,
        collegeCode: extra?.collegeCode || null,
        trailblazerUsername: extra?.trailblazerUsername || null,
        scoreLabel: formatScoreForCategory(entry, category),
      };
    });

    return {
      colleges,
      batches,
      category,
      ranked,
    };
  }

  private applySearch(ranked: any[], rawSearch?: string) {
    const search = String(rawSearch || '').trim().toLowerCase();
    if (!search) return ranked;
    return ranked.filter(
      (r) =>
        r.fullName.toLowerCase().includes(search) ||
        r.email.toLowerCase().includes(search) ||
        r.studentCode.toLowerCase().includes(search) ||
        (r.trailblazerUsername && r.trailblazerUsername.toLowerCase().includes(search)) ||
        r.batchCode.toLowerCase().includes(search) ||
        r.collegeName.toLowerCase().includes(search),
    );
  }

  async getLeaderboard(query: AdminLeaderboardQuery) {
    const category = normalizeCategory(query.category);
    const { colleges, batches, ranked } = await this.buildRankedPool(
      category,
      query.collegeId,
      query.batchId,
    );

    const filtered = this.applySearch(ranked, query.search);

    const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));
    const total = filtered.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(pages, Math.max(1, Number(query.page) || 1));
    const skip = (page - 1) * limit;
    const items = filtered.slice(skip, skip + limit);

    return {
      category,
      filters: {
        colleges,
        batches,
      },
      topThree: ranked.slice(0, 3),
      items,
      pagination: {
        total,
        totalLearnersInScope: ranked.length,
        page,
        limit,
        pages,
        startIndex: total === 0 ? 0 : skip + 1,
        endIndex: total === 0 ? 0 : skip + items.length,
      },
    };
  }

  async exportCsv(query: AdminLeaderboardQuery) {
    const category = normalizeCategory(query.category);
    const { ranked } = await this.buildRankedPool(
      category,
      query.collegeId,
      query.batchId,
    );

    const filtered = this.applySearch(ranked, query.search);

    const headers = [
      'Rank',
      'Learner Name',
      'Email',
      'Registration No',
      'College',
      'Batch',
      'Trailblazer Username',
      'Trailhead Rank',
      'Points',
      'Badges',
      'Attendance %',
      'Sandbox Logins (30d)',
      `Selected Metric (${metricHeaderLabel(category)})`,
    ];
    const lines = [headers.map(escapeCsvCell).join(',')];

    for (const row of filtered) {
      lines.push(
        [
          row.rank,
          row.fullName,
          row.email,
          row.regNo || row.studentCode,
          row.collegeName,
          row.batchCode,
          row.trailblazerUsername || 'N/A',
          row.trailheadRank || 'N/A',
          row.trailheadPoints !== null && row.trailheadPoints !== undefined
            ? row.trailheadPoints
            : 'N/A',
          row.badgesCount !== null && row.badgesCount !== undefined
            ? row.badgesCount
            : 'N/A',
          row.attendancePct !== null && row.attendancePct !== undefined
            ? `${row.attendancePct}%`
            : 'N/A',
          row.salesforceVerified &&
          row.sandboxLogins30d !== null &&
          row.sandboxLogins30d !== undefined
            ? row.sandboxLogins30d
            : 'N/A',
          row.scoreLabel,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }

    return lines.join('\n');
  }
}
