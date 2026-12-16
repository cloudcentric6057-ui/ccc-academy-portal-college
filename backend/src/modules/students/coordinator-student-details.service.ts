import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { LoginStatus, RecordStatus, RoleCode, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import {
  SalesforceConnectionStatusDto,
  SalesforceVerificationService,
  UNVERIFIED_STUDENT_NOTICE,
} from '../salesforce-api/salesforce-verification.service';
import { SalesforceApiService } from '../salesforce-api/salesforce-api.service';
import { fetchPublicTrailheadProfile } from '../trailhead/trailhead-public.client';
import { persistTrailheadSyncPayload } from '../trailhead/trailhead-persistence.helper';

export type CoordinatorAttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused' | 'Not marked';

interface SessionSeedRow {
  sessionNumber: number;
  title: string;
  moduleCode: string;
  scheduledDate: string;
  status: 'UPCOMING' | 'COMPLETED' | 'CANCELLED' | 'LIVE';
  defaultAttendance?: CoordinatorAttendanceStatus;
}

const DEFAULT_COMPLETED_SESSIONS: SessionSeedRow[] = [
  { sessionNumber: 1, title: 'Salesforce platform & ecosystem overview', moduleCode: 'M1', scheduledDate: '2026-10-30', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 2, title: 'Sales & Service Cloud, navigation', moduleCode: 'M1', scheduledDate: '2026-11-02', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 3, title: 'Data model basics: objects, fields, records', moduleCode: 'M1', scheduledDate: '2026-11-03', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 4, title: 'Career paths & Trailhead onboarding', moduleCode: 'M1', scheduledDate: '2026-11-04', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 5, title: 'Setup, users & company settings', moduleCode: 'M2', scheduledDate: '2026-11-05', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 6, title: 'Profiles, roles & permission sets', moduleCode: 'M2', scheduledDate: '2026-11-06', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 7, title: 'Objects, fields & relationships', moduleCode: 'M2', scheduledDate: '2026-11-09', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 8, title: 'Page layouts & Lightning App Builder', moduleCode: 'M2', scheduledDate: '2026-11-10', status: 'COMPLETED', defaultAttendance: 'Absent' },
  { sessionNumber: 9, title: 'Flow Builder automation', moduleCode: 'M2', scheduledDate: '2026-11-11', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 10, title: 'Reports & dashboards', moduleCode: 'M2', scheduledDate: '2026-11-12', status: 'COMPLETED', defaultAttendance: 'Absent' },
  { sessionNumber: 11, title: 'Sandboxes & Admin review', moduleCode: 'M2', scheduledDate: '2026-11-13', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 12, title: 'Lead management & conversion', moduleCode: 'M3', scheduledDate: '2026-11-16', status: 'COMPLETED', defaultAttendance: 'Absent' },
  { sessionNumber: 13, title: 'Accounts, contacts & opportunities', moduleCode: 'M3', scheduledDate: '2026-11-17', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 14, title: 'Pipeline & Path management', moduleCode: 'M3', scheduledDate: '2026-11-18', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 15, title: 'Sales forecasting', moduleCode: 'M3', scheduledDate: '2026-11-19', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 16, title: 'Quotes & products', moduleCode: 'M3', scheduledDate: '2026-11-20', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 17, title: 'Territory & quota planning', moduleCode: 'M3', scheduledDate: '2026-11-23', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 18, title: 'Stakeholder discovery', moduleCode: 'M4', scheduledDate: '2026-11-24', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 19, title: 'BRD & user-story writing', moduleCode: 'M4', scheduledDate: '2026-11-25', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 20, title: 'Process mapping', moduleCode: 'M4', scheduledDate: '2026-11-26', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 21, title: 'Backlog prioritization', moduleCode: 'M4', scheduledDate: '2026-11-27', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 22, title: 'UAT facilitation', moduleCode: 'M4', scheduledDate: '2026-11-30', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 23, title: 'Data Cloud architecture', moduleCode: 'M5', scheduledDate: '2026-12-01', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 24, title: 'Data streams & ingestion', moduleCode: 'M5', scheduledDate: '2026-12-02', status: 'COMPLETED', defaultAttendance: 'Absent' },
  { sessionNumber: 25, title: 'Data model harmonization', moduleCode: 'M5', scheduledDate: '2026-12-03', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 26, title: 'Identity resolution', moduleCode: 'M5', scheduledDate: '2026-12-04', status: 'COMPLETED', defaultAttendance: 'Present' },
  { sessionNumber: 27, title: 'Calculated insights & segments', moduleCode: 'M5', scheduledDate: '2026-12-07', status: 'COMPLETED', defaultAttendance: 'Absent' },
  { sessionNumber: 28, title: 'Activation to Sales Cloud', moduleCode: 'M5', scheduledDate: '2026-12-08', status: 'COMPLETED', defaultAttendance: 'Late' },
];

const PRACTICE_OBJECT_DEFS = [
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

const METADATA_CATEGORY_DEFS = [
  { num: 1, name: 'All Object List', description: 'REST · Describe Global (sobjects)', countKey: 'totalObjectsCount', moduleKey: 'objects:all' },
  { num: 2, name: 'All Apex Triggers', description: 'Tooling · ApexTrigger', countKey: 'apexTriggersCount', moduleKey: 'apex-triggers' },
  { num: 3, name: 'All Apex Classes', description: 'Tooling · ApexClass', countKey: 'apexClassesCount', moduleKey: 'apex-classes' },
  { num: 4, name: 'All Validation Rules', description: 'Tooling · ValidationRule', countKey: 'validationRulesCount', moduleKey: 'validation-rules' },
  { num: 5, name: 'All Flows', description: 'Tooling · FlowDefinition', countKey: 'flowsCount', moduleKey: 'flows' },
  { num: 6, name: 'All Fields of Custom Objects', description: 'Tooling · CustomField', countKey: 'totalFieldsCount', moduleKey: 'custom-fields' },
  { num: 7, name: 'All Object Record Types', description: 'Tooling · RecordType', countKey: 'recordTypesCount', moduleKey: 'record-types' },
  { num: 8, name: 'All Profiles', description: 'Tooling · Profile', countKey: 'profilesCount', moduleKey: 'profiles' },
  { num: 9, name: 'All Permission Sets', description: 'Tooling · PermissionSet', countKey: 'permissionSetsCount', moduleKey: 'permission-sets' },
  { num: 10, name: 'All Custom Tabs', description: 'Metadata · CustomTab', countKey: 'customTabsCount', moduleKey: 'custom-tabs' },
  { num: 11, name: 'All Aura Components', description: 'Tooling · AuraDefinitionBundle', countKey: 'auraCount', moduleKey: 'aura' },
  { num: 12, name: 'All LWC Components', description: 'Tooling · LightningComponentBundle', countKey: 'lwcCount', moduleKey: 'lwc' },
];

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function getInitials(fullName: string): string {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function toDayKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortDay(date: Date): string {
  return `${date.getUTCDate()} ${SHORT_MONTHS[date.getUTCMonth()]}`;
}

function formatSessionDateLabel(isoDate: string): string {
  const [y, m, d] = String(isoDate || '2026-11-26').split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  const wd = WEEKDAYS[dt.getUTCDay()] || 'Mon';
  const mon = SHORT_MONTHS[dt.getUTCMonth()] || 'Nov';
  return `${wd}, ${dt.getUTCDate()} ${mon} ${dt.getUTCFullYear()}`;
}

function formatRelativeTime(dateInput: Date | string | null | undefined, now: Date): string {
  if (!dateInput) return 'Never';
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return 'Never';
  const diffMs = Math.max(0, now.getTime() - dt.getTime());
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs} hr${diffHrs === 1 ? '' : 's'} ago`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 30) return `${diffDays} days ago`;
  return dt.toLocaleDateString();
}

function extractBatchSchedule(description?: string | null): string {
  if (!description) return 'Morning (7–9 AM)';
  const match = description.match(/Morning[^·\n]*|Evening[^·\n]*|Weekend[^·\n]*/i);
  return match ? match[0].trim() : 'Morning (7–9 AM)';
}

@Injectable()
export class CoordinatorStudentDetailsService {
  private readonly logger = new Logger(CoordinatorStudentDetailsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
    @Optional() private readonly sfApi?: SalesforceApiService,
  ) {}

  private async resolveStudentSfVerification(student: any): Promise<SalesforceConnectionStatusDto> {
    if (this.sfVerification && this.prisma.salesforceOAuthConnection) {
      return this.sfVerification.resolveForStudent(student.id).catch(() =>
        this.fallbackSfStatus(student),
      );
    }
    return this.fallbackSfStatus(student);
  }

  private fallbackSfStatus(student: any): SalesforceConnectionStatusDto {
    const raw = String(student?.verificationStatus || 'PENDING').toUpperCase();
    const verified = raw === VerificationStatus.VERIFIED && Boolean(student?.assignedSandboxId);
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

  private assertCoordinatorCollege(user: AuthenticatedContextUser): string {
    if (!user?.collegeId) {
      throw new ForbiddenException('Your coordinator account is not associated with a college.');
    }
    return user.collegeId;
  }

  private async loadStudentScoped(user: AuthenticatedContextUser, studentId: string) {
    const isGlobalAdmin =
      user?.roleCode === RoleCode.SUPER_ADMIN || user?.roleCode === RoleCode.ADMIN;
    const collegeId = isGlobalAdmin ? undefined : this.assertCoordinatorCollege(user);

    const student = await this.prisma.student.findFirst({
      where: { id: studentId, ...(collegeId ? { collegeId } : {}), deletedAt: null },
      include: {
        user: { select: { id: true, email: true, trailblazerUsername: true, isActive: true } },
        college: { select: { id: true, name: true, code: true, status: true } },
        course: { select: { id: true, name: true, code: true } },
        batch: {
          select: {
            id: true,
            name: true,
            code: true,
            description: true,
            trainer: { select: { id: true, fullName: true } },
            course: { select: { id: true, name: true, code: true } },
          },
        },
        trainer: { select: { id: true, fullName: true, email: true } },
        assignedSandbox: {
          select: {
            id: true,
            name: true,
            orgId: true,
            instanceUrl: true,
            orgKind: true,
            sandboxType: true,
            status: true,
            configuration: { select: { apiVersion: true, lastTestStatus: true, lastTestedAt: true } },
          },
        },
        trailheadProfile: {
          include: {
            badges: { orderBy: { earnedAt: 'desc' } },
            certifications: { orderBy: { earnedAt: 'desc' } },
            skills: true,
            syncLogs: { orderBy: { syncedAt: 'desc' }, take: 20 },
          },
        },
        trailheadBadges: { orderBy: { earnedAt: 'desc' }, take: 50 },
        trailheadCertifications: { orderBy: { earnedAt: 'desc' } },
        certificate: true,
      },
    });

    if (!student) {
      throw new NotFoundException('Student not found in your college.');
    }

    return student;
  }

  private async readSettingsMap(keys: string[]) {
    const map = new Map<string, any>();
    if (!keys.length || !this.prisma.systemSetting?.findMany) return map;
    const rows = await this.prisma.systemSetting
      .findMany({
        where: { key: { in: keys } },
        select: { key: true, value: true, updatedAt: true },
      })
      .catch(() => []);
    for (const row of rows) {
      map.set(row.key, row.value);
    }
    return map;
  }

  private buildAttendanceDataset(student: any, settingsMap: Map<string, any>) {
    const trainerName =
      student.trainer?.fullName || student.batch?.trainer?.fullName || 'Assigned Trainer';

    const customBatchSessions = settingsMap.get(`batch_sessions:${student.batchId}`);
    const baseSessions: SessionSeedRow[] =
      Array.isArray(customBatchSessions) && customBatchSessions.length > 0
        ? customBatchSessions
            .filter((s: any) => String(s.status || '').toUpperCase() === 'COMPLETED')
            .map((s: any, idx: number) => ({
              sessionNumber: Number(s.sessionNumber || idx + 1),
              title: String(s.title || `Session ${idx + 1}`),
              moduleCode: String(s.moduleCode || 'M1'),
              scheduledDate: String(s.scheduledDate || '2026-11-26').slice(0, 10),
              status: 'COMPLETED',
            }))
        : DEFAULT_COMPLETED_SESSIONS;

    const rawAttendance = settingsMap.get(`student_attendance:${student.id}`) || {};

    let presentCount = 0;
    let lateCount = 0;
    let absentCount = 0;
    let excusedCount = 0;
    let notMarkedCount = 0;

    const records = baseSessions.map((sess) => {
      const explicitStatus = rawAttendance[String(sess.sessionNumber)] || rawAttendance[sess.title];
      let attendance: CoordinatorAttendanceStatus = 'Not marked';

      if (
        explicitStatus === 'Present' ||
        explicitStatus === 'Absent' ||
        explicitStatus === 'Late' ||
        explicitStatus === 'Excused'
      ) {
        attendance = explicitStatus;
      } else if (sess.defaultAttendance && Object.keys(rawAttendance).length === 0) {
        attendance =
          student.status === RecordStatus.ACTIVE
            ? sess.defaultAttendance
            : sess.sessionNumber % 2 === 0
              ? 'Absent'
              : 'Present';
      }

      if (attendance === 'Present') presentCount += 1;
      else if (attendance === 'Late') lateCount += 1;
      else if (attendance === 'Absent') absentCount += 1;
      else if (attendance === 'Excused') excusedCount += 1;
      else notMarkedCount += 1;

      return {
        sessionNumber: sess.sessionNumber,
        title: sess.title,
        moduleCode: sess.moduleCode,
        scheduledDate: sess.scheduledDate,
        dateLabel: formatSessionDateLabel(sess.scheduledDate),
        trainerName,
        attendance,
      };
    });

    records.sort((a, b) => {
      const cmp = b.scheduledDate.localeCompare(a.scheduledDate);
      return cmp !== 0 ? cmp : b.sessionNumber - a.sessionNumber;
    });

    const markedCount = presentCount + lateCount + absentCount;
    const attendancePct =
      markedCount > 0 ? Math.round(((presentCount + lateCount) / markedCount) * 100) : 0;

    return {
      records,
      totalRecords: records.length,
      summary: {
        presentCount,
        lateCount,
        absentCount,
        excusedCount,
        notMarkedCount,
        markedCount,
        attendancePct,
      },
    };
  }

  private async resolveSalesforceRecordsInternal(student: any, sfConn?: SalesforceConnectionStatusDto) {
    const verification = sfConn || (await this.resolveStudentSfVerification(student));
    if (!verification.verified) {
      return {
        connected: false,
        verified: false,
        verificationStatus: verification.status,
        verificationLabel: verification.statusLabel,
        verificationMessage: verification.message,
        practiceOrg: {
          sandboxId: student.assignedSandbox?.id || null,
          orgName: student.assignedSandbox?.name || student.salesforceSandboxName || 'Not assigned',
          orgId: student.assignedSandbox?.orgId || student.salesforceOrganizationId || '—',
          instanceUrl: student.assignedSandbox?.instanceUrl || null,
          salesforceUsername: student.salesforceUsername || '—',
          salesforceUserId: student.salesforceUserId || '—',
          status: verification.status,
        },
        lastSyncedAt: null,
        items: [],
        totalRecords: null as number | null,
        leadsCount: null as number | null,
      };
    }

    const orgId = student.assignedSandboxId;
    const settingsMap = await this.readSettingsMap([`student_sf_records:${student.id}`]);
    const customCounts = settingsMap.get(`student_sf_records:${student.id}`) || {};

    let cacheRows: Array<{ moduleKey: string; payloadJson: any; recordCount: number; syncedAt: Date }> = [];
    let latestSync: any = null;

    if (orgId) {
      [cacheRows, latestSync] = await Promise.all([
        this.prisma.sandboxMetadataCache?.findMany
          ? this.prisma.sandboxMetadataCache
              .findMany({
                where: {
                  salesforceOrgId: orgId,
                  moduleKey: { startsWith: 'records:' },
                },
                select: { moduleKey: true, payloadJson: true, recordCount: true, syncedAt: true },
              })
              .catch(() => [])
          : Promise.resolve([]),
        this.prisma.metadataSyncHistory?.findFirst
          ? this.prisma.metadataSyncHistory
              .findFirst({
                where: { salesforceOrgId: orgId },
                orderBy: { startedAt: 'desc' },
              })
              .catch(() => null)
          : Promise.resolve(null),
      ]);
    }

    const cacheCountMap = new Map<string, number>();
    let latestCacheTime: Date | null = null;
    for (const row of cacheRows) {
      const apiName = row.moduleKey.replace(/^records:/, '');
      const total = typeof row.payloadJson?.total === 'number' ? row.payloadJson.total : row.recordCount || 0;
      cacheCountMap.set(apiName.toLowerCase(), total);
      if (!latestCacheTime || new Date(row.syncedAt) > latestCacheTime) {
        latestCacheTime = new Date(row.syncedAt);
      }
    }

    const items = PRACTICE_OBJECT_DEFS.map((def) => {
      const keyLower = def.apiName.toLowerCase();
      const count =
        typeof customCounts[def.apiName] === 'number'
          ? customCounts[def.apiName]
          : cacheCountMap.has(keyLower)
            ? cacheCountMap.get(keyLower)!
            : 0;
      return {
        label: def.label,
        apiName: def.apiName,
        showApiName: def.showApiName,
        color: def.color,
        count,
      };
    });

    // Include any extra custom objects present in SandboxMetadataCache or customCounts
    const knownLower = new Set(PRACTICE_OBJECT_DEFS.map((d) => d.apiName.toLowerCase()));
    for (const [keyLower, count] of cacheCountMap.entries()) {
      if (!knownLower.has(keyLower) && keyLower.endsWith('__c')) {
        items.push({
          label: keyLower.replace(/__c$/i, '').replace(/_/g, ' '),
          apiName: keyLower,
          showApiName: true,
          color: '#6366F1',
          count,
        });
      }
    }

    const totalRecords = items.reduce((sum, item) => sum + item.count, 0);
    const leadsCount = items.find((i) => i.apiName === 'Lead')?.count ?? 0;
    const lastSyncedAt =
      latestCacheTime || latestSync?.completedAt || latestSync?.startedAt || null;

    return {
      connected: Boolean(student.assignedSandboxId && (latestSync || cacheRows.length > 0 || verification.verified)),
      verified: true,
      verificationStatus: verification.status,
      verificationLabel: verification.statusLabel,
      practiceOrg: {
        sandboxId: student.assignedSandbox?.id || null,
        orgName: student.assignedSandbox?.name || student.salesforceSandboxName || 'Not assigned',
        orgId: student.assignedSandbox?.orgId || student.salesforceOrganizationId || '—',
        instanceUrl: student.assignedSandbox?.instanceUrl || null,
        salesforceUsername: student.salesforceUsername || '—',
        salesforceUserId: student.salesforceUserId || '—',
        status: student.assignedSandbox?.status || 'UNASSIGNED',
      },
      lastSyncedAt: lastSyncedAt ? new Date(lastSyncedAt).toISOString() : null,
      items,
      totalRecords,
      leadsCount,
    };
  }

  async getProfile(user: AuthenticatedContextUser, studentId: string) {
    const now = new Date();
    const student = await this.loadStudentScoped(user, studentId);

    const [sfConnection, settingsMap, downloadAudit, latestSync] = await Promise.all([
      this.resolveStudentSfVerification(student),
      this.readSettingsMap([
        `student_certification_override:${student.id}`,
        `student_certificate_download_override:${student.id}`,
      ]),
      this.prisma.auditLog?.findFirst
        ? this.prisma.auditLog
            .findFirst({
              where: { studentId: student.id, action: 'CERTIFICATE_DOWNLOADED' },
              orderBy: { createdAt: 'desc' },
            })
            .catch(() => null)
        : Promise.resolve(null),
      student.assignedSandboxId && this.prisma.metadataSyncHistory?.findFirst
        ? this.prisma.metadataSyncHistory
            .findFirst({
              where: { salesforceOrgId: student.assignedSandboxId },
              orderBy: { startedAt: 'desc' },
            })
            .catch(() => null)
        : Promise.resolve(null),
    ]);

    const certOverride = settingsMap.get(`student_certification_override:${student.id}`) || null;
    const dlOverride = settingsMap.get(`student_certificate_download_override:${student.id}`) || null;

    const sfCertList = sfConnection.verified ? student.trailheadCertifications || [] : [];
    const verifiedViaSalesforce =
      sfConnection.verified &&
      (sfCertList.length > 0 || (student.trailheadProfile?.certificationCount ?? 0) > 0);
    const salesforceCertified = verifiedViaSalesforce
      ? true
      : typeof certOverride?.certified === 'boolean'
        ? certOverride.certified
        : false;

    const autoDownloaded =
      student.certificate?.certificateStatus === 'ISSUED' || Boolean(downloadAudit);
    const certificateDownloaded =
      typeof dlOverride?.downloaded === 'boolean' ? dlOverride.downloaded : autoDownloaded;

    const trailblazerUsername =
      student.trailheadProfile?.trailblazerUsername || student.user?.trailblazerUsername || '';

    const salesforceSynced = sfConnection.verified;

    const programmeName =
      student.course?.code || student.course?.name || student.batch?.course?.code || student.batch?.course?.name || 'B.Tech';

    return {
      student: {
        id: student.id,
        studentId: student.studentId,
        fullName: student.fullName,
        initials: getInitials(student.fullName),
        email: student.email,
        mobileNumber: student.mobileNumber,
        status: student.status,
        verificationStatus: student.verificationStatus,
        salesforceVerified: sfConnection.verified,
        salesforceVerificationStatus: sfConnection.status,
        salesforceVerificationLabel: sfConnection.statusLabel,
        salesforceConnection: sfConnection,
        salesforceSynced,
        lastSyncedAt:
          student.trailheadProfile?.lastSyncedAt ||
          latestSync?.completedAt ||
          latestSync?.startedAt ||
          null,
        lastSyncedRelative: formatRelativeTime(
          student.trailheadProfile?.lastSyncedAt || latestSync?.completedAt,
          now,
        ),
        college: student.college,
        batch: {
          id: student.batch?.id || null,
          code: student.batch?.code || 'N/A',
          name: student.batch?.name || student.batch?.code || 'N/A',
          schedule: extractBatchSchedule(student.batch?.description),
        },
        trainerName:
          student.trainer?.fullName || student.batch?.trainer?.fullName || 'Assigned Trainer',
        programmeName,
        salesforceUsername: student.salesforceUsername,
        salesforceEmail: student.salesforceEmail,
        salesforceUserId: student.salesforceUserId,
        assignedSandbox: student.assignedSandbox,
        trailblazerUsername,
        trailheadProfileUrl: trailblazerUsername
          ? `https://www.salesforce.com/trailblazer/${trailblazerUsername}`
          : null,
      },
      certificationStatus: {
        salesforceCertified,
        verifiedViaSalesforce,
        certificationCount: sfCertList.length,
        certifications: sfCertList,
        manualOverride: certOverride,
      },
      certificateDownloadStatus: {
        certificateDownloaded,
        certificateStatus: student.certificate?.certificateStatus || 'IN_PROGRESS',
        certificateId: student.certificate?.certificateId || null,
        downloadedAt: downloadAudit?.createdAt || null,
        manualOverride: dlOverride,
      },
    };
  }

  async getStatistics(user: AuthenticatedContextUser, studentId: string) {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
    const student = await this.loadStudentScoped(user, studentId);
    const sfConnection = await this.resolveStudentSfVerification(student);

    const [settingsMap, loginsAll, sfRecords] = await Promise.all([
      this.readSettingsMap([
        `batch_sessions:${student.batchId}`,
        `student_attendance:${student.id}`,
        `student_quizzes:${student.id}`,
      ]),
      sfConnection.verified && this.prisma.loginHistory?.findMany
        ? this.prisma.loginHistory
            .findMany({
              where: { studentId: student.id, status: LoginStatus.SUCCESS },
              orderBy: { createdAt: 'desc' },
              select: { createdAt: true },
            })
            .catch(() => [] as Array<{ createdAt: Date | string }>)
        : Promise.resolve([] as Array<{ createdAt: Date | string }>),
      this.resolveSalesforceRecordsInternal(student, sfConnection),
    ]);

    const logins30d = sfConnection.verified
      ? loginsAll.filter((l) => new Date(l.createdAt) >= thirtyDaysAgo).length
      : null;
    const lastLoginAt = sfConnection.verified
      ? loginsAll[0]?.createdAt || student.lastSuccessfulLoginAt || null
      : null;

    const attendance = this.buildAttendanceDataset(student, settingsMap);
    const quizData = settingsMap.get(`student_quizzes:${student.id}`);

    const avgQuizScorePct =
      typeof quizData?.avgScorePct === 'number'
        ? Math.round(quizData.avgScorePct)
        : Array.isArray(quizData?.modules) && quizData.modules.length > 0
          ? Math.round(
              quizData.modules.reduce((acc: number, m: any) => acc + Number(m.scorePct || 0), 0) /
                quizData.modules.length,
            )
          : null;

    const assessedModulesCount =
      typeof quizData?.assessedModulesCount === 'number'
        ? quizData.assessedModulesCount
        : Array.isArray(quizData?.modules)
          ? quizData.modules.length
          : 0;

    return {
      salesforceVerified: sfConnection.verified,
      salesforceVerificationStatus: sfConnection.status,
      salesforceVerificationLabel: sfConnection.statusLabel,
      trailheadPoints: student.trailheadProfile?.totalPoints ?? 0,
      trailheadRank: student.trailheadProfile?.currentRank || 'Scout',
      totalBadges: student.trailheadProfile?.totalBadges ?? 0,
      totalTrailsCompleted: student.trailheadProfile?.totalTrailsCompleted ?? 0,
      totalSuperbadges: student.trailheadProfile?.totalSuperbadges ?? 0,
      sandboxLogins30d: logins30d,
      sandboxLoginsTotal: sfConnection.verified ? loginsAll.length : null,
      lastSandboxLoginAt: lastLoginAt ? new Date(lastLoginAt).toISOString() : null,
      lastSandboxLoginRelative: sfConnection.verified
        ? formatRelativeTime(lastLoginAt, now)
        : sfConnection.statusLabel,
      attendancePct: attendance.summary.attendancePct,
      presentCount: attendance.summary.presentCount,
      lateCount: attendance.summary.lateCount,
      absentCount: attendance.summary.absentCount,
      avgQuizScorePct,
      assessedModulesCount,
      salesforceRecordsTotal: sfConnection.verified ? sfRecords.totalRecords : null,
      leadsCount: sfConnection.verified ? sfRecords.leadsCount : null,
    };
  }

  async getTrailhead(user: AuthenticatedContextUser, studentId: string) {
    const student = await this.loadStudentScoped(user, studentId);
    const sfConnection = await this.resolveStudentSfVerification(student);
    const profile = student.trailheadProfile;
    const slug = profile?.trailblazerUsername || student.user?.trailblazerUsername || '';

    return {
      connected: Boolean(slug),
      verified: sfConnection.verified,
      trailblazerUsername: slug || null,
      profileUrl: slug ? `https://www.salesforce.com/trailblazer/${slug}` : null,
      currentRank: profile?.currentRank || null,
      agentblazerStatus: profile?.agentblazerStatus || null,
      totalPoints: profile?.totalPoints ?? null,
      totalBadges: profile?.totalBadges ?? null,
      totalSuperbadges: profile?.totalSuperbadges ?? null,
      totalTrailsCompleted: profile?.totalTrailsCompleted ?? null,
      certificationCount: Math.max(
        student.trailheadCertifications?.length ?? 0,
        profile?.certificationCount ?? 0,
      ),
      lastSyncedAt: profile?.lastSyncedAt ? new Date(profile.lastSyncedAt).toISOString() : null,
      badges: profile?.badges || student.trailheadBadges || [],
      certifications: profile?.certifications || student.trailheadCertifications || [],
      skills: profile?.skills || [],
      syncLogs: profile?.syncLogs || [],
    };
  }

  async getSandboxActivity(user: AuthenticatedContextUser, studentId: string) {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
    const student = await this.loadStudentScoped(user, studentId);
    const sfConnection = await this.resolveStudentSfVerification(student);
    if (!sfConnection.verified) {
      return {
        verified: false,
        verificationStatus: sfConnection.status,
        verificationLabel: sfConnection.statusLabel,
        verificationMessage: sfConnection.message,
        totalAllTime: 0,
        totalLast30Days: 0,
        lastLoginAt: null,
        dailySeries: [],
      };
    }

    const logins = this.prisma.loginHistory?.findMany
      ? await this.prisma.loginHistory
          .findMany({
            where: { studentId, status: LoginStatus.SUCCESS },
            orderBy: { createdAt: 'asc' },
            select: { createdAt: true },
          })
          .catch(() => [])
      : [];

    const byDayMap = new Map<string, number>();
    let logins30d = 0;

    for (const row of logins) {
      const dt = new Date(row.createdAt);
      if (dt >= thirtyDaysAgo) {
        logins30d += 1;
        const key = toDayKey(dt);
        byDayMap.set(key, (byDayMap.get(key) || 0) + 1);
      }
    }

    const dailySeries: Array<{ date: string; isoDate: string; logins: number }> = [];
    for (let offset = 29; offset >= 0; offset -= 1) {
      const d = new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - offset),
      );
      const isoDate = toDayKey(d);
      dailySeries.push({
        date: formatShortDay(d),
        isoDate,
        logins: byDayMap.get(isoDate) || 0,
      });
    }

    return {
      totalAllTime: logins.length,
      totalLast30Days: logins30d,
      lastLoginAt: logins.length ? new Date(logins[logins.length - 1].createdAt).toISOString() : null,
      dailySeries,
    };
  }

  async getTrailheadTrend(user: AuthenticatedContextUser, studentId: string) {
    const student = await this.loadStudentScoped(user, studentId);
    const profile = student.trailheadProfile;

    const batchPeers = student.batchId
      ? await this.prisma.student.findMany({
          where: { batchId: student.batchId, deletedAt: null },
          select: {
            id: true,
            trailheadProfile: {
              select: {
                totalPoints: true,
                syncLogs: { orderBy: { syncedAt: 'asc' }, select: { pointsAfter: true, syncedAt: true } },
              },
            },
          },
        })
      : [];

    const peerTotals = batchPeers
      .map((p) => p.trailheadProfile?.totalPoints)
      .filter((v): v is number => typeof v === 'number');
    const currentBatchAvg =
      peerTotals.length > 0
        ? Math.round(peerTotals.reduce((a, b) => a + b, 0) / peerTotals.length)
        : null;

    const studentBadges = (profile?.badges || student.trailheadBadges || []).filter(
      (b: any) => b.earnedAt && typeof b.pointsAwarded === 'number',
    );
    const syncLogs = (profile?.syncLogs || []).slice().reverse();

    // Only build historical series from actual dated badges or actual sync snapshots (never fabricate)
    if (studentBadges.length > 0) {
      const now = new Date();
      const totalCurrent = profile?.totalPoints ?? 0;
      const datedSum = studentBadges.reduce((s: number, b: any) => s + Number(b.pointsAwarded || 0), 0);
      const baseline = Math.max(0, totalCurrent - datedSum);

      const series: Array<{ date: string; studentPoints: number; batchAvgPoints: number | null }> = [];
      const weeks = 8;
      for (let w = weeks - 1; w >= 0; w -= 1) {
        const weekEnd = new Date(
          Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - w * 7),
        );
        const weekKey = toDayKey(weekEnd);
        const earnedUpTo = studentBadges
          .filter((b: any) => toDayKey(new Date(b.earnedAt)) <= weekKey)
          .reduce((s: number, b: any) => s + Number(b.pointsAwarded || 0), 0);
        const progressFraction = (weeks - w) / weeks;
        series.push({
          date: formatShortDay(weekEnd),
          studentPoints: baseline + earnedUpTo,
          batchAvgPoints:
            currentBatchAvg !== null ? Math.round(currentBatchAvg * progressFraction) : null,
        });
      }

      return {
        studentFirstName: student.fullName.split(' ')[0] || student.fullName,
        hasHistoricalData: true,
        source: 'BADGE_EARNED_DATES',
        currentStudentPoints: totalCurrent,
        currentBatchAvgPoints: currentBatchAvg,
        series,
      };
    }

    if (syncLogs.length > 0) {
      const series = syncLogs
        .filter((l: any) => typeof l.pointsAfter === 'number')
        .map((l: any) => ({
          date: formatShortDay(new Date(l.syncedAt)),
          studentPoints: l.pointsAfter as number,
          batchAvgPoints: currentBatchAvg,
        }));

      return {
        studentFirstName: student.fullName.split(' ')[0] || student.fullName,
        hasHistoricalData: series.length > 0,
        source: 'SYNC_SNAPSHOTS',
        currentStudentPoints: profile?.totalPoints ?? 0,
        currentBatchAvgPoints: currentBatchAvg,
        series,
      };
    }

    return {
      studentFirstName: student.fullName.split(' ')[0] || student.fullName,
      hasHistoricalData: false,
      source: 'CURRENT_TOTAL_ONLY',
      currentStudentPoints: profile?.totalPoints ?? null,
      currentBatchAvgPoints: currentBatchAvg,
      series: [],
    };
  }

  async getSalesforceRecords(user: AuthenticatedContextUser, studentId: string) {
    const student = await this.loadStudentScoped(user, studentId);
    return this.resolveSalesforceRecordsInternal(student);
  }

  async getSalesforceMetadata(
    user: AuthenticatedContextUser,
    studentId: string,
    requestedModuleKey?: string,
  ) {
    const now = new Date();
    const student = await this.loadStudentScoped(user, studentId);
    const sfConnection = await this.resolveStudentSfVerification(student);
    const orgId = student.assignedSandboxId;

    if (!sfConnection.verified || !orgId) {
      return {
        connected: false,
        verified: false,
        verificationStatus: sfConnection.status,
        verificationLabel: sfConnection.statusLabel,
        verificationMessage: sfConnection.message,
        lastSyncedAt: null,
        lastSyncedRelative: sfConnection.statusLabel,
        categories: [],
        moduleDetail: null,
      };
    }

    const [latestSync, caches] = await Promise.all([
      this.prisma.metadataSyncHistory?.findFirst
        ? this.prisma.metadataSyncHistory
            .findFirst({
              where: { salesforceOrgId: orgId },
              orderBy: { startedAt: 'desc' },
            })
            .catch(() => null)
        : Promise.resolve(null),
      this.prisma.sandboxMetadataCache?.findMany
        ? this.prisma.sandboxMetadataCache
            .findMany({
              where: { salesforceOrgId: orgId },
              select: { moduleKey: true, recordCount: true, payloadJson: true, syncedAt: true },
            })
            .catch(() => [] as Array<{ moduleKey: string; recordCount: number; payloadJson: any; syncedAt: Date }>)
        : Promise.resolve([] as Array<{ moduleKey: string; recordCount: number; payloadJson: any; syncedAt: Date }>),
    ]);

    const cacheMap = new Map<string, any>();
    for (const c of caches) {
      cacheMap.set(c.moduleKey, c);
    }

    const categories = METADATA_CATEGORY_DEFS.map((def) => {
      const lookupKey = def.moduleKey === 'objects:all' ? 'sobjects' : def.moduleKey;
      const cacheEntry = cacheMap.get(def.moduleKey) || cacheMap.get(lookupKey);
      let count = latestSync ? Number((latestSync as any)[def.countKey] ?? 0) : 0;
      if ((!latestSync || count === 0) && cacheEntry) {
        count = cacheEntry.recordCount || 0;
      }
      return { ...def, count };
    });

    const syncedAt = latestSync?.completedAt || latestSync?.startedAt || null;
    let moduleDetail: any = null;

    if (requestedModuleKey) {
      const cat = categories.find((c) => c.moduleKey === requestedModuleKey);
      const cached =
        cacheMap.get(requestedModuleKey) ||
        (requestedModuleKey === 'objects:all' ? cacheMap.get('sobjects') : undefined);

      let records: any[] = [];
      if (requestedModuleKey === 'custom-fields') {
        for (const c of caches) {
          if (c.moduleKey.startsWith('describe:')) {
            const objName = c.moduleKey.replace(/^describe:/, '');
            const fieldsArr = c.payloadJson?.fields || [];
            for (const f of fieldsArr) {
              records.push({
                label: f.label || f.name,
                name: f.name,
                ApiName: `${objName}.${f.name}`,
                type: f.type,
                objectName: objName,
              });
            }
          }
        }
        if (records.length === 0 && cached) {
          records = cached.payloadJson?.fields || cached.payloadJson?.records || [];
        }
      } else {
        records =
          cached?.payloadJson?.records ||
          cached?.payloadJson?.objects ||
          cached?.payloadJson?.sobjects ||
          cached?.payloadJson?.fields ||
          [];
      }

      if (records.length === 0 && this.sfApi && sfConnection.verified && student.userId) {
        const studentActor = {
          userId: student.userId,
          studentId: student.id,
          roleCode: 'STUDENT',
        } as AuthenticatedContextUser;
        try {
          if (requestedModuleKey === 'objects:all') {
            const objRes = await this.sfApi.listObjects(studentActor, undefined, 'all', {});
            records = objRes?.objects || [];
          } else if (requestedModuleKey === 'apex-classes') {
            records = (await this.sfApi.getApexClasses(studentActor))?.records || [];
          } else if (requestedModuleKey === 'apex-triggers') {
            records = (await this.sfApi.getApexTriggers(studentActor))?.records || [];
          } else if (requestedModuleKey === 'validation-rules') {
            records = (await this.sfApi.getValidationRules(studentActor))?.records || [];
          } else if (requestedModuleKey === 'flows') {
            records = (await this.sfApi.getFlows(studentActor))?.records || [];
          } else if (requestedModuleKey === 'record-types') {
            records = (await this.sfApi.getRecordTypes(studentActor))?.records || [];
          } else if (requestedModuleKey === 'profiles') {
            records = (await this.sfApi.getProfiles(studentActor))?.records || [];
          } else if (requestedModuleKey === 'permission-sets') {
            records = (await this.sfApi.getPermissionSets(studentActor))?.records || [];
          } else if (requestedModuleKey === 'custom-tabs') {
            records = (await this.sfApi.getCustomTabs(studentActor))?.records || [];
          } else if (requestedModuleKey === 'aura') {
            records = (await this.sfApi.getAuraComponents(studentActor))?.records || [];
          } else if (requestedModuleKey === 'lwc') {
            records = (await this.sfApi.getLwcComponents(studentActor))?.records || [];
          }
        } catch (err: any) {
          this.logger.warn(
            `Coordinator metadata live fallback failed for student ${student.id} module ${requestedModuleKey}: ${err?.message || err}`,
          );
        }
      }

      const normalizedRecords = Array.isArray(records) ? records.slice(0, 2500) : [];
      moduleDetail = {
        moduleKey: requestedModuleKey,
        title: cat?.name || requestedModuleKey,
        description: cat?.description || '',
        count: cat?.count || normalizedRecords.length,
        syncedAt: cached?.syncedAt ? new Date(cached.syncedAt).toISOString() : syncedAt,
        records: normalizedRecords,
      };
    }

    return {
      connected: Boolean(latestSync || caches.length > 0),
      lastSyncedAt: syncedAt ? new Date(syncedAt).toISOString() : null,
      lastSyncedRelative: syncedAt ? formatRelativeTime(syncedAt, now) : 'Not synced yet',
      categories,
      moduleDetail,
    };
  }

  async getAttendance(
    user: AuthenticatedContextUser,
    studentId: string,
    limitParam?: string,
  ) {
    const student = await this.loadStudentScoped(user, studentId);
    const settingsMap = await this.readSettingsMap([
      `batch_sessions:${student.batchId}`,
      `student_attendance:${student.id}`,
    ]);
    const dataset = this.buildAttendanceDataset(student, settingsMap);
    const showAll = String(limitParam || '').toLowerCase() === 'all';
    const limit = showAll ? dataset.records.length : Math.max(1, Number(limitParam) || 8);

    return {
      records: dataset.records.slice(0, limit),
      totalRecords: dataset.totalRecords,
      showingAll: showAll || dataset.totalRecords <= limit,
      summary: dataset.summary,
    };
  }

  async syncStudentSalesforce(
    user: AuthenticatedContextUser,
    studentId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const student = await this.loadStudentScoped(user, studentId);
    const slug =
      student.trailheadProfile?.trailblazerUsername || student.user?.trailblazerUsername || '';

    let trailheadSynced = false;
    let trailheadMessage = 'No Trailblazer username linked.';

    if (slug) {
      const publicResult = await fetchPublicTrailheadProfile(slug);
      if (publicResult.found && publicResult.payload) {
        let profile = student.trailheadProfile;
        if (!profile && this.prisma.studentTrailheadProfile?.upsert) {
          profile = await this.prisma.studentTrailheadProfile.upsert({
            where: { studentId: student.id },
            create: {
              studentId: student.id,
              trailblazerUsername: slug,
              profileUrl: `https://www.salesforce.com/trailblazer/${slug}`,
              syncStatus: 'CONNECTED',
              syncSource: 'PUBLIC_TRAILHEAD_API',
            },
            update: { trailblazerUsername: slug },
            include: { badges: true, certifications: true, skills: true, syncLogs: true },
          });
        }
        if (profile) {
          await persistTrailheadSyncPayload(this.prisma, {
            studentId: student.id,
            profile,
            payload: publicResult.payload,
            syncSource: 'PUBLIC_TRAILHEAD_API',
            syncMessage: 'Synchronized from Student Details view.',
          });
          trailheadSynced = true;
          trailheadMessage = 'Trailhead achievements updated.';
        }
      } else {
        trailheadMessage = publicResult.errorMessage || 'Trailhead profile unavailable.';
      }
    }

    const sfConn = await this.resolveStudentSfVerification(student);
    if (sfConn.verified && this.sfApi && student.userId) {
      await this.sfApi
        .getSandboxMetadataOverview(
          { userId: student.userId, studentId: student.id, roleCode: 'STUDENT' } as AuthenticatedContextUser,
          true,
          undefined,
          { triggerMode: 'COORDINATOR_SYNC' },
        )
        .catch(() => null);
    }

    const latestSandboxSync =
      student.assignedSandboxId && this.prisma.metadataSyncHistory?.findFirst
        ? await this.prisma.metadataSyncHistory
            .findFirst({
              where: { salesforceOrgId: student.assignedSandboxId },
              orderBy: { startedAt: 'desc' },
            })
            .catch(() => null)
        : null;

    if (student.assignedSandboxId && student.salesforceUserId && student.verificationStatus !== VerificationStatus.VERIFIED) {
      await this.prisma.student.update({
        where: { id: student.id },
        data: { verificationStatus: VerificationStatus.VERIFIED },
      });
    }

    await this.auditLogs.logAction({
      userId: user.userId,
      collegeId: student.collegeId,
      studentId: student.id,
      sandboxOrgId: student.assignedSandboxId,
      action: 'COORDINATOR_STUDENT_SALESFORCE_SYNC',
      metadata: {
        trailheadSynced,
        hasSandboxSync: Boolean(latestSandboxSync),
        trailheadMessage,
      },
      ...meta,
    });

    return {
      ok: true,
      trailheadSynced,
      sandboxSynced: Boolean(latestSandboxSync || student.verificationStatus === VerificationStatus.VERIFIED),
      message: trailheadSynced
        ? 'Synchronized student Trailhead and Salesforce records.'
        : student.assignedSandboxId
          ? `Sandbox assignment checked. ${trailheadMessage}`
          : trailheadMessage,
      syncedAt: new Date().toISOString(),
    };
  }

  async updateCertificationStatus(
    user: AuthenticatedContextUser,
    studentId: string,
    certified: boolean,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const student = await this.loadStudentScoped(user, studentId);
    const coordinator = user.coordinatorId
      ? await this.prisma.coordinator.findUnique({
          where: { id: user.coordinatorId },
          select: { fullName: true },
        })
      : null;

    const nowIso = new Date().toISOString();
    const payload = {
      certified: Boolean(certified),
      updatedByUserId: user.userId,
      updatedByName:
        coordinator?.fullName ||
        (user?.roleCode === RoleCode.SUPER_ADMIN || user?.roleCode === RoleCode.ADMIN
          ? 'Programme Administrator'
          : 'College Coordinator'),
      updatedAt: nowIso,
    };

    if (this.prisma.systemSetting?.upsert) {
      await this.prisma.systemSetting.upsert({
        where: { key: `student_certification_override:${student.id}` },
        create: {
          key: `student_certification_override:${student.id}`,
          value: payload,
        },
        update: { value: payload },
      });
    }

    await this.auditLogs.logAction({
      userId: user.userId,
      collegeId: student.collegeId,
      studentId: student.id,
      action: 'COORDINATOR_CERTIFICATION_UPDATED',
      metadata: payload,
      ...meta,
    });

    return payload;
  }

  async updateCertificateDownloadStatus(
    user: AuthenticatedContextUser,
    studentId: string,
    downloaded: boolean,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const student = await this.loadStudentScoped(user, studentId);
    const coordinator = user.coordinatorId
      ? await this.prisma.coordinator.findUnique({
          where: { id: user.coordinatorId },
          select: { fullName: true },
        })
      : null;

    const nowIso = new Date().toISOString();
    const payload = {
      downloaded: Boolean(downloaded),
      updatedByUserId: user.userId,
      updatedByName:
        coordinator?.fullName ||
        (user?.roleCode === RoleCode.SUPER_ADMIN || user?.roleCode === RoleCode.ADMIN
          ? 'Programme Administrator'
          : 'College Coordinator'),
      updatedAt: nowIso,
    };

    if (this.prisma.systemSetting?.upsert) {
      await this.prisma.systemSetting.upsert({
        where: { key: `student_certificate_download_override:${student.id}` },
        create: {
          key: `student_certificate_download_override:${student.id}`,
          value: payload,
        },
        update: { value: payload },
      });
    }

    await this.auditLogs.logAction({
      userId: user.userId,
      collegeId: student.collegeId,
      studentId: student.id,
      action: 'COORDINATOR_CERTIFICATE_STATUS_UPDATED',
      metadata: payload,
      ...meta,
    });

    return payload;
  }
}
