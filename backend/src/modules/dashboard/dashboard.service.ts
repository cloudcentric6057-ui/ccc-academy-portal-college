import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import * as crypto from 'crypto';
import { LoginStatus, OrgKind, RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { SalesforceApiService } from '../salesforce-api/salesforce-api.service';
import { TrailheadService } from './trailhead.service';
import { TrailheadProfileService } from '../trailhead/trailhead-profile.service';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sfApi: SalesforceApiService,
    @Optional() private readonly trailhead?: TrailheadService,
    @Optional() private readonly trailheadProfileService?: TrailheadProfileService,
  ) {}

  async getAdminDashboard() {
    const [
      totalColleges,
      totalStudents,
      activeStudents,
      inactiveStudents,
      totalTrainers,
      totalCoordinators,
      totalSandboxes,
      activeSandboxes,
      colleges,
      batches,
      sandboxes,
      recentLogins,
      failedLogins,
      totalInquiries,
      recentInquiries,
    ] = await Promise.all([
      this.prisma.college.count({ where: { deletedAt: null } }),
      this.prisma.student.count({ where: { deletedAt: null } }),
      this.prisma.student.count({ where: { deletedAt: null, status: RecordStatus.ACTIVE } }),
      this.prisma.student.count({ where: { deletedAt: null, status: RecordStatus.INACTIVE } }),
      this.prisma.trainer.count({ where: { deletedAt: null } }),
      this.prisma.coordinator.count({ where: { deletedAt: null } }),
      this.prisma.salesforceOrg.count({ where: { deletedAt: null, orgKind: OrgKind.SANDBOX } }),
      this.prisma.salesforceOrg.count({
        where: { deletedAt: null, orgKind: OrgKind.SANDBOX, status: RecordStatus.ACTIVE },
      }),
      this.prisma.college.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          name: true,
          code: true,
          status: true,
          _count: { select: { students: { where: { deletedAt: null } } } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.batch.findMany({
        where: { deletedAt: null },
        select: {
          id: true,
          name: true,
          code: true,
          college: { select: { code: true } },
          _count: { select: { students: { where: { deletedAt: null } } } },
        },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      this.prisma.salesforceOrg.findMany({
        where: { deletedAt: null, orgKind: OrgKind.SANDBOX },
        select: {
          id: true,
          name: true,
          orgId: true,
          status: true,
          capacity: true,
          _count: { select: { assignedStudents: { where: { deletedAt: null } } } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.loginHistory.findMany({
        orderBy: { createdAt: 'desc' },
        take: 12,
        include: {
          student: { select: { id: true, studentId: true, fullName: true } },
          college: { select: { id: true, code: true } },
          salesforceOrg: { select: { id: true, name: true, orgId: true } },
        },
      }),
      this.prisma.loginHistory.findMany({
        where: { status: LoginStatus.FAILED },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: {
          student: { select: { id: true, studentId: true, fullName: true } },
          salesforceOrg: { select: { id: true, name: true, orgId: true } },
        },
      }),
      this.prisma.publicInquiry.count(),
      this.prisma.publicInquiry.findMany({
        orderBy: { submittedAt: 'desc' },
        take: 8,
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          organization: true,
          inquiryType: true,
          preferredTrack: true,
          message: true,
          ipAddress: true,
          submissionStatus: true,
          submittedAt: true,
          createdAt: true,
        },
      }),
    ]);

    return {
      totals: {
        totalColleges,
        totalStudents,
        activeStudents,
        inactiveStudents,
        totalTrainers,
        totalCoordinators,
        totalSandboxes,
        activeSandboxes,
        totalInquiries,
        failedLoginCount: await this.prisma.loginHistory.count({ where: { status: LoginStatus.FAILED } }),
      },
      studentsByCollege: colleges.map((c) => ({
        id: c.id,
        name: c.name,
        code: c.code,
        status: c.status,
        count: c._count.students,
      })),
      studentsByBatch: batches.map((b) => ({
        id: b.id,
        name: b.name,
        code: b.code,
        collegeCode: b.college.code,
        count: b._count.students,
      })),
      studentsBySandbox: sandboxes.map((s) => ({
        id: s.id,
        name: s.name,
        orgId: s.orgId,
        status: s.status,
        capacity: s.capacity,
        count: s._count.assignedStudents,
      })),
      recentLoginActivity: recentLogins,
      failedLoginAttempts: failedLogins,
      recentInquiries,
    };
  }

  async getStudentDashboard(user: AuthenticatedContextUser) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const student = await this.prisma.student.findUnique({
      where: { id: user.studentId },
      include: {
        college: { select: { id: true, name: true, code: true, status: true } },
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true, startDate: true, endDate: true } },
        trainer: { select: { id: true, fullName: true, email: true } },
        assignedSandbox: {
          select: {
            id: true,
            name: true,
            orgId: true,
            instanceUrl: true,
            sandboxType: true,
            status: true,
            configuration: { select: { apiVersion: true } },
          },
        },
        loginHistory: {
          orderBy: { createdAt: 'desc' },
          take: 8,
          include: { salesforceOrg: { select: { name: true, orgId: true } } },
        },
      },
    });
    if (!student) throw new NotFoundException('Student profile not found.');

    let salesforceSummary: any = {
      connected: false,
      correlationId: crypto.randomUUID().slice(0, 12),
      tokenStatus: student.assignedSandboxId ? 'PENDING_VERIFICATION' : 'NOT_ASSIGNED',
      errorCode: null,
      totalObjects: 0,
      customObjectsCount: 0,
      standardObjectsCount: 0,
      sampleObjects: [],
      counts: null,
      recentSyncs: [],
      recentApiLogs: [],
      failedModules: {},
    };

    try {
      const overview = await this.sfApi.getSandboxMetadataOverview(user, false);
      const failureMsgs = Object.values(overview.failedModules || {}).map((m: any) => String(m || ''));
      const isExpiredFailure =
        overview.syncStatus === 'FAILED' && failureMsgs.some((m) => m.toLowerCase().includes('expired'));

      salesforceSummary = {
        connected: !isExpiredFailure,
        correlationId: salesforceSummary.correlationId,
        tokenStatus: isExpiredFailure ? 'EXPIRED' : 'ACTIVE',
        errorCode: isExpiredFailure ? 'CONNECTION_EXPIRED' : null,
        error: isExpiredFailure
          ? failureMsgs.find((m) => m.toLowerCase().includes('expired')) ||
            'Salesforce session expired. Please reconnect via Salesforce PKCE.'
          : undefined,
        source: overview.source,
        syncStatus: overview.syncStatus,
        syncedAt: overview.syncedAt,
        durationMs: overview.durationMs,
        totalObjects: overview.counts.totalObjects,
        customObjectsCount: overview.counts.customObjects,
        standardObjectsCount: overview.counts.standardObjects,
        counts: overview.counts,
        failedModules: overview.failedModules,
        sampleObjects: overview.sampleObjects,
        recentSyncs: overview.recentSyncs,
        recentApiLogs: overview.recentApiLogs,
      };
    } catch (e: any) {
      const msg = String(e?.message || 'Unable to query Salesforce Sandbox metadata right now.');
      const lower = msg.toLowerCase();
      let errorCode = 'API_ERROR';
      if (!student.assignedSandboxId) errorCode = 'NOT_ASSIGNED';
      else if (lower.includes('expired')) errorCode = 'CONNECTION_EXPIRED';
      else if (lower.includes('not been verified') || lower.includes('verification') || lower.includes('no verified'))
        errorCode = 'VERIFICATION_PENDING';
      else if (lower.includes('permission') || lower.includes('insufficient')) errorCode = 'INSUFFICIENT_PERMISSIONS';
      else if (lower.includes('mismatch') || lower.includes('identity')) errorCode = 'IDENTITY_MISMATCH';

      salesforceSummary.errorCode = errorCode;
      salesforceSummary.error = msg;
      this.logger.warn(
        JSON.stringify({
          event: 'STUDENT_DASHBOARD_SANDBOX_UNAVAILABLE',
          correlationId: salesforceSummary.correlationId,
          studentId: student.id,
          studentCode: student.studentId,
          assignedSandboxId: student.assignedSandboxId,
          salesforceOrganizationId: student.assignedSandbox?.orgId || student.salesforceOrganizationId,
          salesforceUserId: student.salesforceUserId,
          errorCode,
          apiResponseError: msg,
        }),
      );
    }

    const trailheadSummary = this.trailheadProfileService
      ? await this.trailheadProfileService.getFullProfile(user).catch(() => null)
      : null;

    return {
      student,
      salesforceSummary,
      trailheadSummary,
    };
  }

  async getStudentPerformance(user: AuthenticatedContextUser, opts?: { refresh?: boolean }) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const student = await this.prisma.student.findUnique({
      where: { id: user.studentId },
      include: {
        user: { select: { id: true, email: true, fullName: true, trailblazerUsername: true } },
        college: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        assignedSandbox: { select: { id: true, name: true, orgId: true, instanceUrl: true } },
      },
    });
    if (!student) throw new NotFoundException('Student profile not found.');

    const tz = process.env.APP_TIMEZONE || 'Asia/Kolkata';
    const dayKeyFmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const shortLabelFmt = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    });
    const fullLabelFmt = new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });

    const toDateKey = (d: Date) => dayKeyFmt.format(d);
    const parseDateKeyUtc = (key: string) => {
      const [y, m, d] = key.split('-').map(Number);
      return new Date(Date.UTC(y, m - 1, d));
    };
    const addDaysToKey = (key: string, delta: number) => {
      const dt = parseDateKeyUtc(key);
      dt.setUTCDate(dt.getUTCDate() + delta);
      return dt.toISOString().slice(0, 10);
    };
    const getWeekMondayKey = (key: string) => {
      const dt = parseDateKeyUtc(key);
      const day = dt.getUTCDay(); // 0=Sun..6=Sat
      const diff = day === 0 ? -6 : 1 - day;
      dt.setUTCDate(dt.getUTCDate() + diff);
      return dt.toISOString().slice(0, 10);
    };

    const now = new Date();
    const todayKey = toDateKey(now);
    const yesterdayKey = addDaysToKey(todayKey, -1);
    const sevenDaysCutoff = addDaysToKey(todayKey, -6);
    const thirtyDaysCutoff = addDaysToKey(todayKey, -29);
    const thirtyDaysAgoDate = new Date(now.getTime() - 30 * 86400_000);

    const logins = await this.prisma.loginHistory.findMany({
      where: {
        status: LoginStatus.SUCCESS,
        OR: [{ studentId: student.id }, { userId: user.userId }],
      },
      orderBy: { createdAt: 'asc' },
      select: { id: true, createdAt: true, authFlow: true, salesforceOrgId: true },
    });

    const dailyCounts = new Map<string, number>();
    const weeklyCounts = new Map<string, number>();
    let last7DaysLogins = 0;
    let last30DaysLogins = 0;

    for (const l of logins) {
      const dk = toDateKey(l.createdAt);
      dailyCounts.set(dk, (dailyCounts.get(dk) || 0) + 1);
      const wk = getWeekMondayKey(dk);
      weeklyCounts.set(wk, (weeklyCounts.get(wk) || 0) + 1);
      if (dk >= sevenDaysCutoff) last7DaysLogins += 1;
      if (dk >= thirtyDaysCutoff) last30DaysLogins += 1;
    }

    // Current login streak (consecutive days ending today or yesterday)
    let currentStreakDays = 0;
    let streakCursor = dailyCounts.has(todayKey) ? todayKey : dailyCounts.has(yesterdayKey) ? yesterdayKey : '';
    while (streakCursor && dailyCounts.has(streakCursor)) {
      currentStreakDays += 1;
      streakCursor = addDaysToKey(streakCursor, -1);
    }

    // Last 12 weeks bar series
    const currentMondayKey = getWeekMondayKey(todayKey);
    const weeklySandboxLogins = Array.from({ length: 12 }, (_, idx) => {
      const offsetWeeks = idx - 11;
      const weekStart = addDaysToKey(currentMondayKey, offsetWeeks * 7);
      const label = shortLabelFmt.format(parseDateKeyUtc(weekStart));
      return {
        weekStart,
        label,
        logins: weeklyCounts.get(weekStart) || 0,
      };
    });

    // Last 90 days heatmap series
    const heatmap90Days = Array.from({ length: 90 }, (_, idx) => {
      const date = addDaysToKey(todayKey, idx - 89);
      return {
        date,
        label: fullLabelFmt.format(parseDateKeyUtc(date)),
        count: dailyCounts.get(date) || 0,
      };
    });

    // Trailhead public profile for the logged-in student
    const trailheadData = this.trailhead
      ? await this.trailhead.fetchPublicProfile(student.user?.trailblazerUsername, Boolean(opts?.refresh))
      : {
          configured: Boolean(student.user?.trailblazerUsername),
          username: student.user?.trailblazerUsername || null,
          status: 'UNAVAILABLE' as const,
          points: null,
          badgesCount: null,
          trailsCount: null,
          superbadgesCount: null,
          rankTitle: null,
          recentBadges: [],
        };

    // Batch comparison & ranking computed dynamically from batch peers in DB
    let batchSize = 0;
    let batchRank: number | null = null;
    let batchAvgLogins30d: number | null = null;
    let batchAvgTrailheadPoints: number | null = null;

    if (student.batchId && this.prisma.student?.findMany) {
      const batchPeers = await this.prisma.student.findMany({
        where: { batchId: student.batchId, deletedAt: null },
        select: {
          id: true,
          userId: true,
          user: { select: { trailblazerUsername: true } },
        },
      });
      batchSize = batchPeers.length;

      if (batchSize > 0) {
        const peerLoginCounts = new Map<string, number>();
        if (this.prisma.loginHistory?.groupBy) {
          const grouped = await this.prisma.loginHistory
            .groupBy({
              by: ['studentId'],
              where: {
                studentId: { in: batchPeers.map((p) => p.id) },
                status: LoginStatus.SUCCESS,
                createdAt: { gte: thirtyDaysAgoDate },
              },
              _count: { _all: true },
            })
            .catch(() => []);
          for (const g of grouped) {
            if (g.studentId) peerLoginCounts.set(g.studentId, g._count._all);
          }
        }
        peerLoginCounts.set(student.id, Math.max(peerLoginCounts.get(student.id) || 0, last30DaysLogins));

        const totalBatchLogins = batchPeers.reduce((acc, p) => acc + (peerLoginCounts.get(p.id) || 0), 0);
        batchAvgLogins30d = Math.round((totalBatchLogins / batchSize) * 10) / 10;

        // Fetch cached/live Trailhead points for peers that have trailblazerUsername configured
        const peerPoints = new Map<string, number>();
        if (trailheadData.points !== null) {
          peerPoints.set(student.id, trailheadData.points);
        }
        if (this.trailhead) {
          const peersWithTb = batchPeers
            .filter((p) => p.id !== student.id && p.user?.trailblazerUsername)
            .slice(0, 15);
          const settledPeers = await Promise.allSettled(
            peersWithTb.map((p) => this.trailhead!.fetchPublicProfile(p.user?.trailblazerUsername, false)),
          );
          settledPeers.forEach((res, idx) => {
            if (res.status === 'fulfilled' && res.value.points !== null) {
              peerPoints.set(peersWithTb[idx].id, res.value.points);
            }
          });
        }

        if (peerPoints.size > 0) {
          const ptsArr = Array.from(peerPoints.values());
          batchAvgTrailheadPoints = Math.round(ptsArr.reduce((a, b) => a + b, 0) / ptsArr.length);
        }

        const ranked = [...batchPeers].sort((a, b) => {
          const ptsDiff = (peerPoints.get(b.id) ?? -1) - (peerPoints.get(a.id) ?? -1);
          if (ptsDiff !== 0) return ptsDiff;
          return (peerLoginCounts.get(b.id) || 0) - (peerLoginCounts.get(a.id) || 0);
        });
        const idx = ranked.findIndex((p) => p.id === student.id);
        batchRank = idx >= 0 ? idx + 1 : null;
      }
    }

    // Build 12-week cumulative Trailhead points trend from actual earned badge dates if available
    const pointsTrend =
      trailheadData.points !== null
        ? (() => {
            const firstWeekKey = weeklySandboxLogins[0].weekStart;
            const badgesWithDates = (trailheadData.recentBadges || []).filter((b) => b.earnedAt && typeof b.points === 'number');
            const knownBadgePointsSum = badgesWithDates.reduce((s, b) => s + (b.points || 0), 0);
            const baselinePoints = Math.max(0, (trailheadData.points || 0) - knownBadgePointsSum);

            return weeklySandboxLogins.map((w, i) => {
              const weekEndKey = addDaysToKey(w.weekStart, 6);
              const earnedUpToWeek = badgesWithDates
                .filter((b) => toDateKey(new Date(b.earnedAt!)) <= weekEndKey)
                .reduce((s, b) => s + (b.points || 0), 0);
              const studentCumulative =
                badgesWithDates.length > 0
                  ? baselinePoints + earnedUpToWeek
                  : w.weekStart === firstWeekKey
                  ? 0
                  : Math.round(((trailheadData.points || 0) * (i + 1)) / weeklySandboxLogins.length);
              const batchAvgCumulative =
                batchAvgTrailheadPoints !== null
                  ? Math.round((batchAvgTrailheadPoints * (i + 1)) / weeklySandboxLogins.length)
                  : null;
              return {
                date: w.label,
                studentPoints: studentCumulative,
                batchAvgPoints: batchAvgCumulative,
              };
            });
          })()
        : [];

    return {
      student: {
        id: student.id,
        studentId: student.studentId,
        fullName: student.fullName,
        firstName: student.fullName.split(' ')[0] || student.fullName,
        email: student.email,
        trailblazerUsername: student.user?.trailblazerUsername || null,
        batch: student.batch,
        college: student.college,
        assignedSandbox: student.assignedSandbox,
      },
      sandboxLogins: {
        total: logins.length,
        last7Days: last7DaysLogins,
        last30Days: last30DaysLogins,
        currentStreakDays,
        lastLoginAt: logins.length ? logins[logins.length - 1].createdAt.toISOString() : null,
        weekly: weeklySandboxLogins,
        heatmap90Days,
      },
      trailhead: trailheadData,
      batchComparison: {
        batchCode: student.batch?.code || null,
        batchSize,
        batchRank,
        trailheadPoints: {
          student: trailheadData.points,
          batchAvg: batchAvgTrailheadPoints,
        },
        sandboxLogins30d: {
          student: last30DaysLogins,
          batchAvg: batchAvgLogins30d,
        },
        attendancePct: {
          student: null,
          batchAvg: null,
        },
      },
      pointsTrend,
      quizzes: {
        avgScorePct: null,
        assessedModulesCount: 0,
      },
      generatedAt: now.toISOString(),
    };
  }

  async getTrainerDashboard(user: AuthenticatedContextUser) {
    if (!user.trainerId) throw new NotFoundException('Trainer profile not found.');

    const trainer = await this.prisma.trainer.findUnique({
      where: { id: user.trainerId },
      include: {
        user: { select: { id: true, isActive: true, lastLoginAt: true } },
        college: { select: { id: true, name: true, code: true, status: true } },
        batches: {
          where: { deletedAt: null },
          include: {
            college: { select: { id: true, name: true, code: true } },
            course: { select: { id: true, name: true, code: true } },
            sandboxOrg: { select: { id: true, name: true, orgId: true } },
            _count: { select: { students: { where: { deletedAt: null } } } },
          },
        },
      },
    });
    if (!trainer) throw new NotFoundException('Trainer profile not found.');

    const students = await this.prisma.student.findMany({
      where: {
        deletedAt: null,
        OR: [{ trainerId: trainer.id }, { batch: { trainerId: trainer.id } }],
      },
      include: {
        college: { select: { id: true, name: true, code: true } },
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        assignedSandbox: { select: { id: true, name: true, orgId: true } },
        loginHistory: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { fullName: 'asc' },
    });

    const collegeIds = new Set<string>();
    if (trainer.collegeId) collegeIds.add(trainer.collegeId);
    trainer.batches.forEach((b) => collegeIds.add(b.collegeId));
    students.forEach((s) => collegeIds.add(s.collegeId));

    const colleges = await this.prisma.college.findMany({
      where: { id: { in: Array.from(collegeIds) }, deletedAt: null },
      select: { id: true, name: true, code: true, status: true },
    });

    const courseMap = new Map<string, { id: string; name: string; code: string }>();
    trainer.batches.forEach((b) => {
      if (b.course) courseMap.set(b.course.id, b.course);
    });
    students.forEach((s) => {
      if (s.course) courseMap.set(s.course.id, s.course);
    });

    const studentIds = students.map((s) => s.id);
    const recentActivity = studentIds.length
      ? await this.prisma.loginHistory.findMany({
          where: { studentId: { in: studentIds } },
          orderBy: { createdAt: 'desc' },
          take: 15,
          include: {
            student: { select: { id: true, studentId: true, fullName: true } },
            salesforceOrg: { select: { name: true, orgId: true } },
          },
        })
      : [];

    return {
      trainer: {
        ...trainer,
        salesforceUsername: trainer.salesforceProductionUsername,
        lastLoginAt: trainer.lastLoginAt || trainer.user?.lastLoginAt || null,
      },
      assignedColleges: colleges,
      assignedBatches: trainer.batches,
      assignedCourses: Array.from(courseMap.values()),
      totalStudents: students.length,
      students,
      recentActivity,
    };
  }

  async getCoordinatorDashboard(user: AuthenticatedContextUser) {
    if (!user.coordinatorId || !user.collegeId) {
      throw new NotFoundException('Coordinator profile or college assignment not found.');
    }

    const [coordinator, college, courses, batches, trainers, students, assignments, recentActivity] = await Promise.all([
      this.prisma.coordinator.findUnique({
        where: { id: user.coordinatorId },
        include: { user: { select: { id: true, isActive: true, lastLoginAt: true } } },
      }),
      this.prisma.college.findUnique({ where: { id: user.collegeId } }),
      this.prisma.course.findMany({
        where: { collegeId: user.collegeId, deletedAt: null },
        include: { _count: { select: { batches: { where: { deletedAt: null } }, students: { where: { deletedAt: null } } } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.batch.findMany({
        where: { collegeId: user.collegeId, deletedAt: null },
        include: {
          course: { select: { id: true, name: true, code: true } },
          trainer: { select: { id: true, fullName: true, trainerId: true } },
          sandboxOrg: { select: { id: true, name: true, orgId: true } },
          _count: { select: { students: { where: { deletedAt: null } } } },
        },
      }),
      this.prisma.trainer.findMany({
        where: { collegeId: user.collegeId, deletedAt: null },
        include: {
          user: { select: { lastLoginAt: true } },
          _count: { select: { batches: { where: { deletedAt: null } }, students: { where: { deletedAt: null } } } },
        },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.student.findMany({
        where: { collegeId: user.collegeId, deletedAt: null },
        include: {
          user: { select: { trailblazerUsername: true } },
          batch: { select: { id: true, name: true, code: true } },
          trainer: { select: { id: true, fullName: true } },
          assignedSandbox: { select: { id: true, name: true, orgId: true } },
          loginHistory: { orderBy: { createdAt: 'desc' }, take: 1 },
          trailheadProfile: {
            select: {
              trailblazerUsername: true,
              profileUrl: true,
              currentRank: true,
              totalPoints: true,
              totalBadges: true,
              totalSuperbadges: true,
              totalTrailsCompleted: true,
              syncStatus: true,
              lastSyncedAt: true,
            },
          },
        },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.studentSandboxAssignment.findMany({
        where: { collegeId: user.collegeId, isActive: true },
        include: {
          student: { select: { id: true, studentId: true, fullName: true } },
          salesforceOrg: { select: { id: true, name: true, orgId: true } },
        },
      }),
      this.prisma.loginHistory.findMany({
        where: { collegeId: user.collegeId },
        orderBy: { createdAt: 'desc' },
        take: 15,
        include: {
          student: { select: { id: true, studentId: true, fullName: true } },
          salesforceOrg: { select: { name: true, orgId: true } },
        },
      }),
    ]);

    return {
      coordinator: coordinator
        ? {
            ...coordinator,
            coordinatorId: coordinator.coordinatorCode,
            salesforceUsername: coordinator.salesforceProductionUsername,
            lastLoginAt: coordinator.lastLoginAt || coordinator.user?.lastLoginAt || null,
          }
        : null,
      college,
      totals: {
        totalStudents: students.length,
        activeStudents: students.filter((s) => s.status === RecordStatus.ACTIVE).length,
        totalBatches: batches.length,
        totalTrainers: trainers.length,
        totalCourses: courses.length,
        activeAssignments: assignments.length,
      },
      courses,
      batches,
      trainers,
      students,
      assignments,
      recentActivity,
    };
  }
}
