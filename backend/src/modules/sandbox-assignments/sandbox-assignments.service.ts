import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { OrgKind, RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { NotificationsService } from '../notifications/notifications.service';
import { throwFieldError } from '../../common/validation/field-validators';

@Injectable()
export class SandboxAssignmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly notifications: NotificationsService,
  ) {}

  list(query: { studentId?: string; salesforceOrgId?: string; collegeId?: string; batchId?: string; activeOnly?: boolean }) {
    return this.prisma.studentSandboxAssignment.findMany({
      where: {
        ...(query.studentId ? { studentId: query.studentId } : {}),
        ...(query.salesforceOrgId ? { salesforceOrgId: query.salesforceOrgId } : {}),
        ...(query.collegeId ? { collegeId: query.collegeId } : {}),
        ...(query.batchId ? { batchId: query.batchId } : {}),
        ...(query.activeOnly ? { isActive: true } : {}),
      },
      include: {
        student: { select: { id: true, studentId: true, fullName: true, email: true, status: true } },
        salesforceOrg: { select: { id: true, name: true, orgId: true, instanceUrl: true, status: true } },
        college: { select: { id: true, name: true, code: true } },
        batch: { select: { id: true, name: true, code: true } },
        assignedBy: { select: { id: true, fullName: true, email: true } },
      },
      orderBy: { assignedAt: 'desc' },
      take: 200,
    });
  }

  async assignStudent(
    studentId: string,
    salesforceOrgId: string,
    actorUserId: string,
    reason?: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const [student, sandbox] = await Promise.all([
      this.prisma.student.findFirst({
        where: { id: studentId, deletedAt: null },
        include: { college: true, batch: true },
      }),
      this.prisma.salesforceOrg.findFirst({
        where: { id: salesforceOrgId, deletedAt: null, orgKind: OrgKind.SANDBOX },
        include: { _count: { select: { assignments: { where: { isActive: true } } } } },
      }),
    ]);

    if (!student) throwFieldError('studentId', 'Selected student does not exist or has been deleted.');
    if (!sandbox) throwFieldError('salesforceOrgId', 'Selected Salesforce Sandbox does not exist or has been deleted.');
    if (sandbox.status !== RecordStatus.ACTIVE) throwFieldError('salesforceOrgId', 'Selected Salesforce Sandbox is inactive.');
    if (student.status !== RecordStatus.ACTIVE) throwFieldError('studentId', 'Selected student is inactive.');
    if (student.college.status !== RecordStatus.ACTIVE) throwFieldError('studentId', 'Student college is inactive.');
    if (student.batch.collegeId !== student.collegeId) {
      throwFieldError('studentId', 'Student batch does not belong to student college.');
    }

    const crossPolicy = await this.prisma.systemSetting.findUnique({
      where: { key: 'cross_college_assignment_policy' },
    });
    const allowCross = Boolean((crossPolicy?.value as any)?.allowCrossCollegeSandboxAssignment);
    if (!allowCross && sandbox.collegeId && sandbox.collegeId !== student.collegeId) {
      throwFieldError('salesforceOrgId', 'Cross-college Sandbox assignment is disabled by policy.');
    }

    if (sandbox.capacity && student.assignedSandboxId !== sandbox.id && sandbox._count.assignments >= sandbox.capacity) {
      throwFieldError('salesforceOrgId', `Sandbox "${sandbox.name}" has reached capacity (${sandbox.capacity}).`);
    }

    const isReassignment = Boolean(student.assignedSandboxId && student.assignedSandboxId !== salesforceOrgId);

    const assignment = await this.prisma.$transaction(async (tx) => {
      // Deactivate previous active assignments for this student
      await tx.studentSandboxAssignment.updateMany({
        where: { studentId: student.id, isActive: true },
        data: {
          isActive: false,
          revokedAt: new Date(),
          revokeReason: reason || (isReassignment ? 'Reassigned to another Sandbox' : 'Replaced assignment'),
        },
      });

      const created = await tx.studentSandboxAssignment.create({
        data: {
          studentId: student.id,
          salesforceOrgId: sandbox.id,
          collegeId: student.collegeId,
          batchId: student.batchId,
          assignedById: actorUserId,
          isActive: true,
        },
      });

      await tx.student.update({
        where: { id: student.id },
        data: { assignedSandboxId: sandbox.id },
      });

      // Security rule: revoke existing sessions & OAuth connections when Sandbox assignment changes
      if (isReassignment) {
        await tx.studentSession.updateMany({
          where: { studentId: student.id, revokedAt: null },
          data: { revokedAt: new Date(), revokeReason: 'Sandbox assignment changed; reauthentication required' },
        });
        await tx.salesforceOAuthConnection.updateMany({
          where: { userId: student.userId, isRevoked: false },
          data: { isRevoked: true },
        });
      }

      return created;
    });

    await this.notifications.create({
      userId: student.userId,
      title: isReassignment ? 'Salesforce Sandbox Reassigned' : 'Salesforce Sandbox Assigned',
      message: `You have been assigned to Sandbox "${sandbox.name}" (${sandbox.orgId}). Please sign in with your Sandbox credentials.`,
      type: 'SANDBOX_ASSIGNMENT',
      metadata: { sandboxId: sandbox.id, orgId: sandbox.orgId },
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: isReassignment ? 'SANDBOX_REASSIGNED' : 'SANDBOX_ASSIGNED',
      collegeId: student.collegeId,
      studentId: student.id,
      sandboxOrgId: sandbox.id,
      metadata: { previousSandboxId: student.assignedSandboxId, newSandboxId: sandbox.id },
      ...meta,
    });

    return assignment;
  }

  async assignBatch(
    batchId: string,
    salesforceOrgId: string,
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const batch = await this.prisma.batch.findFirst({
      where: { id: batchId, deletedAt: null },
      include: { students: { where: { deletedAt: null, status: RecordStatus.ACTIVE } } },
    });
    if (!batch) throw new NotFoundException('Batch not found.');

    await this.prisma.batch.update({ where: { id: batchId }, data: { sandboxOrgId: salesforceOrgId } });

    let assignedCount = 0;
    const errors: Array<{ studentId: string; reason: string }> = [];
    for (const s of batch.students) {
      try {
        await this.assignStudent(s.id, salesforceOrgId, actorUserId, 'Batch Sandbox assignment', meta);
        assignedCount++;
      } catch (e: any) {
        errors.push({ studentId: s.studentId, reason: e.message });
      }
    }

    return { batchId, salesforceOrgId, assignedCount, errors };
  }

  async revokeAssignment(assignmentId: string, actorUserId: string, reason?: string) {
    const existing = await this.prisma.studentSandboxAssignment.findUnique({
      where: { id: assignmentId },
      include: { student: true },
    });
    if (!existing) throw new NotFoundException('Assignment not found.');

    await this.prisma.$transaction([
      this.prisma.studentSandboxAssignment.update({
        where: { id: assignmentId },
        data: { isActive: false, revokedAt: new Date(), revokeReason: reason || 'Revoked by administrator' },
      }),
      this.prisma.student.update({
        where: { id: existing.studentId },
        data: { assignedSandboxId: null },
      }),
      this.prisma.studentSession.updateMany({
        where: { studentId: existing.studentId, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'Sandbox assignment deactivated' },
      }),
    ]);

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'SESSION_REVOKED',
      collegeId: existing.collegeId,
      studentId: existing.studentId,
      sandboxOrgId: existing.salesforceOrgId,
      metadata: { reason: reason || 'Assignment deactivated' },
    });

    return { ok: true };
  }
}
