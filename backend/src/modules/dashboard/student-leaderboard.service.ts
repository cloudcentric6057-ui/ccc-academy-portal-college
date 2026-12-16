import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { LoginStatus, RecordStatus, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { SalesforceVerificationService } from '../salesforce-api/salesforce-verification.service';
import { TrailheadService } from './trailhead.service';

export type LeaderboardScope = 'batch' | 'college';
export type LeaderboardCategory = 'attendance' | 'logins' | 'points' | 'badges';

export interface LeaderboardEntry {
  rank: number;
  studentId: string;
  studentCode: string;
  fullName: string;
  initials: string;
  collegeName: string;
  batchCode: string;
  isCurrentUser: boolean;
  salesforceVerified?: boolean;
  salesforceVerificationStatus?: string;
  attendancePct: number | null;
  totalSessions: number | null;
  sessionsAttended: number | null;
  missedSessions: number | null;
  lateSessions: number | null;
  sandboxLogins30d: number | null;
  totalSandboxLogins: number | null;
  lastSandboxLoginAt: string | null;
  trailheadPoints: number | null;
  trailheadRank: string | null;
  badgesCount: number | null;
  superbadgesCount: number | null;
}

function computeInitials(name: string): string {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function metricValue(entry: Omit<LeaderboardEntry, 'rank'>, category: LeaderboardCategory): number {
  switch (category) {
    case 'attendance':
      return entry.attendancePct ?? -1;
    case 'logins':
      return entry.sandboxLogins30d ?? -1;
    case 'points':
      return entry.trailheadPoints ?? -1;
    case 'badges':
      return entry.badgesCount ?? -1;
  }
}

function secondaryValue(entry: Omit<LeaderboardEntry, 'rank'>, category: LeaderboardCategory): number {
  switch (category) {
    case 'attendance':
      return entry.sessionsAttended ?? entry.trailheadPoints ?? -1;
    case 'logins':
      return entry.totalSandboxLogins ?? -1;
    case 'points':
      return entry.badgesCount ?? -1;
    case 'badges':
      return entry.superbadgesCount ?? entry.trailheadPoints ?? -1;
  }
}

function tertiaryValue(entry: Omit<LeaderboardEntry, 'rank'>, category: LeaderboardCategory): number {
  switch (category) {
    case 'attendance':
      return entry.trailheadPoints ?? -1;
    case 'logins':
      return entry.attendancePct ?? -1;
    case 'points':
      return entry.attendancePct ?? -1;
    case 'badges':
      return entry.trailheadPoints ?? -1;
  }
}

export function sortAndRankEntries(
  rawEntries: Array<Omit<LeaderboardEntry, 'rank'>>,
  category: LeaderboardCategory,
): LeaderboardEntry[] {
  const sorted = [...rawEntries].sort((a, b) => {
    const primaryDiff = metricValue(b, category) - metricValue(a, category);
    if (primaryDiff !== 0) return primaryDiff;

    const secDiff = secondaryValue(b, category) - secondaryValue(a, category);
    if (secDiff !== 0) return secDiff;

    const terDiff = tertiaryValue(b, category) - tertiaryValue(a, category);
    if (terDiff !== 0) return terDiff;

    return a.studentCode.localeCompare(b.studentCode);
  });

  return sorted.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

@Injectable()
export class StudentLeaderboardService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly trailhead?: TrailheadService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
  ) {}

  async getStudentLeaderboard(
    user: AuthenticatedContextUser,
    opts?: { scope?: string; category?: string },
  ) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const scope: LeaderboardScope = opts?.scope === 'college' ? 'college' : 'batch';
    const category: LeaderboardCategory =
      opts?.category === 'logins' ||
      opts?.category === 'points' ||
      opts?.category === 'badges'
        ? opts.category
        : 'attendance';

    const me = await this.prisma.student.findUnique({
      where: { id: user.studentId },
      select: {
        id: true,
        batchId: true,
        collegeId: true,
        batch: { select: { id: true, code: true, name: true } },
        college: { select: { id: true, code: true, name: true } },
      },
    });
    if (!me) throw new NotFoundException('Student profile not found.');

    const peers = await this.prisma.student.findMany({
      where: {
        deletedAt: null,
        status: RecordStatus.ACTIVE,
        ...(scope === 'batch' ? { batchId: me.batchId } : { collegeId: me.collegeId }),
      },
      select: {
        id: true,
        userId: true,
        studentId: true,
        fullName: true,
        batchId: true,
        collegeId: true,
        verificationStatus: true,
        assignedSandboxId: true,
        salesforceUsername: true,
        salesforceEmail: true,
        salesforceUserId: true,
        salesforceOrganizationId: true,
        salesforceSandboxName: true,
        lastLoginAttemptAt: true,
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
        batch: { select: { id: true, code: true, name: true } },
        college: { select: { id: true, name: true, code: true } },
        user: { select: { id: true, trailblazerUsername: true, isActive: true } },
      },
      orderBy: { fullName: 'asc' },
    });

    const activePeers = peers.filter((p) => p.user?.isActive !== false);
    const peerIds = activePeers.map((p) => p.id);

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86400_000);

    const logins30dMap = new Map<string, number>();
    const totalLoginsMap = new Map<string, number>();
    const lastLoginMap = new Map<string, string>();

    if (peerIds.length > 0 && this.prisma.loginHistory?.groupBy) {
      const [counts30d, countsTotal] = await Promise.all([
        this.prisma.loginHistory
          .groupBy({
            by: ['studentId'],
            where: {
              studentId: { in: peerIds },
              status: LoginStatus.SUCCESS,
              createdAt: { gte: thirtyDaysAgo },
            },
            _count: { _all: true },
          })
          .catch(() => []),
        this.prisma.loginHistory
          .groupBy({
            by: ['studentId'],
            where: {
              studentId: { in: peerIds },
              status: LoginStatus.SUCCESS,
            },
            _count: { _all: true },
            _max: { createdAt: true },
          })
          .catch(() => []),
      ]);

      for (const row of counts30d) {
        if (row.studentId) logins30dMap.set(row.studentId, row._count._all);
      }
      for (const row of countsTotal) {
        if (row.studentId) {
          totalLoginsMap.set(row.studentId, row._count._all);
          if (row._max?.createdAt) {
            lastLoginMap.set(row.studentId, new Date(row._max.createdAt).toISOString());
          }
        }
      }
    }

    // Load optional SystemSetting attendance & batch session overrides
    const batchIds = Array.from(new Set(activePeers.map((p) => p.batchId).filter(Boolean)));
    const batchSessionsMap = new Map<string, any[]>();
    const studentAttendanceMap = new Map<string, Record<string, string>>();

    if (peerIds.length > 0 && this.prisma.systemSetting?.findMany) {
      const settingKeys = [
        ...batchIds.map((bId) => `batch_sessions:${bId}`),
        ...peerIds.map((sId) => `student_attendance:${sId}`),
      ];
      const settings = await this.prisma.systemSetting
        .findMany({ where: { key: { in: settingKeys } } })
        .catch(() => []);

      for (const s of settings) {
        if (s.key.startsWith('batch_sessions:') && Array.isArray(s.value)) {
          batchSessionsMap.set(s.key.replace('batch_sessions:', ''), s.value);
        } else if (s.key.startsWith('student_attendance:') && s.value && typeof s.value === 'object') {
          studentAttendanceMap.set(
            s.key.replace('student_attendance:', ''),
            s.value as Record<string, string>,
          );
        }
      }
    }

    const verificationMap =
      this.sfVerification && activePeers.length > 0
        ? await this.sfVerification.batchEvaluateStudents(activePeers)
        : new Map();
    const isPeerVerified = (p: any) => {
      const ev = verificationMap.get(p.id);
      if (ev) return ev.verified;
      return p.verificationStatus === VerificationStatus.VERIFIED && Boolean(p.assignedSandboxId);
    };

    // Fetch public Trailhead stats independently for ALL active peers with a Trailblazer username
    const trailheadMap = new Map<
      string,
      { points: number | null; badgesCount: number | null; superbadgesCount: number | null; rankTitle: string | null }
    >();
    if (this.trailhead) {
      const peersWithTb = activePeers.filter((p) => p.user?.trailblazerUsername).slice(0, 60);
      const settled = await Promise.allSettled(
        peersWithTb.map((p) =>
          this.trailhead!.fetchPublicProfile(p.user?.trailblazerUsername, false),
        ),
      );
      settled.forEach((res, idx) => {
        if (res.status === 'fulfilled') {
          trailheadMap.set(peersWithTb[idx].id, {
            points: res.value.points,
            badgesCount: res.value.badgesCount,
            superbadgesCount: res.value.superbadgesCount,
            rankTitle: res.value.rankTitle,
          });
        }
      });
    }

    const rawEntries: Array<Omit<LeaderboardEntry, 'rank'>> = activePeers.map((p) => {
      const sfVerified = isPeerVerified(p);
      const sfStatus = verificationMap.get(p.id)?.status || (sfVerified ? 'VERIFIED' : 'PENDING_VERIFICATION');
      const batchSess = batchSessionsMap.get(p.batchId);
      const attOverrides = studentAttendanceMap.get(p.id);

      let totalSessions: number | null = null;
      let sessionsAttended: number | null = null;
      let missedSessions: number | null = null;
      let lateSessions: number | null = null;
      let attendancePct: number | null = null;

      if (Array.isArray(batchSess) && batchSess.length > 0) {
        const completed = batchSess.filter(
          (row: any) => String(row?.status || '').toUpperCase() === 'COMPLETED',
        );
        totalSessions = completed.length;
        const markedStatuses = completed
          .map((row: any, idx: number) => {
            const id = String(row.id || `session-${row.sessionNumber || idx + 1}`);
            return attOverrides?.[id] || row.attendanceStatus || 'Not marked';
          })
          .filter((st: string) => st !== 'Not marked');

        if (markedStatuses.length > 0) {
          const present = markedStatuses.filter((st: string) => st === 'Present').length;
          const absent = markedStatuses.filter((st: string) => st === 'Absent').length;
          const late = markedStatuses.filter((st: string) => st === 'Late').length;
          sessionsAttended = present + late;
          missedSessions = absent;
          lateSessions = late;
          attendancePct = Math.floor(((present + late) / markedStatuses.length) * 100);
        }
      } else if (attOverrides && Object.keys(attOverrides).length > 0) {
        const vals = Object.values(attOverrides).filter((v) => v !== 'Not marked');
        totalSessions = Object.keys(attOverrides).length;
        if (vals.length > 0) {
          const present = vals.filter((v) => v === 'Present').length;
          const absent = vals.filter((v) => v === 'Absent').length;
          const late = vals.filter((v) => v === 'Late').length;
          sessionsAttended = present + late;
          missedSessions = absent;
          lateSessions = late;
          attendancePct = Math.floor(((present + late) / vals.length) * 100);
        }
      }

      const tb = trailheadMap.get(p.id);

      return {
        studentId: p.id,
        studentCode: p.studentId,
        fullName: p.fullName,
        initials: computeInitials(p.fullName),
        collegeName: p.college?.name || 'Campus',
        batchCode: p.batch?.code || 'N/A',
        isCurrentUser: p.id === me.id,
        salesforceVerified: sfVerified,
        salesforceVerificationStatus: sfStatus,
        attendancePct,
        totalSessions,
        sessionsAttended,
        missedSessions,
        lateSessions,
        sandboxLogins30d: sfVerified ? logins30dMap.get(p.id) ?? 0 : null,
        totalSandboxLogins: sfVerified ? totalLoginsMap.get(p.id) ?? 0 : null,
        lastSandboxLoginAt: sfVerified ? lastLoginMap.get(p.id) || null : null,
        trailheadPoints: tb?.points ?? null,
        trailheadRank: tb?.rankTitle ?? null,
        badgesCount: tb?.badgesCount ?? null,
        superbadgesCount: tb?.superbadgesCount ?? null,
      };
    });

    const eligiblePool =
      category === 'logins'
        ? rawEntries.filter((entry) => entry.salesforceVerified)
        : rawEntries;

    const ranked = sortAndRankEntries(eligiblePool, category);
    const currentEntry = ranked.find((r) => r.isCurrentUser) || null;
    const currentStudentVerified = isPeerVerified(
      activePeers.find((p) => p.id === me.id) || { id: me.id },
    );

    return {
      scope,
      category,
      batchCode: me.batch?.code || null,
      collegeName: me.college?.name || null,
      currentStudentVerified,
      totalRanked: ranked.length,
      currentStudent: currentEntry,
      topThree: ranked.slice(0, 3),
      entries: ranked,
      generatedAt: now.toISOString(),
    };
  }
}
