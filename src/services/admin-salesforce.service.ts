import { BadRequestException, NotFoundException } from '../lib/errors';
import { OrgKind, Prisma, RecordStatus, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../lib/prisma';
import { AuditLogsService } from './audit-logs.service';
import { AuthenticatedContextUser } from '../lib/auth';
import { SalesforceApiService } from './salesforce-api.service';
import { SalesforceOAuthService } from './salesforce-oauth.service';
import { SalesforceVerificationService } from './salesforce-verification.service';

export type MonitoringConnectionStatus = 'CONNECTED' | 'NEEDS_AUTH' | 'FAILED' | 'NOT_ASSIGNED';

export class AdminSalesforceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sfApi: SalesforceApiService,
    private readonly auditLogs: AuditLogsService,
    private readonly sfVerification?: SalesforceVerificationService,
    private readonly sfOAuth?: SalesforceOAuthService,
  ) {}

  private deriveConnectionStatus(
    sandbox: any,
    latestSync?: any,
    oauthCount = 0,
  ): MonitoringConnectionStatus {
    if (!sandbox) return 'NOT_ASSIGNED';
    const testStatus = String(sandbox.configuration?.lastTestStatus || '');
    if (testStatus === 'Organization ID Mismatch' || testStatus === 'Connection Failed' || latestSync?.status === 'FAILED') {
      return 'FAILED';
    }
    if (testStatus === 'Connected' || latestSync?.status === 'SUCCESS' || latestSync?.status === 'PARTIAL' || oauthCount > 0) {
      return 'CONNECTED';
    }
    return 'NEEDS_AUTH';
  }

  /**
   * Maps latest sync history and active OAuth counts per Sandbox org ID for fast monitoring/comparison lookups.
   */
  private async getSandboxTelemetryMaps(orgIds: string[]) {
    if (!orgIds.length) {
      return { latestSyncByOrg: new Map<string, any>(), oauthCountByOrg: new Map<string, number>() };
    }

    const [syncRows, oauthGroups] = await Promise.all([
      this.prisma.metadataSyncHistory.findMany({
        where: { salesforceOrgId: { in: orgIds } },
        orderBy: { startedAt: 'desc' },
        distinct: ['salesforceOrgId'],
      }),
      this.prisma.salesforceOAuthConnection.groupBy({
        by: ['salesforceOrgId'],
        where: { salesforceOrgId: { in: orgIds }, isRevoked: false },
        _count: { _all: true },
      }),
    ]);

    const latestSyncByOrg = new Map<string, any>();
    for (const row of syncRows) {
      if (!latestSyncByOrg.has(row.salesforceOrgId)) {
        latestSyncByOrg.set(row.salesforceOrgId, row);
      }
    }

    const oauthCountByOrg = new Map<string, number>();
    for (const grp of oauthGroups) {
      oauthCountByOrg.set(grp.salesforceOrgId, grp._count._all);
    }

    return { latestSyncByOrg, oauthCountByOrg };
  }

  async getMonitoringList(query: {
    search?: string;
    collegeId?: string;
    batchId?: string;
    trainerId?: string;
    sandboxId?: string;
    connectionStatus?: MonitoringConnectionStatus;
    loginStatus?: VerificationStatus;
    accountStatus?: RecordStatus;
    sortBy?: string;
    sortDir?: 'ASC' | 'DESC';
    page?: number;
    limit?: number;
  }) {
    const where: Prisma.StudentWhereInput = { deletedAt: null };
    if (query.collegeId) where.collegeId = query.collegeId;
    if (query.batchId) where.batchId = query.batchId;
    if (query.trainerId) where.trainerId = query.trainerId;
    if (query.sandboxId) where.assignedSandboxId = query.sandboxId;
    if (query.loginStatus) where.verificationStatus = query.loginStatus;
    if (query.accountStatus) where.status = query.accountStatus;
    if (query.search?.trim()) {
      const q = query.search.trim();
      where.OR = [
        { studentId: { contains: q, mode: 'insensitive' } },
        { fullName: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { salesforceUsername: { contains: q, mode: 'insensitive' } },
        { salesforceUserId: { contains: q, mode: 'insensitive' } },
        { salesforceOrganizationId: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [students, colleges, batches, trainers, sandboxes] = await Promise.all([
      this.prisma.student.findMany({
        where,
        include: {
          college: { select: { id: true, name: true, code: true } },
          batch: { select: { id: true, name: true, code: true } },
          trainer: { select: { id: true, fullName: true, trainerId: true } },
          assignedSandbox: {
            select: {
              id: true,
              name: true,
              orgId: true,
              instanceUrl: true,
              status: true,
              sandboxType: true,
              orgKind: true,
              configuration: {
                select: { apiVersion: true, lastTestedAt: true, lastTestStatus: true, lastTestMessage: true },
              },
            },
          },
          loginHistory: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { status: true, authFlow: true, createdAt: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.college.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, code: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.batch.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, code: true, collegeId: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.trainer.findMany({
        where: { deletedAt: null },
        select: { id: true, fullName: true, collegeId: true },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.salesforceOrg.findMany({
        where: { deletedAt: null, orgKind: OrgKind.SANDBOX },
        select: { id: true, name: true, orgId: true, status: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const orgIds = Array.from(new Set(students.map((s) => s.assignedSandboxId).filter(Boolean))) as string[];
    const [{ latestSyncByOrg, oauthCountByOrg }, verMap] = await Promise.all([
      this.getSandboxTelemetryMaps(orgIds),
      this.sfVerification ? this.sfVerification.batchEvaluateStudents(students) : Promise.resolve(new Map()),
    ]);
    await this.sfVerification?.batchAutoRenewExpiredStudents?.(verMap, 5);

    let rows = students.map((s) => {
      const latestSync = s.assignedSandboxId ? latestSyncByOrg.get(s.assignedSandboxId) : null;
      const oauthCount = s.assignedSandboxId ? oauthCountByOrg.get(s.assignedSandboxId) || 0 : 0;
      const sfVer = verMap.get(s.id) || this.fallbackStudentVerification(s);
      const connectionStatus = this.deriveConnectionStatus(s.assignedSandbox, latestSync, oauthCount);
      const lastLogin = s.loginHistory?.[0] || null;
      const lastLoginDate = sfVer.verified ? s.lastSuccessfulLoginAt || lastLogin?.createdAt || null : null;

      return {
        id: s.id,
        studentId: s.studentId,
        fullName: s.fullName,
        email: s.email,
        college: s.college,
        batch: s.batch,
        trainer: s.trainer,
        salesforceUsername: s.salesforceUsername,
        salesforceUserId: s.salesforceUserId,
        assignedSandboxId: s.assignedSandboxId,
        assignedSandboxName: s.assignedSandbox?.name || s.salesforceSandboxName || null,
        salesforceOrganizationId: s.assignedSandbox?.orgId || s.salesforceOrganizationId || null,
        sandboxStatus: s.assignedSandbox?.status || null,
        connectionStatus,
        salesforceVerified: sfVer.verified,
        salesforceVerificationStatus: sfVer.status,
        salesforceVerificationLabel: sfVer.statusLabel,
        instanceUrl: sfVer.instanceUrl || s.assignedSandbox?.instanceUrl || null,
        environmentType: sfVer.environmentType || s.assignedSandbox?.sandboxType || null,
        lastVerifiedAt: sfVer.lastVerifiedAt || null,
        tokenExpiresAt: sfVer.tokenExpiresAt || null,
        verificationError: sfVer.errorMessage || null,
        lastTestStatus: s.assignedSandbox?.configuration?.lastTestStatus || null,
        studentLoginStatus: s.verificationStatus,
        lastLoginOutcome: lastLogin?.status || null,
        lastLoginDate,
        lastSyncedAt: sfVer.verified ? sfVer.lastSyncedAt || latestSync?.completedAt || latestSync?.startedAt || null : null,
        lastSyncStatus: sfVer.verified ? latestSync?.status || null : null,
        accountStatus: s.status,
      };
    });

    if (query.connectionStatus) {
      rows = rows.filter((r) => r.connectionStatus === query.connectionStatus);
    }

    const dir = query.sortDir === 'ASC' ? 1 : -1;
    const sortKey = query.sortBy || 'fullName';
    rows.sort((a: any, b: any) => {
      const val = (item: any) => {
        switch (sortKey) {
          case 'studentId':
            return String(item.studentId || '').toLowerCase();
          case 'collegeName':
            return String(item.college?.name || '').toLowerCase();
          case 'batchName':
            return String(item.batch?.name || '').toLowerCase();
          case 'sandboxName':
            return String(item.assignedSandboxName || '').toLowerCase();
          case 'lastLoginDate':
            return item.lastLoginDate ? new Date(item.lastLoginDate).getTime() : 0;
          case 'lastSyncedAt':
            return item.lastSyncedAt ? new Date(item.lastSyncedAt).getTime() : 0;
          default:
            return String(item.fullName || '').toLowerCase();
        }
      };
      const av = val(a);
      const bv = val(b);
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });

    const total = rows.length;
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 15));
    const pages = Math.max(1, Math.ceil(total / limit));
    const items = rows.slice((page - 1) * limit, page * limit);

    const summary = {
      totalStudents: rows.length,
      connectedCount: rows.filter((r) => r.connectionStatus === 'CONNECTED').length,
      needsAuthCount: rows.filter((r) => r.connectionStatus === 'NEEDS_AUTH').length,
      failedCount: rows.filter((r) => r.connectionStatus === 'FAILED').length,
      unassignedCount: rows.filter((r) => r.connectionStatus === 'NOT_ASSIGNED').length,
      verifiedCount: rows.filter((r) => r.salesforceVerified).length,
      unverifiedCount: rows.filter((r) => !r.salesforceVerified).length,
      pendingVerificationCount: rows.filter((r) => r.salesforceVerificationStatus === 'PENDING_VERIFICATION').length,
      expiredCount: rows.filter((r) => r.salesforceVerificationStatus === 'CONNECTION_EXPIRED').length,
      revokedCount: rows.filter((r) => r.salesforceVerificationStatus === 'REVOKED').length,
      failedOrErrorCount: rows.filter((r) => ['VERIFICATION_FAILED', 'CONNECTION_ERROR'].includes(r.salesforceVerificationStatus)).length,
    };

    return {
      items,
      total,
      page,
      limit,
      pages,
      summary,
      filterOptions: { colleges, batches, trainers, sandboxes },
    };
  }

  async getComparisonOverview(query: {
    collegeId?: string;
    batchId?: string;
    trainerId?: string;
    studentId?: string;
    sandboxId?: string;
    connectionStatus?: MonitoringConnectionStatus;
  }) {
    const studentWhere: Prisma.StudentWhereInput = { deletedAt: null };
    if (query.collegeId) studentWhere.collegeId = query.collegeId;
    if (query.batchId) studentWhere.batchId = query.batchId;
    if (query.trainerId) studentWhere.trainerId = query.trainerId;
    if (query.studentId) studentWhere.id = query.studentId;
    if (query.sandboxId) studentWhere.assignedSandboxId = query.sandboxId;

    const students = await this.prisma.student.findMany({
      where: studentWhere,
      include: {
        college: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        trainer: { select: { id: true, fullName: true } },
        assignedSandbox: {
          include: {
            configuration: {
              select: { apiVersion: true, lastTestedAt: true, lastTestStatus: true },
            },
          },
        },
      },
      orderBy: { fullName: 'asc' },
    });

    const sandboxes = await this.prisma.salesforceOrg.findMany({
      where: {
        deletedAt: null,
        orgKind: OrgKind.SANDBOX,
        ...(query.sandboxId ? { id: query.sandboxId } : {}),
        ...(query.collegeId ? { collegeId: query.collegeId } : {}),
      },
      include: {
        college: { select: { id: true, name: true, code: true } },
        configuration: { select: { apiVersion: true, lastTestedAt: true, lastTestStatus: true } },
        _count: { select: { assignedStudents: { where: { deletedAt: null } } } },
      },
      orderBy: { name: 'asc' },
    });

    const orgIds = Array.from(
      new Set([...sandboxes.map((s) => s.id), ...students.map((st) => st.assignedSandboxId).filter(Boolean) as string[]]),
    );
    const [{ latestSyncByOrg, oauthCountByOrg }, verMap] = await Promise.all([
      this.getSandboxTelemetryMaps(orgIds),
      this.sfVerification ? this.sfVerification.batchEvaluateStudents(students) : Promise.resolve(new Map()),
    ]);
    await this.sfVerification?.batchAutoRenewExpiredStudents?.(verMap, 5);

    const buildCounts = (syncRow: any) => ({
      totalObjects: syncRow?.totalObjectsCount ?? 0,
      standardObjects: syncRow?.standardObjectsCount ?? 0,
      customObjects: syncRow?.customObjectsCount ?? 0,
      totalFields: syncRow?.totalFieldsCount ?? 0,
      apexClasses: syncRow?.apexClassesCount ?? 0,
      apexTriggers: syncRow?.apexTriggersCount ?? 0,
      flows: syncRow?.flowsCount ?? 0,
      validationRules: syncRow?.validationRulesCount ?? 0,
      recordTypes: syncRow?.recordTypesCount ?? 0,
      profiles: syncRow?.profilesCount ?? 0,
      permissionSets: syncRow?.permissionSetsCount ?? 0,
      customTabs: syncRow?.customTabsCount ?? 0,
      auraComponents: syncRow?.auraCount ?? 0,
      lwcComponents: syncRow?.lwcCount ?? 0,
    });

    let sandboxRows = sandboxes.map((sbx) => {
      const syncRow = latestSyncByOrg.get(sbx.id);
      const connectionStatus = this.deriveConnectionStatus(sbx, syncRow, oauthCountByOrg.get(sbx.id) || 0);
      return {
        sandboxId: sbx.id,
        sandboxName: sbx.name,
        orgId: sbx.orgId,
        instanceUrl: sbx.instanceUrl,
        apiVersion: sbx.configuration?.apiVersion || 'v66.0',
        college: sbx.college,
        assignedStudentCount: sbx._count.assignedStudents,
        connectionStatus,
        lastSyncedAt: syncRow?.completedAt || syncRow?.startedAt || null,
        lastSyncStatus: syncRow?.status || null,
        counts: buildCounts(syncRow),
      };
    });

    let studentRows = students.map((st) => {
      const syncRow = st.assignedSandboxId ? latestSyncByOrg.get(st.assignedSandboxId) : null;
      const oauthCount = st.assignedSandboxId ? oauthCountByOrg.get(st.assignedSandboxId) || 0 : 0;
      const sfVer = verMap.get(st.id) || this.fallbackStudentVerification(st);
      const connectionStatus = this.deriveConnectionStatus(st.assignedSandbox, syncRow, oauthCount);
      return {
        id: st.id,
        studentId: st.studentId,
        fullName: st.fullName,
        salesforceUsername: st.salesforceUsername,
        college: st.college,
        batch: st.batch,
        trainer: st.trainer,
        sandboxId: st.assignedSandboxId,
        sandboxName: st.assignedSandbox?.name || st.salesforceSandboxName || 'Unassigned',
        orgId: st.assignedSandbox?.orgId || st.salesforceOrganizationId || null,
        connectionStatus,
        salesforceVerified: sfVer.verified,
        salesforceVerificationStatus: sfVer.status,
        salesforceVerificationLabel: sfVer.statusLabel,
        instanceUrl: sfVer.instanceUrl || st.assignedSandbox?.instanceUrl || null,
        lastVerifiedAt: sfVer.lastVerifiedAt || null,
        tokenExpiresAt: sfVer.tokenExpiresAt || null,
        verificationError: sfVer.errorMessage || null,
        lastSyncedAt: sfVer.verified ? sfVer.lastSyncedAt || syncRow?.completedAt || syncRow?.startedAt || null : null,
        lastSyncStatus: sfVer.verified ? syncRow?.status || null : null,
        counts: sfVer.verified ? buildCounts(syncRow) : null,
      };
    });

    if (query.connectionStatus) {
      sandboxRows = sandboxRows.filter((r) => r.connectionStatus === query.connectionStatus);
      studentRows = studentRows.filter((r) => r.connectionStatus === query.connectionStatus);
    }

    return {
      sandboxes: sandboxRows,
      students: studentRows,
    };
  }

  async getStudentSandboxDashboard(actor: AuthenticatedContextUser, studentId: string, refresh = false) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, deletedAt: null },
      include: {
        college: { select: { id: true, name: true, code: true } },
        course: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        trainer: { select: { id: true, fullName: true, email: true } },
        assignedSandbox: {
          include: {
            configuration: {
              select: { apiVersion: true, lastTestedAt: true, lastTestStatus: true, lastTestMessage: true },
            },
          },
        },
        loginHistory: {
          orderBy: { createdAt: 'desc' },
          take: 15,
          include: { salesforceOrg: { select: { name: true, orgId: true } } },
        },
      },
    });
    if (!student) throw new NotFoundException('Student not found.');

    const sfConnection = this.sfVerification
      ? await this.sfVerification.resolveForStudent(student.id)
      : this.fallbackStudentVerification(student);

    let salesforceSummary: any = {
      connected: false,
      verified: sfConnection.verified,
      salesforceConnection: sfConnection,
      source: 'CACHE',
      syncStatus: 'NOT_SYNCED',
      counts: null,
      failedModules: {},
      sampleObjects: [],
      recentSyncs: [],
      recentApiLogs: [],
    };

    if (!student.assignedSandbox) {
      salesforceSummary.error = sfConnection.message || 'No Salesforce Sandbox is assigned to this student.';
      return { student, salesforceConnection: sfConnection, salesforceSummary };
    }

    if (!sfConnection.verified) {
      salesforceSummary.error = sfConnection.message || 'Student Salesforce Sandbox is not verified yet.';
      return { student, salesforceConnection: sfConnection, salesforceSummary };
    }

    try {
      const ctx = await this.sfApi.resolveAdminSandboxContext(actor, {
        studentId,
        allowCachedOnly: !refresh,
      });
      const overview = await this.sfApi.getSandboxMetadataOverview(actor, refresh, ctx, {
        triggerMode: refresh ? 'ADMIN_LIVE' : 'ADMIN_VIEW',
      });
      salesforceSummary = {
        connected: Boolean(ctx.accessToken) || overview.counts.totalObjects > 0,
        verified: true,
        salesforceConnection: sfConnection,
        hasLiveToken: Boolean(ctx.accessToken),
        ...overview,
        totalObjects: overview.counts.totalObjects,
        customObjectsCount: overview.counts.customObjects,
        standardObjectsCount: overview.counts.standardObjects,
      };
    } catch (e: any) {
      salesforceSummary.error = e?.message || 'Unable to query Salesforce Sandbox metadata.';
    }

    if (refresh) {
      await this.auditLogs.logAction({
        userId: actor.userId,
        action: 'ADMIN_STUDENT_SANDBOX_SYNC',
        studentId: student.id,
        sandboxOrgId: student.assignedSandboxId,
        collegeId: student.collegeId,
        status: salesforceSummary.connected ? 'SUCCESS' : 'FAILED',
        failureReason: salesforceSummary.error || null,
      });
    }

    return { student, salesforceConnection: sfConnection, salesforceSummary };
  }

  private fallbackStudentVerification(student: any) {
    const raw = String(student?.verificationStatus || 'PENDING').toUpperCase();
    const verified = raw === VerificationStatus.VERIFIED && Boolean(student?.assignedSandboxId);
    const status = verified
      ? 'VERIFIED'
      : !student?.assignedSandboxId
        ? 'NOT_CONNECTED'
        : raw === 'REVOKED'
          ? 'REVOKED'
          : raw === 'MISMATCH' || raw === 'FAILED'
            ? 'VERIFICATION_FAILED'
            : raw === 'EXPIRED'
              ? 'CONNECTION_EXPIRED'
              : 'PENDING_VERIFICATION';
    const labels: Record<string, string> = {
      NOT_CONNECTED: 'Not Connected',
      PENDING_VERIFICATION: 'Pending Verification',
      VERIFIED: 'Verified',
      CONNECTION_EXPIRED: 'Connection Expired',
      REVOKED: 'Revoked',
      VERIFICATION_FAILED: 'Verification Failed',
      CONNECTION_ERROR: 'Connection Error',
    };
    return {
      verified,
      status,
      statusLabel: labels[status] || 'Not Connected',
      message: verified
        ? 'Salesforce Sandbox connected and verified.'
        : 'Your Salesforce Sandbox account has not been verified yet. Please connect and verify your Salesforce account to access your Salesforce performance data.',
      orgId: student?.assignedSandbox?.orgId || student?.salesforceOrganizationId || null,
      orgName: student?.assignedSandbox?.name || student?.salesforceSandboxName || null,
      instanceUrl: student?.assignedSandbox?.instanceUrl || null,
      environmentType: student?.assignedSandbox?.sandboxType || null,
      lastVerifiedAt: null,
      lastSyncedAt: null,
      tokenExpiresAt: null,
      errorMessage: null,
    };
  }

  async resolveTargetContext(
    actor: AuthenticatedContextUser,
    target: { studentId?: string; sandboxId?: string; refresh?: boolean },
  ) {
    return this.sfApi.resolveAdminSandboxContext(actor, {
      studentId: target.studentId,
      sandboxId: target.sandboxId,
      allowCachedOnly: !target.refresh,
    });
  }

  async fetchMetadataModule(
    actor: AuthenticatedContextUser,
    target: { studentId?: string; sandboxId?: string },
    moduleName: string,
    opts?: { refresh?: boolean; sobjectType?: string },
  ) {
    const refresh = Boolean(opts?.refresh);
    const ctx = await this.resolveTargetContext(actor, { ...target, refresh });
    const runners: Record<string, () => Promise<any>> = {
      'apex-classes': () => this.sfApi.getApexClasses(actor, refresh, ctx),
      'apex-triggers': () => this.sfApi.getApexTriggers(actor, refresh, ctx),
      flows: () => this.sfApi.getFlows(actor, refresh, ctx),
      'validation-rules': () => this.sfApi.getValidationRules(actor, refresh, ctx),
      'record-types': () => this.sfApi.getRecordTypes(actor, opts?.sobjectType, refresh, ctx),
      profiles: () => this.sfApi.getProfiles(actor, refresh, ctx),
      'permission-sets': () => this.sfApi.getPermissionSets(actor, refresh, ctx),
      'custom-tabs': () => this.sfApi.getCustomTabs(actor, refresh, ctx),
      aura: () => this.sfApi.getAuraComponents(actor, refresh, ctx),
      lwc: () => this.sfApi.getLwcComponents(actor, refresh, ctx),
    };
    const runner = runners[moduleName];
    if (!runner) {
      throw new BadRequestException(`Unsupported Salesforce metadata module "${moduleName}".`);
    }
    return runner();
  }

  async syncSingleSandbox(
    actor: AuthenticatedContextUser,
    opts: { studentId?: string; sandboxId?: string; syncJobId?: string; triggerMode?: string },
  ) {
    const started = Date.now();
    try {
      if (opts.studentId && typeof this.sfOAuth?.ensureStudentAccessToken === 'function') {
        await this.sfOAuth.ensureStudentAccessToken(opts.studentId).catch(() => null);
      }
      const ctx = await this.sfApi.resolveAdminSandboxContext(actor, {
        studentId: opts.studentId,
        sandboxId: opts.sandboxId,
        allowCachedOnly: false,
      });
      const overview = await this.sfApi.getSandboxMetadataOverview(actor, true, ctx, {
        triggerMode: opts.triggerMode || 'MANUAL',
        syncJobId: opts.syncJobId,
        syncScope: 'FULL',
      });
      return { ok: overview.syncStatus !== 'FAILED', overview };
    } catch (err: any) {
      const org = opts.sandboxId
        ? await this.prisma.salesforceOrg.findUnique({ where: { id: opts.sandboxId } })
        : opts.studentId
          ? (
              await this.prisma.student.findUnique({
                where: { id: opts.studentId },
                include: { assignedSandbox: true },
              })
            )?.assignedSandbox
          : null;

      if (org) {
        await this.prisma.metadataSyncHistory
          .create({
            data: {
              salesforceOrgId: org.id,
              salesforceOrganizationId: org.orgId,
              studentId: opts.studentId || null,
              triggeredByUserId: actor.userId,
              syncJobId: opts.syncJobId || null,
              triggerMode: opts.triggerMode || 'MANUAL',
              syncScope: 'FULL',
              status: 'FAILED',
              errorMessage: err?.message || 'Sandbox synchronization failed',
              durationMs: Date.now() - started,
              completedAt: new Date(),
            },
          })
          .catch(() => {});
      }
      return { ok: false, error: err?.message || 'Synchronization failed' };
    }
  }

  async enqueueBulkSyncJob(actor: AuthenticatedContextUser, sandboxIds?: string[]) {
    const sandboxes = await this.prisma.salesforceOrg.findMany({
      where: {
        deletedAt: null,
        orgKind: OrgKind.SANDBOX,
        status: RecordStatus.ACTIVE,
        ...(sandboxIds?.length ? { id: { in: sandboxIds } } : {}),
      },
      select: { id: true, name: true, orgId: true },
      orderBy: { name: 'asc' },
    });

    if (sandboxes.length === 0) {
      throw new BadRequestException('No active Salesforce Sandboxes matched for synchronization.');
    }

    const job = await this.prisma.metadataSyncJob.create({
      data: {
        triggeredByUserId: actor.userId,
        scope: sandboxIds?.length === 1 ? 'SINGLE_SANDBOX' : 'ALL_SANDBOXES',
        status: 'QUEUED',
        totalOrgs: sandboxes.length,
        targetOrgIds: sandboxes.map((s) => s.id),
      },
    });

    // Execute background synchronization asynchronously so Admin receives immediate job tracking ID.
    void this.executeSyncJobInBackground(actor, job.id, sandboxes);

    await this.auditLogs.logAction({
      userId: actor.userId,
      action: 'ADMIN_BULK_SYNC_ENQUEUED',
      metadata: { jobId: job.id, totalOrgs: sandboxes.length },
    });

    return job;
  }

  async executeSyncJobInBackground(
    actor: AuthenticatedContextUser,
    jobId: string,
    sandboxes: { id: string; name: string; orgId: string }[],
  ) {
    await this.prisma.metadataSyncJob
      .update({
        where: { id: jobId },
        data: { status: 'RUNNING', startedAt: new Date() },
      })
      .catch(() => {});

    let completedOrgs = 0;
    let failedOrgs = 0;
    const summary: Record<string, any>[] = [];
    const concurrency = 2;

    for (let i = 0; i < sandboxes.length; i += concurrency) {
      const batch = sandboxes.slice(i, i + concurrency);
      const settled = await Promise.all(
        batch.map(async (sbx) => {
          const res = await this.syncSingleSandbox(actor, {
            sandboxId: sbx.id,
            syncJobId: jobId,
            triggerMode: 'BACKGROUND_JOB',
          });
          if (res.ok) {
            completedOrgs += 1;
            return { sandboxId: sbx.id, name: sbx.name, status: res.overview?.syncStatus || 'SUCCESS' };
          }
          failedOrgs += 1;
          return { sandboxId: sbx.id, name: sbx.name, status: 'FAILED', error: res.error };
        }),
      );
      summary.push(...settled);

      await this.prisma.metadataSyncJob
        .update({
          where: { id: jobId },
          data: { completedOrgs, failedOrgs, summaryJson: summary },
        })
        .catch(() => {});
    }

    const finalStatus = failedOrgs === 0 ? 'SUCCESS' : completedOrgs > 0 ? 'PARTIAL' : 'FAILED';
    await this.prisma.metadataSyncJob
      .update({
        where: { id: jobId },
        data: {
          status: finalStatus,
          completedOrgs,
          failedOrgs,
          summaryJson: summary,
          completedAt: new Date(),
        },
      })
      .catch(() => {});
  }

  async retrySyncHistory(actor: AuthenticatedContextUser, syncHistoryId: string) {
    const prev = await this.prisma.metadataSyncHistory.findUnique({ where: { id: syncHistoryId } });
    if (!prev) throw new NotFoundException('Sync history record not found.');
    return this.syncSingleSandbox(actor, {
      sandboxId: prev.salesforceOrgId,
      studentId: prev.studentId || undefined,
      syncJobId: prev.syncJobId || undefined,
      triggerMode: 'RETRY',
    });
  }

  async listSyncJobsAndHistory(query: { sandboxId?: string; studentId?: string; status?: string }) {
    const historyWhere: Prisma.MetadataSyncHistoryWhereInput = {};
    if (query.sandboxId) historyWhere.salesforceOrgId = query.sandboxId;
    if (query.studentId) historyWhere.studentId = query.studentId;
    if (query.status) historyWhere.status = query.status;

    const [jobs, history, failedApiLogs] = await Promise.all([
      this.prisma.metadataSyncJob.findMany({
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      this.prisma.metadataSyncHistory.findMany({
        where: historyWhere,
        orderBy: { startedAt: 'desc' },
        take: 40,
        include: {
          salesforceOrg: { select: { id: true, name: true, orgId: true } },
        },
      }),
      this.prisma.salesforceApiLog.findMany({
        where: {
          success: false,
          ...(query.sandboxId ? { salesforceOrgId: query.sandboxId } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
        include: {
          salesforceOrg: { select: { id: true, name: true, orgId: true } },
        },
      }),
    ]);

    return { jobs, history, failedApiLogs };
  }
}
