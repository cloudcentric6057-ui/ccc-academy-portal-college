import { Injectable } from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';

function toCsv(rows: Array<Array<unknown>>) {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\ufeff' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
}

@Injectable()
export class ReportsService {
  constructor(private readonly prisma: PrismaService) {}

  async batchSummary(user: AuthenticatedContextUser, collegeId?: string) {
    const scopedCollege =
      user.roleCode === RoleCode.COLLEGE_COORDINATOR ? user.collegeId || undefined : collegeId;
    const scopedTrainer = user.roleCode === RoleCode.TRAINER ? user.trainerId || undefined : undefined;

    const batches = await this.prisma.batch.findMany({
      where: {
        deletedAt: null,
        ...(scopedCollege ? { collegeId: scopedCollege } : {}),
        ...(scopedTrainer ? { trainerId: scopedTrainer } : {}),
      },
      include: {
        college: { select: { name: true, code: true } },
        trainer: { select: { fullName: true } },
        sandboxOrg: { select: { name: true, orgId: true } },
        students: {
          where: { deletedAt: null },
          select: { id: true, status: true, verificationStatus: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return batches.map((b) => ({
      id: b.id,
      code: b.code,
      name: b.name,
      collegeCode: b.college.code,
      collegeName: b.college.name,
      trainerName: b.trainer?.fullName || 'Unassigned',
      sandboxName: b.sandboxOrg?.name || 'Unassigned',
      totalStudents: b.students.length,
      activeStudents: b.students.filter((s) => s.status === 'ACTIVE').length,
      verifiedStudents: b.students.filter((s) => s.verificationStatus === 'VERIFIED').length,
      startDate: b.startDate,
      status: b.status,
    }));
  }

  async exportReportCsv(
    type: 'students' | 'batches' | 'assignments' | 'logins',
    user: AuthenticatedContextUser,
    filters: { collegeId?: string; batchId?: string },
  ) {
    const scopedCollege =
      user.roleCode === RoleCode.COLLEGE_COORDINATOR ? user.collegeId || undefined : filters.collegeId;
    const scopedTrainer = user.roleCode === RoleCode.TRAINER ? user.trainerId || undefined : undefined;

    if (type === 'batches') {
      const rows = await this.batchSummary(user, scopedCollege);
      return toCsv([
        ['Batch Code', 'Batch Name', 'College', 'Trainer', 'Default Sandbox', 'Total Students', 'Active', 'Verified', 'Status'],
        ...rows.map((r) => [
          r.code,
          r.name,
          r.collegeCode,
          r.trainerName,
          r.sandboxName,
          r.totalStudents,
          r.activeStudents,
          r.verifiedStudents,
          r.status,
        ]),
      ]);
    }

    if (type === 'assignments') {
      const items = await this.prisma.studentSandboxAssignment.findMany({
        where: {
          ...(scopedCollege ? { collegeId: scopedCollege } : {}),
          ...(filters.batchId ? { batchId: filters.batchId } : {}),
          ...(scopedTrainer
            ? {
                OR: [
                  { batch: { trainerId: scopedTrainer } },
                  { student: { trainerId: scopedTrainer } },
                ],
              }
            : {}),
        },
        include: {
          student: { select: { studentId: true, fullName: true, email: true } },
          college: { select: { code: true } },
          batch: { select: { code: true } },
          salesforceOrg: { select: { name: true, orgId: true, instanceUrl: true } },
        },
        orderBy: { assignedAt: 'desc' },
      });
      return toCsv([
        ['Student ID', 'Name', 'Email', 'College', 'Batch', 'Sandbox Name', 'Org ID', 'Instance URL', 'Active', 'Assigned At', 'Revoked At'],
        ...items.map((a) => [
          a.student.studentId,
          a.student.fullName,
          a.student.email,
          a.college.code,
          a.batch?.code || '',
          a.salesforceOrg.name,
          a.salesforceOrg.orgId,
          a.salesforceOrg.instanceUrl,
          a.isActive ? 'Yes' : 'No',
          a.assignedAt.toISOString(),
          a.revokedAt ? a.revokedAt.toISOString() : '',
        ]),
      ]);
    }

    if (type === 'logins') {
      const logs = await this.prisma.loginHistory.findMany({
        where: {
          ...(scopedCollege ? { collegeId: scopedCollege } : {}),
          ...(scopedTrainer
            ? {
                student: {
                  OR: [{ trainerId: scopedTrainer }, { batch: { trainerId: scopedTrainer } }],
                },
              }
            : {}),
        },
        include: {
          student: { select: { studentId: true, fullName: true } },
          college: { select: { code: true } },
          salesforceOrg: { select: { name: true, orgId: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 1000,
      });
      return toCsv([
        ['Timestamp', 'Identifier', 'Student', 'College', 'Salesforce Org', 'Flow', 'Status', 'Failure Reason', 'IP Address'],
        ...logs.map((l) => [
          l.createdAt.toISOString(),
          l.identifier,
          l.student?.fullName || '',
          l.college?.code || '',
          l.salesforceOrg?.name || '',
          l.authFlow,
          l.status,
          l.failureReason || '',
          l.ipAddress || '',
        ]),
      ]);
    }

    const students = await this.prisma.student.findMany({
      where: {
        deletedAt: null,
        ...(scopedCollege ? { collegeId: scopedCollege } : {}),
        ...(filters.batchId ? { batchId: filters.batchId } : {}),
        ...(scopedTrainer ? { trainerId: scopedTrainer } : {}),
      },
      include: {
        college: { select: { code: true } },
        batch: { select: { code: true } },
        trainer: { select: { fullName: true } },
        assignedSandbox: { select: { name: true, orgId: true } },
      },
      orderBy: { fullName: 'asc' },
    });

    return toCsv([
      ['Student ID', 'Full Name', 'Email', 'College', 'Batch', 'Trainer', 'SF Username', 'Sandbox', 'Org ID', 'Verification', 'Status'],
      ...students.map((s) => [
        s.studentId,
        s.fullName,
        s.email,
        s.college.code,
        s.batch.code,
        s.trainer?.fullName || '',
        s.salesforceUsername,
        s.assignedSandbox?.name || '',
        s.assignedSandbox?.orgId || '',
        s.verificationStatus,
        s.status,
      ]),
    ]);
  }
}
