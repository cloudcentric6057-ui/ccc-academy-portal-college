import { ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { LoginStatus, RecordStatus, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import {
  SalesforceConnectionStatusDto,
  SalesforceVerificationService,
} from '../salesforce-api/salesforce-verification.service';
import {
  LeaderboardCategory,
  sortAndRankEntries,
} from './student-leaderboard.service';

export interface CoordinatorLeaderboardQuery {
  category?: string;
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
      return `${row.attendancePct ?? 0}%`;
    case 'logins':
      return `${Number(row.sandboxLogins30d ?? 0)}`;
    case 'points':
      return Number(row.trailheadPoints ?? 0).toLocaleString('en-US');
    case 'badges':
      return `${Number(row.badgesCount ?? 0)}`;
  }
}

@Injectable()
export class CoordinatorLeaderboardService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
  ) {}

  private assertCoordinatorCollege(user: AuthenticatedContextUser): string {
    if (!user?.collegeId) {
      throw new ForbiddenException('Your coordinator account is not associated with a college.');
    }
    return user.collegeId;
  }

  private async buildRankedPool(
    user: AuthenticatedContextUser,
    category: LeaderboardCategory,
    batchIdParam?: string,
  ) {
    const collegeId = this.assertCoordinatorCollege(user);
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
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

    if (!college) {
      throw new NotFoundException('Assigned college not found.');
    }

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
                collegeId,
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
      const completed = Array.isArray(customSessions) && customSessions.length > 0
        ? customSessions.filter((s: any) => String(s.status || '').toUpperCase() === 'COMPLETED').length
        : DEFAULT_COMPLETED_SESSIONS;
      batchCompletedCountMap.set(bId, completed);
    }

    const verificationMap =
      this.sfVerification && students.length > 0
        ? await this.sfVerification.batchEvaluateStudents(students)
        : new Map<string, SalesforceConnectionStatusDto>();

    const emailById = new Map<string, string>();
    const regNoById = new Map<string, string>();

    const rawEntries = students.map((st: any) => {
      emailById.set(st.id, st.email);
      regNoById.set(st.id, st.studentId);

      const ev = verificationMap.get(st.id);
      const sfVerified = ev ? ev.verified : st.verificationStatus === VerificationStatus.VERIFIED;

      const completed = batchCompletedCountMap.get(st.batchId) ?? DEFAULT_COMPLETED_SESSIONS;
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
      const attendancePct = marked > 0 ? Math.round((attended / marked) * 100) : 0;

      const logins30d = sfVerified ? logins30dMap.get(st.id) || 0 : null;
      const totalLogins = sfVerified ? loginsTotalMap.get(st.id) || 0 : null;
      const lastLogin = sfVerified ? lastLoginMap.get(st.id) || st.lastSuccessfulLoginAt || null : null;

      return {
        studentId: st.id,
        studentCode: st.studentId,
        fullName: st.fullName,
        initials: getInitials(st.fullName),
        collegeName: college.name,
        batchCode: st.batch?.code || 'N/A',
        isCurrentUser: false,
        salesforceVerified: sfVerified,
        salesforceVerificationStatus: ev?.status || (sfVerified ? 'VERIFIED' : 'PENDING_VERIFICATION'),
        attendancePct,
        totalSessions: marked,
        sessionsAttended: attended,
        missedSessions: absent,
        lateSessions: late,
        sandboxLogins30d: logins30d,
        totalSandboxLogins: totalLogins,
        lastSandboxLoginAt: lastLogin ? new Date(lastLogin).toISOString() : null,
        trailheadPoints: st.trailheadProfile?.totalPoints ?? 0,
        trailheadRank: st.trailheadProfile?.currentRank || 'Scout',
        badgesCount: st.trailheadProfile?.totalBadges ?? 0,
        superbadgesCount: st.trailheadProfile?.totalSuperbadges ?? 0,
      };
    });

    const eligiblePool =
      category === 'logins'
        ? rawEntries.filter((entry) => entry.salesforceVerified)
        : rawEntries;

    const ranked = sortAndRankEntries(eligiblePool, category).map((entry) => ({
      ...entry,
      email: emailById.get(entry.studentId) || '',
      regNo: regNoById.get(entry.studentId) || entry.studentCode,
      scoreLabel: formatScoreForCategory(entry, category),
    }));

    return {
      college,
      batches,
      category,
      ranked,
    };
  }

  async getLeaderboard(
    user: AuthenticatedContextUser,
    query: CoordinatorLeaderboardQuery,
  ) {
    const category = normalizeCategory(query.category);
    const { college, batches, ranked } = await this.buildRankedPool(
      user,
      category,
      query.batchId,
    );

    const search = String(query.search || '').trim().toLowerCase();
    const filtered = search
      ? ranked.filter(
          (r) =>
            r.fullName.toLowerCase().includes(search) ||
            r.email.toLowerCase().includes(search) ||
            r.studentCode.toLowerCase().includes(search) ||
            r.batchCode.toLowerCase().includes(search),
        )
      : ranked;

    const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));
    const total = filtered.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(pages, Math.max(1, Number(query.page) || 1));
    const skip = (page - 1) * limit;
    const items = filtered.slice(skip, skip + limit);

    return {
      college,
      category,
      filters: {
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

  async exportCsv(
    user: AuthenticatedContextUser,
    query: CoordinatorLeaderboardQuery,
  ) {
    const category = normalizeCategory(query.category);
    const { ranked } = await this.buildRankedPool(user, category, query.batchId);

    const search = String(query.search || '').trim().toLowerCase();
    const filtered = search
      ? ranked.filter(
          (r) =>
            r.fullName.toLowerCase().includes(search) ||
            r.email.toLowerCase().includes(search) ||
            r.studentCode.toLowerCase().includes(search) ||
            r.batchCode.toLowerCase().includes(search),
        )
      : ranked;

    const headers = [
      'Rank',
      'Learner Name',
      'Email',
      'Batch',
      'Trailhead Rank',
      'Points',
      'Badges',
      'Attendance %',
      'Sandbox Logins (30d)',
    ];
    const lines = [headers.map(escapeCsvCell).join(',')];

    for (const row of filtered) {
      lines.push(
        [
          row.rank,
          row.fullName,
          row.email,
          row.batchCode,
          row.trailheadRank || 'Scout',
          row.trailheadPoints ?? 0,
          row.badgesCount ?? 0,
          `${row.attendancePct ?? 0}%`,
          row.sandboxLogins30d ?? 0,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }

    return lines.join('\n');
  }
}
