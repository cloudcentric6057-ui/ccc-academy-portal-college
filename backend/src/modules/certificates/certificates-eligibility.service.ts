import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { RecordStatus, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { StudentSessionsService } from '../dashboard/student-sessions.service';
import { TrailheadProfileService } from '../trailhead/trailhead-profile.service';
import {
  SalesforceConnectionStatusDto,
  SalesforceVerificationService,
  UNVERIFIED_STUDENT_NOTICE,
} from '../salesforce-api/salesforce-verification.service';

export interface EvaluatedRequirement {
  requirementId: string;
  requirementName: string;
  requirementType: string;
  description: string;
  isMandatory: boolean;
  displayOrder: number;
  currentValue: number | null;
  requiredValue: number;
  unitLabel: string;
  currentLabel: string;
  requiredLabel: string;
  completionPercentage: number;
  status: 'MET' | 'IN_PROGRESS' | 'PENDING_VERIFICATION' | 'FAILED' | 'UNAVAILABLE';
}

export const DEFAULT_REQUIREMENTS = [
  {
    id: 'default-req-attendance',
    requirementName: 'Minimum 80% attendance',
    requirementType: 'ATTENDANCE_PCT',
    description: 'Mandatory policy — certificate is only issued to students with 80% or higher attendance.',
    minimumValue: 80,
    unitLabel: '%',
    isMandatory: true,
    displayOrder: 1,
  },
  {
    id: 'default-req-sessions',
    requirementName: 'Programme completion',
    requirementType: 'SESSION_COMPLETION_PCT',
    description: 'All scheduled sessions across the curriculum modules must be completed.',
    minimumValue: 100,
    unitLabel: '%',
    isMandatory: true,
    displayOrder: 2,
  },
  {
    id: 'default-req-trailhead',
    requirementName: '15+ Trailhead badges',
    requirementType: 'TRAILHEAD_BADGES',
    description: 'Complete hands-on Trailhead modules aligned with the curriculum.',
    minimumValue: 15,
    unitLabel: 'badges',
    isMandatory: true,
    displayOrder: 3,
  },
  {
    id: 'default-req-salesforce',
    requirementName: 'Active Salesforce practice org',
    requirementType: 'SALESFORCE_RECORDS',
    description: 'Synced practice org with verified hands-on sandbox metadata or records.',
    minimumValue: 20,
    unitLabel: 'records',
    isMandatory: false,
    displayOrder: 4,
  },
];

@Injectable()
export class CertificatesEligibilityService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly sessionsService?: StudentSessionsService,
    @Optional() private readonly trailheadProfileService?: TrailheadProfileService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
  ) {}

  async evaluateStudentEligibility(user: AuthenticatedContextUser) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const student = await this.prisma.student.findUnique({
      where: { id: user.studentId },
      include: {
        user: { select: { id: true, email: true, trailblazerUsername: true } },
        college: { select: { id: true, name: true, code: true } },
        course: { select: { id: true, name: true, code: true } },
        batch: {
          select: {
            id: true,
            name: true,
            code: true,
            trainer: { select: { fullName: true } },
          },
        },
        trainer: { select: { fullName: true } },
        assignedSandbox: { select: { id: true, name: true, orgId: true } },
      },
    });
    if (!student) throw new NotFoundException('Student profile not found.');

    // 1. Gather Attendance & Sessions dynamically
    const sessionData = this.sessionsService
      ? await this.sessionsService.getStudentSessions(user).catch(() => null)
      : null;

    const attendancePct = sessionData?.stats?.attendancePct ?? null;
    const totalSessions = sessionData?.stats?.totalSyllabusSessions ?? 45;
    const completedSessions = sessionData?.stats?.completedCount ?? 0;
    const sessionCompletionPct =
      totalSessions > 0 ? Math.min(100, Math.round((completedSessions / totalSessions) * 100)) : 0;

    // 2. Check Salesforce Sandbox verification status
    let sfConnection: SalesforceConnectionStatusDto;
    if (this.sfVerification && this.prisma.salesforceOAuthConnection) {
      sfConnection = await this.sfVerification.resolveForStudent(student.id);
    } else {
      const isVer = student.verificationStatus === VerificationStatus.VERIFIED && Boolean(student.assignedSandboxId);
      sfConnection = {
        verified: isVer,
        status: isVer ? 'VERIFIED' : 'PENDING_VERIFICATION',
        statusLabel: isVer ? 'Verified' : 'Pending Verification',
        message: isVer ? 'Salesforce Sandbox account is connected and verified.' : UNVERIFIED_STUDENT_NOTICE,
        studentId: student.id,
        orgId: student.assignedSandbox?.orgId || null,
        orgName: student.assignedSandbox?.name || null,
        salesforceUsername: student.salesforceUsername || null,
        salesforceEmail: student.salesforceEmail || null,
        salesforceUserId: student.salesforceUserId || null,
        instanceUrl: null,
        environmentType: null,
        connectionStatus: isVer ? 'VERIFIED' : 'PENDING_VERIFICATION',
        verificationStatus: student.verificationStatus || 'PENDING',
        lastVerifiedAt: null,
        lastSyncedAt: null,
        tokenExpiresAt: null,
        hasRefreshToken: false,
        errorMessage: isVer ? null : UNVERIFIED_STUDENT_NOTICE,
      };
    }

    // 3. Gather Trailhead metrics independently of Salesforce Sandbox verification
    const trailheadData = this.trailheadProfileService
      ? await this.trailheadProfileService.getFullProfile(user).catch(() => null)
      : null;
    const trailheadBadges = trailheadData?.profile?.totalBadges ?? null;
    const trailheadPoints = trailheadData?.profile?.totalPoints ?? null;
    const trailheadRank =
      trailheadData?.rankProgress?.currentRank || trailheadData?.profile?.currentRank || null;
    const trailheadTrails = trailheadData?.profile?.totalTrailsCompleted ?? null;

    // 4. Gather Salesforce Sandbox sync/activity count cleanly ONLY when Verified
    let sfRecordCount: number | null = null;
    if (sfConnection.verified && this.prisma.metadataSyncHistory?.findFirst && student.assignedSandboxId) {
      const latestSync = await this.prisma.metadataSyncHistory
        .findFirst({
          where: { salesforceOrgId: student.assignedSandboxId, status: 'SUCCESS' },
          orderBy: { completedAt: 'desc' },
          select: { totalObjectsCount: true, totalFieldsCount: true },
        })
        .catch(() => null);
      if (latestSync) {
        sfRecordCount = latestSync.totalObjectsCount || latestSync.totalFieldsCount || null;
      }
    }

    // 4. Optional assessment scores from SystemSetting
    let assessmentStats: { total: number; completed: number; avgScorePct: number | null; passed: boolean } = {
      total: 0,
      completed: 0,
      avgScorePct: null,
      passed: false,
    };
    if (this.prisma.systemSetting?.findUnique) {
      const assessSetting = await this.prisma.systemSetting
        .findUnique({ where: { key: `student_assessments:${student.id}` } })
        .catch(() => null);
      if (assessSetting?.value && typeof assessSetting.value === 'object') {
        const v: any = assessSetting.value;
        assessmentStats = {
          total: Number(v.total || 0),
          completed: Number(v.completed || 0),
          avgScorePct: typeof v.avgScorePct === 'number' ? v.avgScorePct : null,
          passed: Boolean(v.passed),
        };
      }
    }

    // 5. Load configured programme requirements (or global defaults if none exist yet)
    let configuredReqs: any[] = [];
    if (this.prisma.certificateRequirement?.findMany) {
      const rows: any[] = await this.prisma.certificateRequirement
        .findMany({
          where: {
            status: RecordStatus.ACTIVE,
            OR: [
              ...(student.courseId ? [{ programmeId: student.courseId }] : []),
              { programmeId: null },
            ],
          },
          orderBy: { displayOrder: 'asc' },
        })
        .catch(() => [] as any[]);

      const progSpecific = student.courseId
        ? rows.filter((r) => r.programmeId === student.courseId)
        : [];
      configuredReqs = progSpecific.length > 0 ? progSpecific : rows;
    }

    const reqList = configuredReqs.length > 0 ? configuredReqs : DEFAULT_REQUIREMENTS;
    const isPersistedDbReqs = configuredReqs.length > 0;

    const evaluatedRequirements: EvaluatedRequirement[] = reqList.map((req) => {
      const type = String(req.requirementType || 'ATTENDANCE_PCT').toUpperCase();
      const minVal = Number(req.minimumValue ?? 80);
      let currentVal: number | null = null;
      let pct = 0;
      let status: EvaluatedRequirement['status'] = 'IN_PROGRESS';
      let currentLabel = 'Not Available';
      let requiredLabel = `${minVal} ${req.unitLabel || ''}`.trim();

      if (type === 'ATTENDANCE_PCT') {
        currentVal = attendancePct;
        requiredLabel = `${minVal}%+`;
        if (currentVal !== null) {
          currentLabel = `${currentVal}%`;
          pct = Math.min(100, Math.round((currentVal / Math.max(1, minVal)) * 100));
          status = currentVal >= minVal ? 'MET' : 'IN_PROGRESS';
        } else {
          status = 'UNAVAILABLE';
        }
      } else if (type === 'SESSION_COMPLETION_PCT') {
        const reqSessions = Math.round((minVal / 100) * totalSessions);
        currentVal = sessionCompletionPct;
        currentLabel = `${completedSessions} / ${totalSessions} sessions`;
        requiredLabel = `${reqSessions} sessions`;
        pct = totalSessions > 0 ? Math.min(100, Math.round((completedSessions / Math.max(1, reqSessions)) * 100)) : 0;
        status = sessionCompletionPct >= minVal ? 'MET' : 'IN_PROGRESS';
      } else if (type === 'TRAILHEAD_BADGES') {
        currentVal = trailheadBadges;
        requiredLabel = `${minVal} badges`;
        if (!sfConnection.verified) {
          status = 'PENDING_VERIFICATION';
          currentLabel = 'Verify Salesforce Sandbox first';
        } else if (currentVal !== null) {
          currentLabel = `${currentVal} badges`;
          pct = Math.min(100, Math.round((currentVal / Math.max(1, minVal)) * 100));
          status = currentVal >= minVal ? 'MET' : 'IN_PROGRESS';
        } else {
          status = 'IN_PROGRESS';
          currentLabel = 'Not synced yet';
        }
      } else if (type === 'TRAILHEAD_POINTS') {
        currentVal = trailheadPoints;
        requiredLabel = `${minVal.toLocaleString()} pts`;
        if (!sfConnection.verified) {
          status = 'PENDING_VERIFICATION';
          currentLabel = 'Verify Salesforce Sandbox first';
        } else if (currentVal !== null) {
          currentLabel = `${currentVal.toLocaleString()} pts`;
          pct = Math.min(100, Math.round((currentVal / Math.max(1, minVal)) * 100));
          status = currentVal >= minVal ? 'MET' : 'IN_PROGRESS';
        } else {
          status = 'IN_PROGRESS';
          currentLabel = 'Not synced yet';
        }
      } else if (type === 'SALESFORCE_RECORDS') {
        currentVal = sfRecordCount;
        requiredLabel = `${minVal}+ ${req.unitLabel || 'records'}`;
        if (!sfConnection.verified) {
          status = 'PENDING_VERIFICATION';
          currentLabel = 'Verify Salesforce Sandbox first';
        } else if (currentVal !== null) {
          currentLabel = `${currentVal} synced`;
          pct = Math.min(100, Math.round((currentVal / Math.max(1, minVal)) * 100));
          status = currentVal >= minVal ? 'MET' : 'IN_PROGRESS';
        } else {
          status = 'IN_PROGRESS';
          currentLabel = 'Pending Sandbox sync';
        }
      } else if (type === 'ASSESSMENT_PASS') {
        currentVal = assessmentStats.avgScorePct;
        requiredLabel = `${minVal}% pass`;
        if (currentVal !== null) {
          currentLabel = `${currentVal}% (${assessmentStats.completed}/${assessmentStats.total})`;
          pct = Math.min(100, Math.round((currentVal / Math.max(1, minVal)) * 100));
          status = currentVal >= minVal && assessmentStats.passed ? 'MET' : 'FAILED';
        } else {
          status = 'UNAVAILABLE';
        }
      } else {
        status = 'PENDING_VERIFICATION';
        currentLabel = 'Pending trainer/admin approval';
      }

      return {
        requirementId: req.id,
        requirementName: req.requirementName,
        requirementType: type,
        description: req.description || '',
        isMandatory: Boolean(req.isMandatory),
        displayOrder: Number(req.displayOrder || 1),
        currentValue: currentVal,
        requiredValue: minVal,
        unitLabel: req.unitLabel || '',
        currentLabel,
        requiredLabel,
        completionPercentage: pct,
        status,
      };
    });

    // Persist StudentCertificateRequirement evaluations when backed by persisted CertificateRequirement rows
    if (isPersistedDbReqs && this.prisma.studentCertificateRequirement?.upsert) {
      await Promise.all(
        evaluatedRequirements.map((ev) =>
          this.prisma.studentCertificateRequirement
            .upsert({
              where: {
                studentId_requirementId: { studentId: student.id, requirementId: ev.requirementId },
              },
              create: {
                studentId: student.id,
                requirementId: ev.requirementId,
                currentValue: ev.currentValue,
                requiredValue: ev.requiredValue,
                completionPercentage: ev.completionPercentage,
                requirementStatus: ev.status,
                verifiedAt: ev.status === 'MET' ? new Date() : null,
              },
              update: {
                currentValue: ev.currentValue,
                requiredValue: ev.requiredValue,
                completionPercentage: ev.completionPercentage,
                requirementStatus: ev.status,
                verifiedAt: ev.status === 'MET' ? new Date() : null,
              },
            })
            .catch(() => null),
        ),
      );
    }

    const mandatoryReqs = evaluatedRequirements.filter((r) => r.isMandatory);
    const activePool = mandatoryReqs.length > 0 ? mandatoryReqs : evaluatedRequirements;
    const metCount = evaluatedRequirements.filter((r) => r.status === 'MET').length;
    const totalCount = evaluatedRequirements.length;
    const allMandatoryMet =
      sfConnection.verified && activePool.length > 0 && activePool.every((r) => r.status === 'MET');

    const trailheadProgressPct =
      trailheadData?.rankProgress?.progressPct ??
      (trailheadBadges !== null ? Math.min(100, Math.round((trailheadBadges / 15) * 100)) : null);

    return {
      student: {
        id: student.id,
        studentCode: student.studentId,
        fullName: student.fullName,
        email: student.email,
        collegeId: student.college?.id || null,
        collegeName: student.college?.name || 'Partner Campus',
        batchId: student.batch?.id || null,
        batchCode: student.batch?.code || 'SRM-CHN-B1',
        batchName: student.batch?.name || 'Cohort',
        programmeId: student.course?.id || null,
        programmeName: student.course?.name || 'Salesforce Industry Elective Training Programme',
        trainerName: student.trainer?.fullName || student.batch?.trainer?.fullName || 'Karthik Raman',
      },
      attendance: {
        totalSessions,
        sessionsAttended: sessionData?.stats?.attendedCount ?? null,
        missedSessions: sessionData?.stats?.missedCount ?? null,
        attendancePct,
        requiredPct:
          evaluatedRequirements.find((r) => r.requirementType === 'ATTENDANCE_PCT')?.requiredValue ??
          80,
        met: attendancePct !== null && attendancePct >= 80,
      },
      training: {
        totalSessions,
        completedSessions,
        remainingSessions: Math.max(0, totalSessions - completedSessions),
        completionPercentage: sessionCompletionPct,
      },
      salesforceConnection: sfConnection,
      trailhead: {
        connected: Boolean(sfConnection.verified && trailheadData?.connected),
        locked: !sfConnection.verified,
        username: sfConnection.verified
          ? trailheadData?.profile?.trailblazerUsername || student.user?.trailblazerUsername || null
          : null,
        points: trailheadPoints,
        badgesCount: trailheadBadges,
        trailsCompleted: trailheadTrails,
        currentRank: trailheadRank,
        progressPct: sfConnection.verified ? trailheadProgressPct : null,
        eligible:
          sfConnection.verified &&
          evaluatedRequirements
            .filter((r) => r.requirementType.startsWith('TRAILHEAD'))
            .every((r) => r.status === 'MET'),
      },
      assessment: assessmentStats,
      eligibility: {
        status: allMandatoryMet ? 'ELIGIBLE' : 'IN_PROGRESS',
        allMandatoryMet,
        metCount,
        totalCount,
        remainingCount: Math.max(0, totalCount - metCount),
        requirements: evaluatedRequirements,
      },
    };
  }
}
