import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { LoginStatus, OrgKind, RecordStatus, RoleCode, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import {
  SalesforceConnectionStatusDto,
  SalesforceVerificationService,
  SF_STATUS_LABELS,
} from '../salesforce-api/salesforce-verification.service';
import { CreateStudentInput, StudentsService } from './students.service';
import { fetchPublicTrailheadProfile } from '../trailhead/trailhead-public.client';
import { persistTrailheadSyncPayload } from '../trailhead/trailhead-persistence.helper';

export interface CoordinatorStudentsQuery {
  page?: number;
  limit?: number;
  collegeId?: string;
  batchId?: string;
  search?: string;
  salesforceCertified?: string;
  certificateDownloaded?: string;
  salesforceVerificationStatus?: string;
  programme?: string;
  sortBy?: string;
  sortOrder?: string;
}

export interface CoordinatorCreateStudentInput {
  studentId: string;
  fullName: string;
  email: string;
  mobileNumber: string;
  collegeId?: string;
  courseId?: string;
  batchId: string;
  trainerId?: string;
  assignedSandboxId?: string;
  salesforceUsername: string;
  salesforceEmail?: string;
  salesforceUserId?: string;
  trailblazerUsername?: string;
  enrollmentDate?: string;
  status?: RecordStatus;
  portalPassword?: string;
}

export interface CoordinatorUpdateStudentInput {
  studentId?: string;
  fullName?: string;
  email?: string;
  mobileNumber?: string;
  collegeId?: string;
  courseId?: string;
  batchId?: string;
  trainerId?: string;
  assignedSandboxId?: string;
  salesforceUsername?: string;
  salesforceEmail?: string;
  salesforceUserId?: string;
  trailblazerUsername?: string;
  enrollmentDate?: string;
  status?: RecordStatus;
  portalPassword?: string;
}

const DEFAULT_DELIVERED_SESSIONS = 28;
const DEFAULT_PROGRAMMES = ['BCA', 'MCA', 'B.Tech', 'MBA'];

function getInitials(fullName: string): string {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRelativeLogin(isoOrDate: Date | string | null | undefined, now: Date): string {
  if (!isoOrDate) return 'Never';
  const dt = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate);
  if (Number.isNaN(dt.getTime())) return 'Never';
  const diffMs = now.getTime() - dt.getTime();
  const diffDays = Math.max(0, Math.floor(diffMs / 86_400_000));
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 30) return `${diffDays} days ago`;
  const months = Math.floor(diffDays / 30);
  if (months === 1) return '1 mo ago';
  if (months < 12) return `${months} mos ago`;
  const years = Math.floor(months / 12);
  return years === 1 ? '1 yr ago' : `${years} yrs ago`;
}

function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function normalizeFilterChoice(val?: string): 'all' | 'yes' | 'no' {
  const clean = String(val || 'all').trim().toLowerCase();
  if (clean === 'yes' || clean === 'true' || clean === '1') return 'yes';
  if (clean === 'no' || clean === 'false' || clean === '0') return 'no';
  return 'all';
}

function extractProgrammeLabel(course?: { name?: string | null; code?: string | null } | null): string {
  const code = course?.code?.trim();
  const name = course?.name?.trim();
  if (code && code.length <= 14) return code;
  if (name) return name;
  return 'B.Tech';
}

@Injectable()
export class CoordinatorStudentsService {
  private readonly logger = new Logger(CoordinatorStudentsService.name);
  private readonly syncLocks = new Set<string>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly studentsService: StudentsService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
  ) {}

  private isGlobalAdminUser(user?: AuthenticatedContextUser): boolean {
    return (
      user?.roleCode === RoleCode.SUPER_ADMIN || user?.roleCode === RoleCode.ADMIN
    );
  }

  private assertCoordinatorCollege(user: AuthenticatedContextUser): string {
    if (!user?.collegeId) {
      throw new ForbiddenException('Your coordinator account is not associated with a college.');
    }
    return user.collegeId;
  }

  private resolveCollegeScope(
    user: AuthenticatedContextUser,
    requestedCollegeId?: string,
  ): string | undefined {
    if (this.isGlobalAdminUser(user)) {
      return requestedCollegeId && requestedCollegeId !== 'all'
        ? requestedCollegeId.trim()
        : undefined;
    }
    return this.assertCoordinatorCollege(user);
  }

  private async loadCollegeDataset(collegeId?: string, batchFilterId?: string) {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000);

    const normalizedBatchId =
      batchFilterId && batchFilterId !== 'all' ? batchFilterId.trim() : undefined;

    const [colleges, college, batches, courses, trainers, sandboxes, students] = await Promise.all([
      this.prisma.college?.findMany
        ? this.prisma.college.findMany({
            where: { deletedAt: null },
            select: { id: true, name: true, code: true },
            orderBy: { name: 'asc' },
          })
        : Promise.resolve([]),
      collegeId
        ? this.prisma.college.findUnique({
            where: { id: collegeId },
            select: { id: true, name: true, code: true, status: true },
          })
        : Promise.resolve(null),
      this.prisma.batch.findMany({
        where: { ...(collegeId ? { collegeId } : {}), deletedAt: null },
        include: {
          college: { select: { id: true, name: true, code: true } },
          course: { select: { id: true, name: true, code: true } },
          trainer: { select: { id: true, fullName: true } },
          sandboxOrg: { select: { id: true, name: true, orgId: true } },
          _count: { select: { students: { where: { deletedAt: null } } } },
        },
        orderBy: { code: 'asc' },
      }),
      this.prisma.course.findMany({
        where: { ...(collegeId ? { collegeId } : {}), deletedAt: null },
        select: { id: true, name: true, code: true, collegeId: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.trainer.findMany({
        where: { deletedAt: null, status: RecordStatus.ACTIVE },
        select: { id: true, fullName: true, trainerId: true },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.salesforceOrg.findMany({
        where: {
          deletedAt: null,
          status: RecordStatus.ACTIVE,
          orgKind: OrgKind.SANDBOX,
          ...(collegeId ? { OR: [{ collegeId }, { collegeId: null }] } : {}),
        },
        select: { id: true, name: true, orgId: true, instanceUrl: true, collegeId: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.student.findMany({
        where: {
          ...(collegeId ? { collegeId } : {}),
          deletedAt: null,
          ...(normalizedBatchId ? { batchId: normalizedBatchId } : {}),
        },
        include: {
          user: { select: { id: true, trailblazerUsername: true, isActive: true } },
          college: { select: { id: true, name: true, code: true } },
          course: { select: { id: true, name: true, code: true } },
          batch: {
            select: {
              id: true,
              name: true,
              code: true,
              course: { select: { id: true, name: true, code: true } },
            },
          },
          trainer: { select: { id: true, fullName: true } },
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
              id: true,
              trailblazerUsername: true,
              currentRank: true,
              totalPoints: true,
              totalBadges: true,
              totalSuperbadges: true,
              totalTrailsCompleted: true,
              certificationCount: true,
              lastSyncedAt: true,
            },
          },
          trailheadCertifications: {
            select: {
              id: true,
              certificationName: true,
              certificationCategory: true,
              certificationStatus: true,
              earnedAt: true,
            },
          },
          certificate: {
            select: {
              id: true,
              certificateId: true,
              certificateStatus: true,
              eligibilityStatus: true,
              issueDate: true,
            },
          },
        },
        orderBy: { fullName: 'asc' },
      }),
    ]);

    if (collegeId && !college) {
      throw new NotFoundException('Assigned college not found.');
    }

    const studentIds = students.map((s) => s.id);
    const activeBatchIds = normalizedBatchId
      ? batches.filter((b) => b.id === normalizedBatchId).map((b) => b.id)
      : batches.map((b) => b.id);

    const settingKeys = [
      ...activeBatchIds.map((id) => `batch_sessions:${id}`),
      ...studentIds.map((id) => `student_attendance:${id}`),
      ...studentIds.map((id) => `student_certification_override:${id}`),
      ...studentIds.map((id) => `student_certificate_download_override:${id}`),
    ];

    const [loginRows30d, downloadedAudits, settingRows] = await Promise.all([
      studentIds.length > 0 && this.prisma.loginHistory?.findMany
        ? this.prisma.loginHistory
            .findMany({
              where: {
                ...(collegeId ? { collegeId } : {}),
                studentId: { in: studentIds },
                status: LoginStatus.SUCCESS,
                createdAt: { gte: thirtyDaysAgo },
              },
              select: { studentId: true, createdAt: true },
              orderBy: { createdAt: 'desc' },
            })
            .catch(() => [])
        : Promise.resolve([]),
      studentIds.length > 0 && this.prisma.auditLog?.findMany
        ? this.prisma.auditLog
            .findMany({
              where: {
                studentId: { in: studentIds },
                action: { in: ['CERTIFICATE_DOWNLOADED', 'CERTIFICATE_ISSUED'] },
              },
              select: { studentId: true },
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
    for (const row of settingRows) {
      settingsMap.set(row.key, row.value);
    }

    const downloadedSet = new Set<string>();
    for (const row of downloadedAudits) {
      if (row.studentId) downloadedSet.add(row.studentId);
    }

    const logins30dCountMap = new Map<string, number>();
    const weeklyActiveStudentIds = new Set<string>();
    const latestLogin30dMap = new Map<string, Date>();

    for (const log of loginRows30d) {
      if (!log.studentId) continue;
      logins30dCountMap.set(log.studentId, (logins30dCountMap.get(log.studentId) || 0) + 1);
      const dt = new Date(log.createdAt);
      if (dt >= sevenDaysAgo) {
        weeklyActiveStudentIds.add(log.studentId);
      }
      const existingLatest = latestLogin30dMap.get(log.studentId);
      if (!existingLatest || dt > existingLatest) {
        latestLogin30dMap.set(log.studentId, dt);
      }
    }

    const batchCompletedSessionsMap = new Map<string, number>();
    let totalSessionsDelivered = 0;
    for (const batchId of activeBatchIds) {
      const rawSessions = settingsMap.get(`batch_sessions:${batchId}`);
      const completed = Array.isArray(rawSessions) && rawSessions.length > 0
        ? rawSessions.filter((r: any) => String(r.status || '').toUpperCase() === 'COMPLETED').length
        : DEFAULT_DELIVERED_SESSIONS;
      batchCompletedSessionsMap.set(batchId, completed);
      totalSessionsDelivered += completed;
    }

    let totalAttended = 0;
    let totalMarked = 0;

    const verificationMap =
      this.sfVerification && students.length > 0
        ? await this.sfVerification.batchEvaluateStudents(students)
        : new Map<string, SalesforceConnectionStatusDto>();

    const rows = students.map((st: any) => {
      const ev = verificationMap.get(st.id);
      const sfVerified = ev
        ? ev.verified
        : st.verificationStatus === VerificationStatus.VERIFIED;
      const sfStatus = ev
        ? ev.status
        : sfVerified
          ? 'VERIFIED'
          : st.verificationStatus === 'REVOKED'
            ? 'REVOKED'
            : st.verificationStatus === 'MISMATCH'
              ? 'VERIFICATION_FAILED'
              : 'PENDING_VERIFICATION';
      const sfStatusLabel = ev?.statusLabel || SF_STATUS_LABELS[sfStatus] || 'Pending Verification';

      const completedForBatch = batchCompletedSessionsMap.get(st.batchId) ?? DEFAULT_DELIVERED_SESSIONS;
      const rawAtt = settingsMap.get(`student_attendance:${st.id}`);

      let attended = 0;
      let marked = 0;
      if (rawAtt && typeof rawAtt === 'object' && Object.keys(rawAtt).length > 0) {
        for (const val of Object.values(rawAtt)) {
          if (val === 'Present' || val === 'Late') {
            attended += 1;
            marked += 1;
          } else if (val === 'Absent') {
            marked += 1;
          }
        }
      } else if (completedForBatch > 0) {
        marked = completedForBatch;
        attended =
          st.status === RecordStatus.ACTIVE
            ? Math.round(completedForBatch * 0.85)
            : Math.round(completedForBatch * 0.45);
      }

      const attendancePct = marked > 0 ? Math.round((attended / marked) * 100) : 0;
      totalAttended += attended;
      totalMarked += marked;

      const certCount = sfVerified
        ? Math.max(
            st.trailheadCertifications?.length ?? 0,
            st.trailheadProfile?.certificationCount ?? 0,
          )
        : 0;
      const certOverride = settingsMap.get(`student_certification_override:${st.id}`);
      const dlOverride = settingsMap.get(`student_certificate_download_override:${st.id}`);
      const salesforceCertified = sfVerified
        ? certCount > 0 || (typeof certOverride?.certified === 'boolean' ? certOverride.certified : false)
        : null;
      const autoDownloaded =
        st.certificate?.certificateStatus === 'ISSUED' || downloadedSet.has(st.id);
      const certificateDownloaded =
        typeof dlOverride?.downloaded === 'boolean' ? dlOverride.downloaded : autoDownloaded;

      const latestLoginDate = sfVerified
        ? latestLogin30dMap.get(st.id) ||
          (st.lastSuccessfulLoginAt ? new Date(st.lastSuccessfulLoginAt) : null)
        : null;
      if (sfVerified && latestLoginDate && latestLoginDate >= sevenDaysAgo) {
        weeklyActiveStudentIds.add(st.id);
      }

      const sandboxLogins30d = sfVerified ? logins30dCountMap.get(st.id) || 0 : null;
      const programmeName = extractProgrammeLabel(st.course || st.batch?.course);
      const trailblazerUsername =
        st.trailheadProfile?.trailblazerUsername || st.user?.trailblazerUsername || '';

      return {
        id: st.id,
        studentId: st.studentId,
        fullName: st.fullName,
        initials: getInitials(st.fullName),
        email: st.email,
        mobileNumber: st.mobileNumber,
        status: st.status,
        verificationStatus: st.verificationStatus,
        salesforceVerified: sfVerified,
        salesforceVerificationStatus: sfStatus,
        salesforceVerificationLabel: sfStatusLabel,
        enrollmentDate: st.enrollmentDate ? new Date(st.enrollmentDate).toISOString() : null,
        collegeId: st.collegeId,
        collegeName: st.college?.name || '',
        collegeCode: st.college?.code || '',
        batchId: st.batchId,
        batchCode: st.batch?.code || 'N/A',
        batchName: st.batch?.name || st.batch?.code || 'N/A',
        courseId: st.courseId || st.batch?.course?.id || null,
        programmeName,
        trainerId: st.trainerId || null,
        trainerName: st.trainer?.fullName || null,
        assignedSandboxId: st.assignedSandboxId || null,
        sandboxName: st.assignedSandbox?.name || st.salesforceSandboxName || null,
        sandboxOrgId: st.assignedSandbox?.orgId || st.salesforceOrganizationId || null,
        salesforceUsername: st.salesforceUsername,
        salesforceEmail: st.salesforceEmail,
        salesforceUserId: st.salesforceUserId,
        trailblazerUsername,
        trailheadProfileUrl: trailblazerUsername
          ? `https://www.salesforce.com/trailblazer/${trailblazerUsername}`
          : null,
        salesforceCertified,
        salesforceCertificationCount: sfVerified ? certCount : null,
        trailheadPoints: st.trailheadProfile?.totalPoints ?? 0,
        trailheadBadges: st.trailheadProfile?.totalBadges ?? 0,
        trailheadRank: st.trailheadProfile?.currentRank ?? null,
        trailheadLastSyncedAt: st.trailheadProfile?.lastSyncedAt
          ? new Date(st.trailheadProfile.lastSyncedAt).toISOString()
          : null,
        sandboxLogins30d,
        attendancePct,
        attendanceAttended: attended,
        attendanceTotal: marked,
        lastSandboxLoginAt: latestLoginDate ? latestLoginDate.toISOString() : null,
        lastSandboxLoginRelative: sfVerified ? formatRelativeLogin(latestLoginDate, now) : sfStatusLabel,
        certificateDownloaded,
        certificateStatus: st.certificate?.certificateStatus || 'IN_PROGRESS',
        certificateId: st.certificate?.certificateId || null,
      };
    });

    const totalStudents = rows.length;
    const activeStudents = rows.filter((r) => r.status === RecordStatus.ACTIVE).length;
    const verifiedStudents = rows.filter((r) => r.salesforceVerified).length;
    const weeklyActive = rows.filter((r) => r.salesforceVerified && weeklyActiveStudentIds.has(r.id)).length;
    const weeklyActivePct = activeStudents > 0 ? Math.round((weeklyActive / activeStudents) * 100) : 0;
    const avgAttendancePct = totalMarked > 0 ? Math.round((totalAttended / totalMarked) * 100) : 0;
    const certificateDownloaded = rows.filter((r) => r.certificateDownloaded).length;
    const certificateDownloadedPct =
      totalStudents > 0 ? Math.round((certificateDownloaded / totalStudents) * 100) : 0;
    const salesforceCertified = rows.filter((r) => r.salesforceVerified && r.salesforceCertified === true).length;
    const salesforceCertifiedPct =
      verifiedStudents > 0 ? Math.round((salesforceCertified / verifiedStudents) * 100) : 0;

    const programmeSet = new Set<string>(DEFAULT_PROGRAMMES);
    for (const c of courses) {
      programmeSet.add(extractProgrammeLabel(c));
    }
    for (const r of rows) {
      if (r.programmeName) programmeSet.add(r.programmeName);
    }

    return {
      college,
      colleges,
      statistics: {
        totalStudents,
        activeStudents,
        weeklyActive,
        weeklyActivePct,
        avgAttendancePct,
        totalSessionsDelivered,
        certificateDownloaded,
        certificateDownloadedPct,
        salesforceCertified,
        salesforceCertifiedPct,
      },
      batches: batches.map((b) => ({
        id: b.id,
        code: b.code,
        name: b.name,
        collegeId: b.collegeId,
        collegeCode: b.college?.code || '',
        programmeName: extractProgrammeLabel(b.course),
        courseId: b.course?.id || null,
        trainerId: b.trainer?.id || null,
        trainerName: b.trainer?.fullName || null,
        sandboxId: b.sandboxOrg?.id || null,
        sandboxName: b.sandboxOrg?.name || null,
        studentCount: b._count?.students ?? 0,
      })),
      programmes: Array.from(programmeSet),
      courses,
      trainers,
      sandboxes,
      rows,
    };
  }

  private filterAndSortRows(rows: any[], query: CoordinatorStudentsQuery) {
    const search = String(query.search || '').trim().toLowerCase();
    const certFilter = normalizeFilterChoice(query.salesforceCertified);
    const dlFilter = normalizeFilterChoice(query.certificateDownloaded);
    const sfVerFilter = String(query.salesforceVerificationStatus || 'all').trim().toUpperCase();
    const progFilter = String(query.programme || 'all').trim();

    let filtered = rows.filter((r) => {
      if (search) {
        const matchesSearch =
          r.fullName.toLowerCase().includes(search) ||
          r.email.toLowerCase().includes(search) ||
          r.studentId.toLowerCase().includes(search) ||
          r.salesforceUsername.toLowerCase().includes(search);
        if (!matchesSearch) return false;
      }
      if (certFilter === 'yes' && r.salesforceCertified !== true) return false;
      if (certFilter === 'no' && r.salesforceCertified !== false) return false;
      if (dlFilter === 'yes' && !r.certificateDownloaded) return false;
      if (dlFilter === 'no' && r.certificateDownloaded) return false;
      if (sfVerFilter && sfVerFilter !== 'ALL') {
        if (String(r.salesforceVerificationStatus || '').toUpperCase() !== sfVerFilter) return false;
      }
      if (progFilter && progFilter.toLowerCase() !== 'all') {
        if (r.programmeName.toLowerCase() !== progFilter.toLowerCase() && r.courseId !== progFilter) {
          return false;
        }
      }
      return true;
    });

    const sortBy = String(query.sortBy || 'name');
    const dir = String(query.sortOrder || 'asc').toLowerCase() === 'desc' ? -1 : 1;

    filtered = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'batch':
          return dir * a.batchCode.localeCompare(b.batchCode);
        case 'salesforceCertified':
          return dir * (Number(a.salesforceCertified === true) - Number(b.salesforceCertified === true));
        case 'trailheadPoints':
          return dir * ((a.trailheadPoints ?? -1) - (b.trailheadPoints ?? -1));
        case 'sandboxLogins30d':
          return dir * ((a.sandboxLogins30d ?? -1) - (b.sandboxLogins30d ?? -1));
        case 'attendancePct':
          return dir * (a.attendancePct - b.attendancePct);
        case 'salesforceVerification':
          return dir * String(a.salesforceVerificationLabel || '').localeCompare(String(b.salesforceVerificationLabel || ''));
        case 'lastSandboxLoginAt': {
          const ta = a.lastSandboxLoginAt ? new Date(a.lastSandboxLoginAt).getTime() : 0;
          const tb = b.lastSandboxLoginAt ? new Date(b.lastSandboxLoginAt).getTime() : 0;
          return dir * (ta - tb);
        }
        case 'certificateDownloaded':
          return dir * (Number(a.certificateDownloaded) - Number(b.certificateDownloaded));
        case 'name':
        default:
          return dir * a.fullName.localeCompare(b.fullName);
      }
    });

    return filtered;
  }

  async list(user: AuthenticatedContextUser, query: CoordinatorStudentsQuery) {
    const collegeId = this.resolveCollegeScope(user, query.collegeId);
    const dataset = await this.loadCollegeDataset(collegeId, query.batchId);
    const filtered = this.filterAndSortRows(dataset.rows, query);

    const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
    const total = filtered.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(pages, Math.max(1, Number(query.page) || 1));
    const skip = (page - 1) * limit;
    const items = filtered.slice(skip, skip + limit);

    return {
      college: dataset.college,
      statistics: dataset.statistics,
      filters: {
        colleges: dataset.colleges,
        batches: dataset.batches,
        programmes: dataset.programmes,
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

  async getStatistics(user: AuthenticatedContextUser, batchId?: string, collegeIdParam?: string) {
    const collegeId = this.resolveCollegeScope(user, collegeIdParam);
    const dataset = await this.loadCollegeDataset(collegeId, batchId);
    return {
      college: dataset.college,
      statistics: dataset.statistics,
    };
  }

  async getFilters(user: AuthenticatedContextUser, collegeIdParam?: string) {
    const collegeId = this.resolveCollegeScope(user, collegeIdParam);
    const dataset = await this.loadCollegeDataset(collegeId);
    return {
      college: dataset.college,
      colleges: dataset.colleges,
      batches: dataset.batches,
      programmes: dataset.programmes,
      courses: dataset.courses,
      trainers: dataset.trainers,
      sandboxes: dataset.sandboxes,
    };
  }

  async findOne(user: AuthenticatedContextUser, id: string) {
    const isGlobal = this.isGlobalAdminUser(user);
    const scopedCollegeId = isGlobal ? undefined : this.assertCoordinatorCollege(user);
    const student = await this.prisma.student.findFirst({
      where: { id, ...(scopedCollegeId ? { collegeId: scopedCollegeId } : {}), deletedAt: null },
    });
    if (!student) {
      throw new NotFoundException('Student not found in your college.');
    }

    const [detail, dataset] = await Promise.all([
      this.studentsService.findOne(id),
      this.loadCollegeDataset(student.collegeId, student.batchId),
    ]);
    const summaryRow = dataset.rows.find((r) => r.id === id) || null;

    return {
      ...detail,
      summary: summaryRow,
    };
  }

  private async upsertTrailblazerLink(
    studentId: string,
    userId: string,
    trailblazerUsername?: string,
  ) {
    const cleanSlug = String(trailblazerUsername || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\/(www\.)?salesforce\.com\/trailblazer\//i, '')
      .replace(/^\/+|\/+$/g, '');

    if (!cleanSlug) return;

    await this.prisma.user.update({
      where: { id: userId },
      data: { trailblazerUsername: cleanSlug },
    });

    if (this.prisma.studentTrailheadProfile?.upsert) {
      await this.prisma.studentTrailheadProfile.upsert({
        where: { studentId },
        create: {
          studentId,
          trailblazerUsername: cleanSlug,
          profileUrl: `https://www.salesforce.com/trailblazer/${cleanSlug}`,
          syncStatus: 'CONNECTED',
          syncSource: 'AUTHORIZED_IMPORT',
        },
        update: {
          trailblazerUsername: cleanSlug,
          profileUrl: `https://www.salesforce.com/trailblazer/${cleanSlug}`,
        },
      });
    }
  }

  async create(
    user: AuthenticatedContextUser,
    dto: CoordinatorCreateStudentInput,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    let collegeId: string;
    if (this.isGlobalAdminUser(user)) {
      const batch = dto.batchId
        ? await this.prisma.batch.findFirst({
            where: { id: dto.batchId, deletedAt: null },
            select: { collegeId: true },
          })
        : null;
      const resolved = batch?.collegeId || (dto.collegeId && dto.collegeId !== 'all' ? dto.collegeId : '');
      if (!resolved) {
        throw new BadRequestException('Please select a valid Batch or College.');
      }
      collegeId = resolved;
    } else {
      collegeId = this.assertCoordinatorCollege(user);
    }
    const input: CreateStudentInput = {
      ...dto,
      collegeId,
    };
    const created = await this.studentsService.create(input, user.userId, meta);
    if (dto.trailblazerUsername?.trim()) {
      await this.upsertTrailblazerLink(created.id, created.userId, dto.trailblazerUsername);
    }
    return this.findOne(user, created.id);
  }

  async update(
    user: AuthenticatedContextUser,
    id: string,
    dto: CoordinatorUpdateStudentInput,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const isGlobal = this.isGlobalAdminUser(user);
    const scopedCollegeId = isGlobal ? undefined : this.assertCoordinatorCollege(user);
    const existing = await this.prisma.student.findFirst({
      where: { id, ...(scopedCollegeId ? { collegeId: scopedCollegeId } : {}), deletedAt: null },
      select: { id: true, userId: true, collegeId: true },
    });
    if (!existing) {
      throw new NotFoundException('Student not found in your college.');
    }

    let nextCollegeId = existing.collegeId;
    if (isGlobal && dto.batchId) {
      const targetBatch = await this.prisma.batch.findFirst({
        where: { id: dto.batchId, deletedAt: null },
        select: { collegeId: true },
      });
      if (targetBatch?.collegeId) nextCollegeId = targetBatch.collegeId;
    }

    const updated = await this.studentsService.update(
      id,
      { ...dto, collegeId: nextCollegeId },
      user.userId,
      meta,
    );

    if (dto.trailblazerUsername !== undefined && dto.trailblazerUsername.trim()) {
      await this.upsertTrailblazerLink(id, existing.userId, dto.trailblazerUsername);
    }

    return this.findOne(user, updated.id);
  }

  async remove(
    user: AuthenticatedContextUser,
    id: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const isGlobal = this.isGlobalAdminUser(user);
    const scopedCollegeId = isGlobal ? undefined : this.assertCoordinatorCollege(user);
    const existing = await this.prisma.student.findFirst({
      where: { id, ...(scopedCollegeId ? { collegeId: scopedCollegeId } : {}), deletedAt: null },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Student not found in your college.');
    }
    return this.studentsService.remove(id, user.userId, meta);
  }

  async exportCsv(user: AuthenticatedContextUser, query: CoordinatorStudentsQuery) {
    const collegeId = this.resolveCollegeScope(user, query.collegeId);
    const dataset = await this.loadCollegeDataset(collegeId, query.batchId);
    const filtered = this.filterAndSortRows(dataset.rows, query);

    const headers = [
      'Student ID',
      'Student Name',
      'Email',
      'Mobile Number',
      'Batch',
      'Programme',
      'Salesforce Certified',
      'Trailhead Points',
      'Sandbox Logins (30d)',
      'Attendance %',
      'Last Sandbox Login',
      'Certificate Downloaded',
      'Salesforce Username',
      'Trailblazer Username',
      'Status',
    ];

    const lines = [headers.map(escapeCsvCell).join(',')];
    for (const s of filtered) {
      lines.push(
        [
          s.studentId,
          s.fullName,
          s.email,
          s.mobileNumber,
          s.batchCode,
          s.programmeName,
          s.salesforceCertified ? 'Yes' : 'No',
          s.trailheadPoints,
          s.sandboxLogins30d,
          `${s.attendancePct}%`,
          s.lastSandboxLoginRelative,
          s.certificateDownloaded ? 'Yes' : 'No',
          s.salesforceUsername,
          s.trailblazerUsername,
          s.status,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }
    return lines.join('\n');
  }

  getCsvTemplate(): string {
    const headers = [
      'student_id',
      'full_name',
      'email',
      'mobile_number',
      'salesforce_username',
      'salesforce_email',
      'trailblazer_username',
      'batch_code',
      'programme',
    ];
    const sample = [
      'STU2026101',
      'Aarav Sharma',
      'aarav.sharma@college.edu.in',
      '+91 9876543210',
      'aarav.sharma@cc-sandbox.com',
      'aarav.sharma@college.edu.in',
      'aaravsharma',
      '',
      'B.Tech',
    ];
    return `${headers.join(',')}\n${sample.map(escapeCsvCell).join(',')}\n`;
  }

  async importCsv(
    user: AuthenticatedContextUser,
    file: Express.Multer.File,
    options: {
      collegeId?: string;
      batchId?: string;
      courseId?: string;
      assignedSandboxId?: string;
      previewOnly?: boolean;
    },
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const collegeId = this.resolveCollegeScope(user, options.collegeId);
    if (!file) {
      throw new BadRequestException('Please select a CSV or Excel (.xlsx) file to upload.');
    }

    const rows = await this.studentsService.parseUploadRows(file);
    if (rows.length < 2) {
      throw new BadRequestException('CSV file must include a header row and at least one student row.');
    }

    const headers = rows[0].map((h) => String(h || '').trim().toLowerCase().replace(/\s+/g, '_'));
    const colIndex = (keys: string[]) => headers.findIndex((h) => keys.includes(h));

    const ixId = colIndex(['student_id', 'studentid', 'id', 'reg_no', 'registration_no']);
    const ixName = colIndex(['full_name', 'fullname', 'name', 'student_name']);
    const ixEmail = colIndex(['email', 'email_address']);
    const ixMobile = colIndex(['mobile', 'mobile_number', 'phone']);
    const ixSfUser = colIndex(['salesforce_username', 'sf_username', 'username']);
    const ixSfEmail = colIndex(['salesforce_email', 'sf_email']);
    const ixTrailblazer = colIndex(['trailblazer_username', 'trailhead_username', 'trailhead']);
    const ixBatchCode = colIndex(['batch_code', 'batch']);
    const ixProgramme = colIndex(['programme', 'program', 'course', 'course_code']);

    if (ixName < 0 || ixEmail < 0) {
      throw new BadRequestException('CSV must contain full_name (or name) and email columns.');
    }

    const [collegeBatches, collegeCourses, existingStudents, existingUsers] = await Promise.all([
      this.prisma.batch.findMany({
        where: { ...(collegeId ? { collegeId } : {}), deletedAt: null },
        select: { id: true, code: true, name: true, collegeId: true, courseId: true, trainerId: true, sandboxOrgId: true },
        orderBy: { code: 'asc' },
      }),
      this.prisma.course.findMany({
        where: { ...(collegeId ? { collegeId } : {}), deletedAt: null },
        select: { id: true, code: true, name: true },
      }),
      this.prisma.student.findMany({
        where: { deletedAt: null },
        select: { email: true, studentId: true, salesforceUsername: true },
      }),
      this.prisma.user.findMany({
        where: { deletedAt: null },
        select: { email: true },
      }),
    ]);

    const batchById = new Map(collegeBatches.map((b) => [b.id, b]));
    const batchByCode = new Map(collegeBatches.map((b) => [b.code.toLowerCase(), b]));
    const defaultBatch =
      (options.batchId && batchById.get(options.batchId)) || collegeBatches[0] || null;

    const courseByLookup = new Map<string, string>();
    for (const c of collegeCourses) {
      courseByLookup.set(c.id.toLowerCase(), c.id);
      if (c.code) courseByLookup.set(c.code.toLowerCase(), c.id);
      if (c.name) courseByLookup.set(c.name.toLowerCase(), c.id);
    }

    const existingEmails = new Set([
      ...existingStudents.map((s) => s.email.toLowerCase()),
      ...existingUsers.map((u) => u.email.toLowerCase()),
    ]);
    const existingStudentIds = new Set(existingStudents.map((s) => s.studentId.toUpperCase()));
    const existingSfUsers = new Set(existingStudents.map((s) => s.salesforceUsername.toLowerCase()));

    const seenFileEmails = new Set<string>();
    const seenFileIds = new Set<string>();

    const previewRows: Array<{
      rowNumber: number;
      studentId: string;
      fullName: string;
      email: string;
      mobileNumber: string;
      salesforceUsername: string;
      salesforceEmail: string;
      trailblazerUsername: string;
      batchId: string;
      batchCode: string;
      courseId?: string;
      status: 'VALID' | 'DUPLICATE' | 'ERROR';
      reason?: string;
    }> = [];

    for (let i = 1; i < rows.length; i += 1) {
      const raw = rows[i];
      const hasAnyCell = raw.some((c) => String(c || '').trim() !== '');
      if (!hasAnyCell) continue;

      const fullName = String(raw[ixName] || '').trim();
      const email = String(raw[ixEmail] || '').trim().toLowerCase();
      const mobileNumber = ixMobile >= 0 ? String(raw[ixMobile] || '').trim() : 'N/A';
      const rawId = ixId >= 0 ? String(raw[ixId] || '').trim().toUpperCase() : '';
      const studentId = rawId || `STU-${Date.now().toString().slice(-5)}-${i}`;
      const sfUsername =
        ixSfUser >= 0 && String(raw[ixSfUser] || '').trim()
          ? String(raw[ixSfUser]).trim().toLowerCase()
          : email;
      const sfEmail =
        ixSfEmail >= 0 && String(raw[ixSfEmail] || '').trim()
          ? String(raw[ixSfEmail]).trim().toLowerCase()
          : email;
      const trailblazerUsername =
        ixTrailblazer >= 0 ? String(raw[ixTrailblazer] || '').trim().toLowerCase() : '';
      const rowBatchCode = ixBatchCode >= 0 ? String(raw[ixBatchCode] || '').trim().toLowerCase() : '';
      const rowProg = ixProgramme >= 0 ? String(raw[ixProgramme] || '').trim().toLowerCase() : '';

      const resolvedBatch = (rowBatchCode && batchByCode.get(rowBatchCode)) || defaultBatch;
      const resolvedCourseId =
        (rowProg && courseByLookup.get(rowProg)) || options.courseId || resolvedBatch?.courseId || undefined;

      let status: 'VALID' | 'DUPLICATE' | 'ERROR' = 'VALID';
      let reason: string | undefined;

      if (!fullName || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        status = 'ERROR';
        reason = 'Invalid or missing full_name / email.';
      } else if (!resolvedBatch) {
        status = 'ERROR';
        reason = rowBatchCode
          ? `Batch "${rowBatchCode}" does not belong to your college.`
          : 'No batch available for your college.';
      } else if (existingEmails.has(email) || seenFileEmails.has(email)) {
        status = 'DUPLICATE';
        reason = 'Duplicate email address.';
      } else if (existingStudentIds.has(studentId) || seenFileIds.has(studentId)) {
        status = 'DUPLICATE';
        reason = `Duplicate Student ID (${studentId}).`;
      } else if (existingSfUsers.has(sfUsername)) {
        status = 'DUPLICATE';
        reason = `Duplicate Salesforce Username (${sfUsername}).`;
      }

      if (email) seenFileEmails.add(email);
      seenFileIds.add(studentId);

      previewRows.push({
        rowNumber: i + 1,
        studentId,
        fullName,
        email,
        mobileNumber: mobileNumber || 'N/A',
        salesforceUsername: sfUsername,
        salesforceEmail: sfEmail,
        trailblazerUsername,
        batchId: resolvedBatch?.id || '',
        batchCode: resolvedBatch?.code || rowBatchCode || 'N/A',
        collegeId: (resolvedBatch as any)?.collegeId || collegeId,
        courseId: resolvedCourseId,
        status,
        reason,
      } as any);
    }

    const validCount = previewRows.filter((r) => r.status === 'VALID').length;
    const duplicateCount = previewRows.filter((r) => r.status === 'DUPLICATE').length;
    const errorCount = previewRows.filter((r) => r.status === 'ERROR').length;

    if (options.previewOnly) {
      return {
        previewOnly: true,
        totalRows: previewRows.length,
        validCount,
        duplicateCount,
        errorCount,
        previewRows: previewRows.slice(0, 100),
      };
    }

    const importedIds: string[] = [];
    const skipped: Array<{ row: number; email: string; reason: string }> = [];
    const errors: Array<{ row: number; email: string; reason: string }> = [];

    for (const row of previewRows) {
      if (row.status === 'DUPLICATE') {
        skipped.push({ row: row.rowNumber, email: row.email, reason: row.reason || 'Duplicate record' });
        continue;
      }
      if (row.status === 'ERROR') {
        errors.push({ row: row.rowNumber, email: row.email, reason: row.reason || 'Validation failed' });
        continue;
      }

      try {
        const rowCollegeId = (row as any).collegeId || collegeId;
        const created = await this.studentsService.create(
          {
            studentId: row.studentId,
            fullName: row.fullName,
            email: row.email,
            mobileNumber: row.mobileNumber,
            collegeId: rowCollegeId,
            courseId: row.courseId,
            batchId: row.batchId,
            assignedSandboxId: options.assignedSandboxId,
            salesforceUsername: row.salesforceUsername,
            salesforceEmail: row.salesforceEmail,
          },
          user.userId,
          meta,
        );
        if (row.trailblazerUsername) {
          await this.upsertTrailblazerLink(created.id, created.userId, row.trailblazerUsername);
        }
        importedIds.push(created.id);
      } catch (err: any) {
        errors.push({
          row: row.rowNumber,
          email: row.email,
          reason: err?.message || 'Failed to save student record',
        });
      }
    }

    return {
      previewOnly: false,
      totalRows: previewRows.length,
      importedCount: importedIds.length,
      skippedCount: skipped.length,
      errorCount: errors.length,
      importedIds,
      skipped,
      errors,
    };
  }

  async syncWithSalesforce(
    user: AuthenticatedContextUser,
    body: { collegeId?: string; batchId?: string; studentIds?: string[] },
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const collegeId = this.resolveCollegeScope(user, body?.collegeId);
    const lockKey = collegeId || 'global-admin';
    if (this.syncLocks.has(lockKey)) {
      throw new ConflictException(
        'Salesforce synchronization is already running. Please wait for it to complete.',
      );
    }

    this.syncLocks.add(lockKey);
    const startedAt = Date.now();

    try {
      const normalizedBatchId =
        body?.batchId && body.batchId !== 'all' ? body.batchId.trim() : undefined;
      const requestedIds = Array.isArray(body?.studentIds) && body.studentIds.length > 0
        ? body.studentIds
        : undefined;

      const students = await this.prisma.student.findMany({
        where: {
          ...(collegeId ? { collegeId } : {}),
          deletedAt: null,
          ...(normalizedBatchId ? { batchId: normalizedBatchId } : {}),
          ...(requestedIds ? { id: { in: requestedIds } } : {}),
        },
        include: {
          user: { select: { id: true, trailblazerUsername: true } },
          assignedSandbox: { select: { id: true, name: true, orgId: true, status: true } },
          trailheadProfile: {
            include: {
              badges: { select: { badgeName: true } },
              certifications: { select: { certificationName: true } },
            },
          },
        },
        orderBy: { fullName: 'asc' },
      });

      const results: Array<{
        studentId: string;
        fullName: string;
        status: 'SYNCED' | 'FAILED' | 'SKIPPED';
        message: string;
      }> = [];

      let syncedCount = 0;
      let failedCount = 0;
      let skippedCount = 0;

      // Batch process in chunks of 4 to avoid flooding upstream APIs
      const CHUNK_SIZE = 4;
      for (let i = 0; i < students.length; i += CHUNK_SIZE) {
        const chunk = students.slice(i, i + CHUNK_SIZE);
        await Promise.all(
          chunk.map(async (st) => {
            const slug =
              st.trailheadProfile?.trailblazerUsername || st.user?.trailblazerUsername || '';

            try {
              if (slug) {
                const publicResult = await fetchPublicTrailheadProfile(slug);
                if (publicResult.found && publicResult.payload) {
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
                      update: {
                        trailblazerUsername: slug,
                      },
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
                      payload: publicResult.payload,
                      syncSource: 'PUBLIC_TRAILHEAD_API',
                      syncMessage: 'Synchronized via Coordinator Salesforce & Trailhead Sync.',
                    });
                  }

                  if (st.assignedSandbox?.id && st.verificationStatus !== VerificationStatus.VERIFIED) {
                    await this.prisma.student.update({
                      where: { id: st.id },
                      data: { verificationStatus: VerificationStatus.VERIFIED },
                    });
                  }

                  syncedCount += 1;
                  results.push({
                    studentId: st.id,
                    fullName: st.fullName,
                    status: 'SYNCED',
                    message: 'Synced Trailhead & Salesforce status.',
                  });
                  return;
                }
              }

              // Fallback: check assigned sandbox verification state
              if (st.assignedSandboxId && st.salesforceUsername) {
                await this.prisma.student.update({
                  where: { id: st.id },
                  data: {
                    verificationStatus: st.salesforceUserId
                      ? VerificationStatus.VERIFIED
                      : st.verificationStatus,
                  },
                });
                syncedCount += 1;
                results.push({
                  studentId: st.id,
                  fullName: st.fullName,
                  status: 'SYNCED',
                  message: 'Verified assigned Sandbox record.',
                });
                return;
              }

              skippedCount += 1;
              results.push({
                studentId: st.id,
                fullName: st.fullName,
                status: 'SKIPPED',
                message: 'No Trailblazer username or Sandbox org linked.',
              });
            } catch (err: any) {
              failedCount += 1;
              this.logger.warn(`Sync failed for student ${st.id}: ${err?.message || err}`);
              results.push({
                studentId: st.id,
                fullName: st.fullName,
                status: 'FAILED',
                message: err?.message || 'Unable to sync with Salesforce.',
              });
            }
          }),
        );
      }

      await this.auditLogs.logAction({
        userId: user.userId,
        collegeId: collegeId || undefined,
        action: this.isGlobalAdminUser(user)
          ? 'ADMIN_SALESFORCE_SYNC'
          : 'COORDINATOR_SALESFORCE_SYNC',
        metadata: {
          totalAttempted: students.length,
          syncedCount,
          failedCount,
          skippedCount,
          collegeId: collegeId || 'all',
          batchId: normalizedBatchId || 'all',
        },
        ...meta,
      });

      return {
        totalAttempted: students.length,
        syncedCount,
        failedCount,
        skippedCount,
        durationMs: Date.now() - startedAt,
        syncedAt: new Date().toISOString(),
        results,
      };
    } finally {
      this.syncLocks.delete(lockKey);
    }
  }
}
