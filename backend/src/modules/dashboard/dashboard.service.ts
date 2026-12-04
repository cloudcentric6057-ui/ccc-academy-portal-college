import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { LoginStatus, OrgKind, RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { SalesforceApiService } from '../salesforce-api/salesforce-api.service';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly sfApi: SalesforceApiService,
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

    return {
      student,
      salesforceSummary,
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
          batch: { select: { id: true, name: true, code: true } },
          trainer: { select: { id: true, fullName: true } },
          assignedSandbox: { select: { id: true, name: true, orgId: true } },
          loginHistory: { orderBy: { createdAt: 'desc' }, take: 1 },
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
