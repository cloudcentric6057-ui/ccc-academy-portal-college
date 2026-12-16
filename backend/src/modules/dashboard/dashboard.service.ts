import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import * as crypto from 'crypto';
import { LoginStatus, OrgKind, RecordStatus, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { SalesforceApiService } from '../salesforce-api/salesforce-api.service';
import {
  SalesforceConnectionStatusDto,
  SalesforceVerificationService,
  UNVERIFIED_STUDENT_NOTICE,
} from '../salesforce-api/salesforce-verification.service';
import { TrailheadService } from './trailhead.service';
import { TrailheadProfileService } from '../trailhead/trailhead-profile.service';
import { StudentSessionsService } from './student-sessions.service';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sfApi: SalesforceApiService,
    @Optional() private readonly trailhead?: TrailheadService,
    @Optional() private readonly trailheadProfileService?: TrailheadProfileService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
    @Optional() private readonly studentSessions?: StudentSessionsService,
  ) {}

  private async resolveStudentVerification(student: any): Promise<SalesforceConnectionStatusDto> {
    if (this.sfVerification && this.prisma.salesforceOAuthConnection) {
      return this.sfVerification.resolveForStudent(student.id).catch(() =>
        this.fallbackVerification(student),
      );
    }
    return this.fallbackVerification(student);
  }

  private fallbackVerification(student: any): SalesforceConnectionStatusDto {
    const raw = String(student?.verificationStatus || 'PENDING').toUpperCase();
    const verified =
      raw === VerificationStatus.VERIFIED && Boolean(student?.assignedSandboxId);
    const status = !student?.assignedSandboxId
      ? 'NOT_CONNECTED'
      : verified
      ? 'VERIFIED'
      : raw === 'REVOKED'
      ? 'REVOKED'
      : raw === 'MISMATCH' || raw === 'FAILED'
      ? 'VERIFICATION_FAILED'
      : raw === 'EXPIRED'
      ? 'CONNECTION_EXPIRED'
      : 'PENDING_VERIFICATION';
    return {
      verified,
      status,
      statusLabel:
        status === 'VERIFIED'
          ? 'Verified'
          : status === 'REVOKED'
          ? 'Revoked'
          : status === 'VERIFICATION_FAILED'
          ? 'Verification Failed'
          : status === 'CONNECTION_EXPIRED'
          ? 'Connection Expired'
          : status === 'NOT_CONNECTED'
          ? 'Not Connected'
          : 'Pending Verification',
      message: verified ? 'Salesforce Sandbox account is connected and verified.' : UNVERIFIED_STUDENT_NOTICE,
      studentId: student?.id || null,
      orgId: student?.assignedSandbox?.orgId || student?.salesforceOrganizationId || null,
      orgName: student?.assignedSandbox?.name || student?.salesforceSandboxName || null,
      salesforceUsername: student?.salesforceUsername || null,
      salesforceEmail: student?.salesforceEmail || null,
      salesforceUserId: student?.salesforceUserId || null,
      instanceUrl: student?.assignedSandbox?.instanceUrl || null,
      environmentType: student?.assignedSandbox?.sandboxType || null,
      connectionStatus: status,
      verificationStatus: raw,
      lastVerifiedAt: null,
      lastSyncedAt: null,
      tokenExpiresAt: null,
      hasRefreshToken: false,
      errorMessage: verified ? null : UNVERIFIED_STUDENT_NOTICE,
    };
  }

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
      allStudentsForVerification,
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
      this.prisma.student?.findMany
        ? this.prisma.student
            .findMany({
              where: { deletedAt: null },
              select: {
                id: true,
                userId: true,
                assignedSandboxId: true,
                salesforceUsername: true,
                salesforceEmail: true,
                salesforceUserId: true,
                salesforceOrganizationId: true,
                salesforceSandboxName: true,
                verificationStatus: true,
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
              },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const verificationMap =
      this.sfVerification && allStudentsForVerification.length > 0
        ? await this.sfVerification.batchEvaluateStudents(allStudentsForVerification)
        : new Map<string, SalesforceConnectionStatusDto>();

    const sfVerificationSummary = {
      totalStudents: allStudentsForVerification.length,
      verifiedCount: 0,
      notConnectedCount: 0,
      pendingCount: 0,
      expiredCount: 0,
      revokedCount: 0,
      failedCount: 0,
      errorCount: 0,
    };
    const verifiedBySandbox = new Map<string, number>();

    for (const st of allStudentsForVerification) {
      const ev = verificationMap.get(st.id) || this.fallbackVerification(st);
      if (ev.status === 'VERIFIED') {
        sfVerificationSummary.verifiedCount += 1;
        if (st.assignedSandboxId) {
          verifiedBySandbox.set(
            st.assignedSandboxId,
            (verifiedBySandbox.get(st.assignedSandboxId) || 0) + 1,
          );
        }
      } else if (ev.status === 'NOT_CONNECTED') sfVerificationSummary.notConnectedCount += 1;
      else if (ev.status === 'PENDING_VERIFICATION') sfVerificationSummary.pendingCount += 1;
      else if (ev.status === 'CONNECTION_EXPIRED') sfVerificationSummary.expiredCount += 1;
      else if (ev.status === 'REVOKED') sfVerificationSummary.revokedCount += 1;
      else if (ev.status === 'VERIFICATION_FAILED') sfVerificationSummary.failedCount += 1;
      else if (ev.status === 'CONNECTION_ERROR') sfVerificationSummary.errorCount += 1;
    }

    const trailheadProfilesForAdmin = this.prisma.studentTrailheadProfile?.findMany
      ? await this.prisma.studentTrailheadProfile
          .findMany({
            select: {
              totalPoints: true,
              totalBadges: true,
              totalSuperbadges: true,
              totalTrailsCompleted: true,
            },
          })
          .catch(() => [])
      : [];

    const trailheadSummary = {
      linkedProfilesCount: trailheadProfilesForAdmin.length,
      totalPoints: trailheadProfilesForAdmin.reduce((s: number, p: any) => s + Number(p.totalPoints || 0), 0),
      totalBadges: trailheadProfilesForAdmin.reduce((s: number, p: any) => s + Number(p.totalBadges || 0), 0),
      totalSuperbadges: trailheadProfilesForAdmin.reduce((s: number, p: any) => s + Number(p.totalSuperbadges || 0), 0),
      totalTrailsCompleted: trailheadProfilesForAdmin.reduce((s: number, p: any) => s + Number(p.totalTrailsCompleted || 0), 0),
    };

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
        verifiedSalesforceStudents: sfVerificationSummary.verifiedCount,
        unverifiedSalesforceStudents:
          sfVerificationSummary.totalStudents - sfVerificationSummary.verifiedCount,
        failedLoginCount: await this.prisma.loginHistory.count({ where: { status: LoginStatus.FAILED } }),
      },
      salesforceVerificationSummary: sfVerificationSummary,
      trailheadSummary,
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
        verifiedCount: verifiedBySandbox.get(s.id) || 0,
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

    const salesforceConnection = await this.resolveStudentVerification(student);
    const correlationId = crypto.randomUUID().slice(0, 12);

    let salesforceSummary: any = {
      connected: false,
      verified: salesforceConnection.verified,
      correlationId,
      tokenStatus: salesforceConnection.status,
      errorCode: salesforceConnection.verified ? null : salesforceConnection.status,
      error: salesforceConnection.verified ? undefined : salesforceConnection.message,
      totalObjects: 0,
      customObjectsCount: 0,
      standardObjectsCount: 0,
      sampleObjects: [],
      counts: null,
      recentSyncs: [],
      recentApiLogs: [],
      failedModules: {},
    };

    const sessionsSummary = this.studentSessions
      ? await this.studentSessions.getStudentSessions(user).catch(() => null)
      : null;

    if (!salesforceConnection.verified) {
      this.logger.warn(
        JSON.stringify({
          event: 'STUDENT_DASHBOARD_UNVERIFIED',
          correlationId,
          studentId: student.id,
          studentCode: student.studentId,
          assignedSandboxId: student.assignedSandboxId,
          verificationStatus: salesforceConnection.status,
        }),
      );

      const [trailheadSummary, perfSnapshot] = await Promise.all([
        this.trailheadProfileService
          ? this.trailheadProfileService.getFullProfile(user).catch(() => null)
          : Promise.resolve(null),
        this.getStudentPerformance(user, { refresh: false }).catch(() => null),
      ]);

      return {
        student,
        salesforceConnection,
        salesforceSummary,
        trailheadSummary,
        practiceOrgRecords: null,
        sandboxActivity: null,
        sessionsSummary,
        quizzes: perfSnapshot?.quizzes || null,
        batchRank:
          perfSnapshot?.batchComparison?.batchRank != null
            ? {
                rank: perfSnapshot.batchComparison.batchRank,
                batchSize: perfSnapshot.batchComparison.batchSize,
                batchCode: student.batch?.code || null,
              }
            : null,
        leaderboardPreview: perfSnapshot?.leaderboardPreview || [],
      };
    }

    try {
      const overview = await this.sfApi.getSandboxMetadataOverview(user, false);
      const failureMsgs = Object.values(overview.failedModules || {}).map((m: any) => String(m || ''));
      const isExpiredFailure =
        overview.syncStatus === 'FAILED' && failureMsgs.some((m) => m.toLowerCase().includes('expired'));

      salesforceSummary = {
        connected: !isExpiredFailure,
        verified: !isExpiredFailure,
        correlationId,
        tokenStatus: isExpiredFailure ? 'CONNECTION_EXPIRED' : 'VERIFIED',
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
      let errorCode = 'CONNECTION_ERROR';
      if (!student.assignedSandboxId) errorCode = 'NOT_CONNECTED';
      else if (lower.includes('expired')) errorCode = 'CONNECTION_EXPIRED';
      else if (lower.includes('revoked')) errorCode = 'REVOKED';
      else if (lower.includes('not been verified') || lower.includes('verification') || lower.includes('no verified'))
        errorCode = 'PENDING_VERIFICATION';
      else if (lower.includes('permission') || lower.includes('insufficient')) errorCode = 'CONNECTION_ERROR';
      else if (lower.includes('mismatch') || lower.includes('identity')) errorCode = 'VERIFICATION_FAILED';

      salesforceSummary.errorCode = errorCode;
      salesforceSummary.tokenStatus = errorCode;
      salesforceSummary.error = msg;
      this.logger.warn(
        JSON.stringify({
          event: 'STUDENT_DASHBOARD_SANDBOX_UNAVAILABLE',
          correlationId,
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

    // Practice org object counts from SandboxMetadataCache / student_sf_records setting
    let practiceOrgRecords: { totalRecords: number; leadsCount: number; items: any[] } | null = null;
    if (student.assignedSandboxId && this.prisma.sandboxMetadataCache?.findMany) {
      const [recCaches, customSetting] = await Promise.all([
        this.prisma.sandboxMetadataCache
          .findMany({
            where: { salesforceOrgId: student.assignedSandboxId, moduleKey: { startsWith: 'records:' } },
            select: { moduleKey: true, payloadJson: true, recordCount: true },
          })
          .catch(() => []),
        this.prisma.systemSetting?.findUnique
          ? this.prisma.systemSetting
              .findUnique({ where: { key: `student_sf_records:${student.id}` } })
              .catch(() => null)
          : Promise.resolve(null),
      ]);
      const customObj: Record<string, any> =
        customSetting?.value && typeof customSetting.value === 'object' ? (customSetting.value as any) : {};
      const cacheCountMap = new Map<string, number>();
      for (const c of recCaches) {
        const apiName = c.moduleKey.replace(/^records:/, '').toLowerCase();
        const total = typeof (c.payloadJson as any)?.total === 'number' ? (c.payloadJson as any).total : c.recordCount || 0;
        cacheCountMap.set(apiName, total);
      }
      const defs = [
        { label: 'Leads', apiName: 'Lead', color: '#1A8CFF', showApiName: false },
        { label: 'Accounts', apiName: 'Account', color: '#7C3AED', showApiName: false },
        { label: 'Contacts', apiName: 'Contact', color: '#0D9488', showApiName: false },
        { label: 'Opportunities', apiName: 'Opportunity', color: '#10B981', showApiName: false },
        { label: 'Cases', apiName: 'Case', color: '#F97316', showApiName: false },
        { label: 'Campaigns', apiName: 'Campaign', color: '#EC4899', showApiName: false },
        { label: 'Placement Drive', apiName: 'Placement_Drive__c', color: '#D97706', showApiName: true },
        { label: 'Alumni Contact', apiName: 'Alumni_Contact__c', color: '#CA8A04', showApiName: true },
        { label: 'Training Feedback', apiName: 'Training_Feedback__c', color: '#B45309', showApiName: true },
      ];
      const hasAnyRecords = recCaches.length > 0 || Object.keys(customObj).length > 0;
      if (hasAnyRecords) {
        const items = defs.map((d) => ({
          ...d,
          count:
            typeof customObj[d.apiName] === 'number'
              ? customObj[d.apiName]
              : cacheCountMap.get(d.apiName.toLowerCase()) ?? 0,
        }));
        practiceOrgRecords = {
          items,
          totalRecords: items.reduce((s, i) => s + i.count, 0),
          leadsCount: items.find((i) => i.apiName === 'Lead')?.count ?? 0,
        };
      }
    }

    const perfSnapshot = await this.getStudentPerformance(user, { refresh: false }).catch(() => null);

    return {
      student,
      salesforceConnection,
      salesforceSummary,
      trailheadSummary,
      practiceOrgRecords,
      sandboxActivity: perfSnapshot?.sandboxLogins || null,
      sessionsSummary,
      quizzes: perfSnapshot?.quizzes || null,
      batchRank:
        perfSnapshot?.batchComparison?.batchRank != null
          ? {
              rank: perfSnapshot.batchComparison.batchRank,
              batchSize: perfSnapshot.batchComparison.batchSize,
              batchCode: student.batch?.code || null,
            }
          : null,
      leaderboardPreview: perfSnapshot?.leaderboardPreview || [],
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
      },
    });
    if (!student) throw new NotFoundException('Student profile not found.');

    const salesforceConnection = await this.resolveStudentVerification(student);
    const sfVerified = salesforceConnection.verified;
    const quizSetting = this.prisma.systemSetting?.findUnique
      ? await this.prisma.systemSetting
          .findUnique({ where: { key: `student_quizzes:${student.id}` } })
          .catch(() => null)
      : null;
    const quizVal: any = quizSetting?.value && typeof quizSetting.value === 'object' ? quizSetting.value : null;
    const quizzesPayload = {
      avgScorePct: typeof quizVal?.avgScorePct === 'number' ? Math.round(quizVal.avgScorePct) : null,
      assessedModulesCount: typeof quizVal?.assessedModulesCount === 'number' ? quizVal.assessedModulesCount : 0,
    };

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

    const logins =
      sfVerified && this.prisma.loginHistory?.findMany
        ? await this.prisma.loginHistory.findMany({
            where: {
              status: LoginStatus.SUCCESS,
              OR: [{ studentId: student.id }, { userId: user.userId }],
            },
            orderBy: { createdAt: 'asc' },
            select: { id: true, createdAt: true, authFlow: true, salesforceOrgId: true },
          })
        : [];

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

    // Last 30 days daily bar series
    const daily30Days = Array.from({ length: 30 }, (_, idx) => {
      const date = addDaysToKey(todayKey, idx - 29);
      return {
        isoDate: date,
        date: shortLabelFmt.format(parseDateKeyUtc(date)),
        logins: dailyCounts.get(date) || 0,
      };
    });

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

    // Batch comparison & ranking computed dynamically across VERIFIED batch peers only
    let batchSize = 0;
    let batchRank: number | null = null;
    let batchAvgLogins30d: number | null = null;
    let batchAvgTrailheadPoints: number | null = null;
    let leaderboardPreview: Array<{
      rank: number;
      studentId: string;
      initials: string;
      name: string;
      sub: string;
      points: number;
      isCurrentUser: boolean;
    }> = [];

    const studentBatchId = student.batchId || student.batch?.id || null;
    if (studentBatchId && this.prisma.student?.findMany) {
      const allBatchPeers = await this.prisma.student.findMany({
        where: { batchId: studentBatchId, deletedAt: null },
        select: {
          id: true,
          userId: true,
          fullName: true,
          assignedSandboxId: true,
          salesforceUsername: true,
          salesforceEmail: true,
          salesforceUserId: true,
          salesforceOrganizationId: true,
          salesforceSandboxName: true,
          verificationStatus: true,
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
          user: { select: { trailblazerUsername: true } },
        },
      });
      const peerVerificationMap =
        this.sfVerification && allBatchPeers.length > 0
          ? await this.sfVerification.batchEvaluateStudents(allBatchPeers)
          : new Map<string, SalesforceConnectionStatusDto>();

      const verifiedBatchPeers = allBatchPeers.filter((p) => {
        const ev = peerVerificationMap.get(p.id);
        if (ev) return ev.verified;
        return p.verificationStatus === VerificationStatus.VERIFIED && Boolean(p.assignedSandboxId);
      });
      const batchPeers = allBatchPeers;
      batchSize = batchPeers.length;

      if (batchSize > 0) {
        const peerLoginCounts = new Map<string, number>();
        if (sfVerified && verifiedBatchPeers.length > 0 && this.prisma.loginHistory?.groupBy) {
          const grouped = await this.prisma.loginHistory
            .groupBy({
              by: ['studentId'],
              where: {
                studentId: { in: verifiedBatchPeers.map((p) => p.id) },
                status: LoginStatus.SUCCESS,
                createdAt: { gte: thirtyDaysAgoDate },
              },
              _count: { _all: true },
            })
            .catch(() => []);
          for (const g of grouped) {
            if (g.studentId) peerLoginCounts.set(g.studentId, g._count._all);
          }
          peerLoginCounts.set(student.id, Math.max(peerLoginCounts.get(student.id) || 0, last30DaysLogins));
          const totalBatchLogins = verifiedBatchPeers.reduce(
            (acc, p) => acc + (peerLoginCounts.get(p.id) || 0),
            0,
          );
          batchAvgLogins30d = Math.round((totalBatchLogins / verifiedBatchPeers.length) * 10) / 10;
        }

        // Fetch cached/live Trailhead points for ALL peers with trailblazerUsername (independent of Sandbox verification)
        const peerPoints = new Map<string, number>();
        const peerRanks = new Map<string, string>();
        if (trailheadData.points !== null) {
          peerPoints.set(student.id, trailheadData.points);
          if (trailheadData.rankTitle) peerRanks.set(student.id, trailheadData.rankTitle);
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
              if (res.value.rankTitle) peerRanks.set(peersWithTb[idx].id, res.value.rankTitle);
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

        const batchCodeLabel = student.batch?.code || 'Batch';
        const formatPeer = (p: any, rIdx: number) => {
          const parts = String(p.fullName || 'Student').trim().split(/\s+/).filter(Boolean);
          const ini =
            parts.length >= 2
              ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
              : (parts[0] || 'ST').slice(0, 2).toUpperCase();
          return {
            rank: rIdx + 1,
            studentId: p.id,
            initials: ini,
            name: p.fullName || student.fullName,
            sub: `${batchCodeLabel} · ${peerRanks.get(p.id) || 'Explorer'}`,
            points: peerPoints.get(p.id) ?? 0,
            isCurrentUser: p.id === student.id,
          };
        };

        const topEntries = ranked.slice(0, 3).map((p, rIdx) => formatPeer(p, rIdx));
        if (idx >= 3) {
          topEntries.push(formatPeer(ranked[idx], idx));
        }
        leaderboardPreview = topEntries;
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
      verified: sfVerified,
      salesforceConnection,
      sandboxLogins: {
        verified: sfVerified,
        total: sfVerified ? logins.length : null,
        last7Days: sfVerified ? last7DaysLogins : null,
        last30Days: sfVerified ? last30DaysLogins : null,
        currentStreakDays: sfVerified ? currentStreakDays : null,
        lastLoginAt: sfVerified && logins.length ? logins[logins.length - 1].createdAt.toISOString() : null,
        daily30Days: sfVerified ? daily30Days : [],
        weekly: sfVerified ? weeklySandboxLogins : [],
        heatmap90Days: sfVerified ? heatmap90Days : [],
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
          student: sfVerified ? last30DaysLogins : null,
          batchAvg: sfVerified ? batchAvgLogins30d : null,
        },
        attendancePct: {
          student: null,
          batchAvg: null,
        },
      },
      pointsTrend,
      leaderboardPreview,
      quizzes: quizzesPayload,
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
