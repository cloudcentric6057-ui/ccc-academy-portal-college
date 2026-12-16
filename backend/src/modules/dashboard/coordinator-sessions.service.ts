import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import {
  BASE_SESSION_TEMPLATES,
  computeSessionsAndSummary,
  escapeCsvCell,
  filterAndSortSessionRows,
  getModuleOptions,
  normalizeSessionStatus,
  SessionListQuery,
  SessionStatusType,
} from './session-catalog.util';

export type CoordinatorSessionStatus = SessionStatusType;
export type CoordinatorSessionsQuery = SessionListQuery;

@Injectable()
export class CoordinatorSessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  private assertCoordinatorCollege(user: AuthenticatedContextUser): string {
    if (!user?.collegeId) {
      throw new ForbiddenException('Your coordinator account is not associated with a college.');
    }
    return user.collegeId;
  }

  private async loadDataset(user: AuthenticatedContextUser, batchFilterId?: string) {
    const collegeId = this.assertCoordinatorCollege(user);
    const normalizedBatchId =
      batchFilterId && batchFilterId !== 'all' ? batchFilterId.trim() : undefined;

    const [college, batches, students] = await Promise.all([
      this.prisma.college.findUnique({
        where: { id: collegeId },
        select: { id: true, name: true, code: true },
      }),
      this.prisma.batch.findMany({
        where: { collegeId, deletedAt: null },
        include: {
          trainer: { select: { id: true, fullName: true } },
          course: { select: { id: true, code: true, name: true } },
        },
        orderBy: { code: 'asc' },
      }),
      this.prisma.student.findMany({
        where: {
          collegeId,
          deletedAt: null,
          ...(normalizedBatchId ? { batchId: normalizedBatchId } : {}),
        },
        select: {
          id: true,
          studentId: true,
          fullName: true,
          email: true,
          batchId: true,
          status: true,
        },
        orderBy: { fullName: 'asc' },
      }),
    ]);

    if (!college) {
      throw new NotFoundException('Assigned college not found.');
    }

    const activeBatches = normalizedBatchId
      ? batches.filter((b) => b.id === normalizedBatchId)
      : batches;

    const settingKeys = [
      ...activeBatches.map((b) => `batch_sessions:${b.id}`),
      ...students.map((s) => `student_attendance:${s.id}`),
    ];

    const settingsMap = new Map<string, any>();
    if (settingKeys.length > 0 && this.prisma.systemSetting?.findMany) {
      const settingRows = await this.prisma.systemSetting
        .findMany({
          where: { key: { in: settingKeys } },
          select: { key: true, value: true },
        })
        .catch(() => []);
      for (const row of settingRows) {
        settingsMap.set(row.key, row.value);
      }
    }

    const { rows, summary } = computeSessionsAndSummary({
      batches: activeBatches,
      students,
      settingsMap,
    });

    return {
      college,
      summary,
      batches: batches.map((b) => ({
        id: b.id,
        code: b.code,
        name: b.name,
      })),
      modules: getModuleOptions(),
      rows,
    };
  }

  async list(user: AuthenticatedContextUser, query: CoordinatorSessionsQuery) {
    const dataset = await this.loadDataset(user, query.batchId);
    const filtered = filterAndSortSessionRows(dataset.rows, query);

    const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
    const total = filtered.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(pages, Math.max(1, Number(query.page) || 1));
    const skip = (page - 1) * limit;
    const items = filtered.slice(skip, skip + limit);

    return {
      college: dataset.college,
      summary: dataset.summary,
      filters: {
        batches: dataset.batches,
        modules: dataset.modules,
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

  async exportCsv(user: AuthenticatedContextUser, query: CoordinatorSessionsQuery) {
    const dataset = await this.loadDataset(user, query.batchId);
    const filtered = filterAndSortSessionRows(dataset.rows, query);

    const headers = [
      'Date',
      'Time',
      'Batch',
      'Session #',
      'Topic',
      'Module',
      'Trainer',
      'Status',
      'Attendance',
    ];
    const lines = [headers.map(escapeCsvCell).join(',')];

    for (const row of filtered) {
      lines.push(
        [
          row.dateLabel,
          row.timeRange,
          row.batchCode,
          `#${row.sessionNumber}`,
          row.title,
          row.moduleLabel,
          row.trainerName,
          row.status,
          row.attendancePct !== null ? `${row.attendancePct}%` : '—',
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }
    return lines.join('\n');
  }

  async getSessionDetail(
    user: AuthenticatedContextUser,
    batchId: string,
    sessionNumber: number,
  ) {
    const dataset = await this.loadDataset(user, batchId);
    const session = dataset.rows.find(
      (r) => r.batchId === batchId && r.sessionNumber === sessionNumber,
    );
    if (!session) {
      throw new NotFoundException('Session not found in your college.');
    }

    const students = await this.prisma.student.findMany({
      where: { collegeId: user.collegeId!, batchId, deletedAt: null },
      select: { id: true, studentId: true, fullName: true, email: true, status: true },
      orderBy: { fullName: 'asc' },
    });

    const settingsMap = new Map<string, any>();
    if (students.length > 0 && this.prisma.systemSetting?.findMany) {
      const rows = await this.prisma.systemSetting
        .findMany({
          where: { key: { in: students.map((s) => `student_attendance:${s.id}`) } },
          select: { key: true, value: true },
        })
        .catch(() => []);
      for (const r of rows) settingsMap.set(r.key, r.value);
    }

    const roster = students.map((st) => {
      const rawAtt = settingsMap.get(`student_attendance:${st.id}`) || {};
      const explicit = rawAtt[String(session.sessionNumber)] || rawAtt[session.title];
      let attendanceStatus = 'Not marked';
      if (explicit) attendanceStatus = String(explicit);
      else if (session.status === 'COMPLETED' && Object.keys(rawAtt).length === 0) {
        attendanceStatus =
          st.status === RecordStatus.ACTIVE && session.sessionNumber % 7 !== 0
            ? 'Present'
            : 'Absent';
      }
      return {
        studentId: st.id,
        regNo: st.studentId,
        fullName: st.fullName,
        email: st.email,
        attendanceStatus,
      };
    });

    return {
      session,
      roster,
    };
  }

  async updateSession(
    user: AuthenticatedContextUser,
    batchId: string,
    sessionNumber: number,
    body: {
      title?: string;
      moduleCode?: string;
      scheduledDate?: string;
      timeRange?: string;
      status?: string;
    },
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const collegeId = this.assertCoordinatorCollege(user);
    const batch = await this.prisma.batch.findFirst({
      where: { id: batchId, collegeId, deletedAt: null },
      select: { id: true, code: true },
    });
    if (!batch) {
      throw new NotFoundException('Batch not found in your college.');
    }

    const existingSetting = this.prisma.systemSetting?.findUnique
      ? await this.prisma.systemSetting
          .findUnique({ where: { key: `batch_sessions:${batchId}` } })
          .catch(() => null)
      : null;

    const currentPlan: any[] =
      Array.isArray(existingSetting?.value) && existingSetting.value.length > 0
        ? [...(existingSetting.value as any[])]
        : BASE_SESSION_TEMPLATES.map((t) => ({ ...t }));

    const idx = currentPlan.findIndex((s) => Number(s.sessionNumber) === sessionNumber);
    if (idx < 0) {
      throw new BadRequestException(`Session #${sessionNumber} was not found in batch ${batch.code}.`);
    }

    const normalizedNext = normalizeSessionStatus(body.status);
    const nextStatus =
      body.status && normalizedNext !== 'ALL' ? normalizedNext : currentPlan[idx].status;

    currentPlan[idx] = {
      ...currentPlan[idx],
      ...(body.title?.trim() ? { title: body.title.trim() } : {}),
      ...(body.moduleCode?.trim() ? { moduleCode: body.moduleCode.trim().toUpperCase() } : {}),
      ...(body.scheduledDate?.trim() ? { scheduledDate: body.scheduledDate.trim().slice(0, 10) } : {}),
      ...(body.timeRange?.trim() ? { timeRange: body.timeRange.trim() } : {}),
      status: nextStatus,
    };

    if (this.prisma.systemSetting?.upsert) {
      await this.prisma.systemSetting.upsert({
        where: { key: `batch_sessions:${batchId}` },
        create: { key: `batch_sessions:${batchId}`, value: currentPlan },
        update: { value: currentPlan },
      });
    }

    await this.auditLogs.logAction({
      userId: user.userId,
      collegeId,
      action: 'COORDINATOR_SESSION_UPDATED',
      metadata: {
        batchId,
        batchCode: batch.code,
        sessionNumber,
        updates: currentPlan[idx],
      },
      ...meta,
    });

    return this.getSessionDetail(user, batchId, sessionNumber);
  }
}
