import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RecordStatus, RoleCode } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import {
  BASE_SESSION_TEMPLATES,
  buildTimeRange,
  computeSessionsAndSummary,
  escapeCsvCell,
  filterAndSortSessionRows,
  getModuleOptions,
  normalizeSessionStatus,
  SESSION_MODULE_INFO,
  SessionListQuery,
} from './session-catalog.util';

export interface CreateAdminSessionInput {
  collegeId: string;
  batchId: string;
  title: string;
  moduleCode: string;
  scheduledDate: string;
  startTime: string;
  endTime: string;
  trainerId?: string;
  trainerName?: string;
  materials?: string;
  description?: string;
  status?: string;
}

export interface UpdateAdminSessionInput {
  title?: string;
  moduleCode?: string;
  scheduledDate?: string;
  startTime?: string;
  endTime?: string;
  timeRange?: string;
  trainerId?: string;
  trainerName?: string;
  materials?: string;
  description?: string;
  status?: string;
}

@Injectable()
export class AdminSessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  private async resolveScope(user: AuthenticatedContextUser) {
    if (user?.roleCode === RoleCode.COLLEGE_COORDINATOR) {
      if (!user.collegeId) {
        throw new ForbiddenException('Your coordinator account is not associated with a college.');
      }
      return { forcedCollegeId: user.collegeId, forcedTrainerId: undefined };
    }
    if (user?.roleCode === RoleCode.TRAINER) {
      const trainer = this.prisma.trainer?.findFirst
        ? await this.prisma.trainer
            .findFirst({
              where: { userId: user.userId, deletedAt: null },
              select: { id: true, collegeId: true },
            })
            .catch(() => null)
        : null;
      return {
        forcedCollegeId: trainer?.collegeId || user.collegeId || undefined,
        forcedTrainerId: trainer?.id || undefined,
      };
    }
    return { forcedCollegeId: undefined, forcedTrainerId: undefined };
  }

  private normalizeIdFilter(val?: string): string | undefined {
    const clean = String(val || '').trim();
    if (!clean || clean === 'all') return undefined;
    return clean;
  }

  private async loadDataset(
    user: AuthenticatedContextUser,
    filters: { collegeId?: string; batchId?: string },
  ) {
    const scope = await this.resolveScope(user);
    const collegeFilterId = scope.forcedCollegeId || this.normalizeIdFilter(filters.collegeId);
    const batchFilterId = this.normalizeIdFilter(filters.batchId);

    const [colleges, allBatches, trainers] = await Promise.all([
      this.prisma.college?.findMany
        ? this.prisma.college
            .findMany({
              where: {
                deletedAt: null,
                ...(scope.forcedCollegeId ? { id: scope.forcedCollegeId } : {}),
              },
              select: { id: true, code: true, name: true, status: true },
              orderBy: { name: 'asc' },
            })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.batch?.findMany
        ? this.prisma.batch
            .findMany({
              where: {
                deletedAt: null,
                ...(scope.forcedCollegeId ? { collegeId: scope.forcedCollegeId } : {}),
                ...(scope.forcedTrainerId ? { trainerId: scope.forcedTrainerId } : {}),
              },
              include: {
                college: { select: { id: true, code: true, name: true } },
                trainer: { select: { id: true, fullName: true } },
                course: { select: { id: true, code: true, name: true } },
              },
              orderBy: { code: 'asc' },
            })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.trainer?.findMany
        ? this.prisma.trainer
            .findMany({
              where: {
                deletedAt: null,
                status: RecordStatus.ACTIVE,
                ...(scope.forcedCollegeId ? { collegeId: scope.forcedCollegeId } : {}),
              },
              select: { id: true, trainerId: true, fullName: true, collegeId: true },
              orderBy: { fullName: 'asc' },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const batchesForCollege = collegeFilterId
      ? allBatches.filter((b: any) => b.collegeId === collegeFilterId)
      : allBatches;

    const activeBatches = batchFilterId
      ? batchesForCollege.filter((b: any) => b.id === batchFilterId)
      : batchesForCollege;

    const activeBatchIds = activeBatches.map((b: any) => b.id);
    const students =
      activeBatchIds.length > 0 && this.prisma.student?.findMany
        ? await this.prisma.student
            .findMany({
              where: {
                deletedAt: null,
                batchId: { in: activeBatchIds },
              },
              select: {
                id: true,
                studentId: true,
                fullName: true,
                email: true,
                batchId: true,
                collegeId: true,
                status: true,
              },
              orderBy: { fullName: 'asc' },
            })
            .catch(() => [])
        : [];

    const settingKeys = [
      ...activeBatches.map((b: any) => `batch_sessions:${b.id}`),
      ...students.map((s: any) => `student_attendance:${s.id}`),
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
      summary,
      colleges: colleges.map((c: any) => ({ id: c.id, code: c.code, name: c.name })),
      batches: batchesForCollege.map((b: any) => ({
        id: b.id,
        code: b.code,
        name: b.name,
        collegeId: b.collegeId,
        trainerId: b.trainerId || b.trainer?.id || null,
        trainerName: b.trainer?.fullName || null,
      })),
      allBatches: allBatches.map((b: any) => ({
        id: b.id,
        code: b.code,
        name: b.name,
        collegeId: b.collegeId,
        trainerId: b.trainerId || b.trainer?.id || null,
        trainerName: b.trainer?.fullName || null,
      })),
      trainers,
      modules: getModuleOptions(),
      rows,
    };
  }

  async list(user: AuthenticatedContextUser, query: SessionListQuery) {
    const dataset = await this.loadDataset(user, {
      collegeId: query.collegeId,
      batchId: query.batchId,
    });
    const filtered = filterAndSortSessionRows(dataset.rows, query);

    const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
    const total = filtered.length;
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(pages, Math.max(1, Number(query.page) || 1));
    const skip = (page - 1) * limit;
    const items = filtered.slice(skip, skip + limit);

    return {
      summary: dataset.summary,
      filters: {
        colleges: dataset.colleges,
        batches: dataset.batches,
        allBatches: dataset.allBatches,
        trainers: dataset.trainers,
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

  async exportCsv(user: AuthenticatedContextUser, query: SessionListQuery) {
    const dataset = await this.loadDataset(user, {
      collegeId: query.collegeId,
      batchId: query.batchId,
    });
    const filtered = filterAndSortSessionRows(dataset.rows, query);

    const headers = [
      'Date',
      'Time',
      'College',
      'Batch',
      'Session #',
      'Topic',
      'Module',
      'Trainer',
      'Status',
      'Attendance',
      'Materials',
    ];
    const lines = [headers.map(escapeCsvCell).join(',')];

    for (const row of filtered) {
      lines.push(
        [
          row.dateLabel,
          row.timeRange,
          row.collegeCode || row.collegeName || '—',
          row.batchCode,
          `#${row.sessionNumber}`,
          row.title,
          row.moduleLabel,
          row.trainerName,
          row.status,
          row.attendancePct !== null ? `${row.attendancePct}%` : '—',
          row.materials || '—',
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
    const scope = await this.resolveScope(user);
    const dataset = await this.loadDataset(user, { batchId });
    const session = dataset.rows.find(
      (r) => r.batchId === batchId && r.sessionNumber === sessionNumber,
    );
    if (!session) {
      throw new NotFoundException('Session not found.');
    }

    const students = this.prisma.student?.findMany
      ? await this.prisma.student
          .findMany({
            where: {
              batchId,
              deletedAt: null,
              ...(scope.forcedCollegeId ? { collegeId: scope.forcedCollegeId } : {}),
            },
            select: { id: true, studentId: true, fullName: true, email: true, status: true },
            orderBy: { fullName: 'asc' },
          })
          .catch(() => [])
      : [];

    const settingsMap = new Map<string, any>();
    if (students.length > 0 && this.prisma.systemSetting?.findMany) {
      const rows = await this.prisma.systemSetting
        .findMany({
          where: { key: { in: students.map((s: any) => `student_attendance:${s.id}`) } },
          select: { key: true, value: true },
        })
        .catch(() => []);
      for (const r of rows) settingsMap.set(r.key, r.value);
    }

    const roster = students.map((st: any) => {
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

    return { session, roster };
  }

  async createSession(
    user: AuthenticatedContextUser,
    body: CreateAdminSessionInput,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const scope = await this.resolveScope(user);
    const collegeId = scope.forcedCollegeId || String(body.collegeId || '').trim();
    const batchId = String(body.batchId || '').trim();
    const title = String(body.title || '').trim();
    const moduleCode = String(body.moduleCode || '').trim().toUpperCase();
    const scheduledDate = String(body.scheduledDate || '').trim().slice(0, 10);
    const startTime = String(body.startTime || '').trim();
    const endTime = String(body.endTime || '').trim();

    if (!collegeId) throw new BadRequestException('Please select a College.');
    if (!batchId) throw new BadRequestException('Please select a Batch.');
    if (title.length < 2) throw new BadRequestException('Session Topic is required (min 2 characters).');
    if (!moduleCode || !SESSION_MODULE_INFO[moduleCode]) {
      throw new BadRequestException('Please select a valid Module.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
      throw new BadRequestException('Please enter a valid Session Date.');
    }
    if (!startTime || !endTime) {
      throw new BadRequestException('Start Time and End Time are required.');
    }
    if (endTime <= startTime) {
      throw new BadRequestException('End Time must be after Start Time.');
    }

    const batch = await this.prisma.batch.findFirst({
      where: {
        id: batchId,
        collegeId,
        deletedAt: null,
        ...(scope.forcedTrainerId ? { trainerId: scope.forcedTrainerId } : {}),
      },
      include: { trainer: { select: { id: true, fullName: true } } },
    });
    if (!batch) {
      throw new NotFoundException('Selected batch does not belong to the selected college.');
    }

    let resolvedTrainerId = body.trainerId ? String(body.trainerId).trim() : '';
    let resolvedTrainerName = body.trainerName ? String(body.trainerName).trim() : '';

    if (resolvedTrainerId && this.prisma.trainer?.findFirst) {
      const tr = await this.prisma.trainer
        .findFirst({
          where: { id: resolvedTrainerId, deletedAt: null },
          select: { id: true, fullName: true },
        })
        .catch(() => null);
      if (tr) {
        resolvedTrainerId = tr.id;
        resolvedTrainerName = tr.fullName;
      }
    }

    if (!resolvedTrainerName) {
      resolvedTrainerName = batch.trainer?.fullName || '';
      resolvedTrainerId = resolvedTrainerId || batch.trainer?.id || '';
    }
    if (!resolvedTrainerName) {
      throw new BadRequestException('Please select a Trainer.');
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

    const nextNumber =
      currentPlan.reduce((max, s) => Math.max(max, Number(s.sessionNumber || 0)), 0) + 1;

    const requestedStatus = normalizeSessionStatus(body.status);
    const status = requestedStatus === 'ALL' ? 'UPCOMING' : requestedStatus;
    const timeRange = buildTimeRange(startTime, endTime);

    const newSessionRecord = {
      sessionNumber: nextNumber,
      title,
      moduleCode,
      scheduledDate,
      startTime,
      endTime,
      timeRange,
      trainerId: resolvedTrainerId || undefined,
      trainerName: resolvedTrainerName,
      materials: String(body.materials || '').trim(),
      description: String(body.description || '').trim(),
      status,
    };

    currentPlan.push(newSessionRecord);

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
      action: 'ADMIN_SESSION_SCHEDULED',
      metadata: {
        batchId,
        batchCode: batch.code,
        sessionNumber: nextNumber,
        title,
        scheduledDate,
        timeRange,
      },
      ...meta,
    });

    return this.getSessionDetail(user, batchId, nextNumber);
  }

  async updateSession(
    user: AuthenticatedContextUser,
    batchId: string,
    sessionNumber: number,
    body: UpdateAdminSessionInput,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const scope = await this.resolveScope(user);
    const batch = await this.prisma.batch.findFirst({
      where: {
        id: batchId,
        deletedAt: null,
        ...(scope.forcedCollegeId ? { collegeId: scope.forcedCollegeId } : {}),
        ...(scope.forcedTrainerId ? { trainerId: scope.forcedTrainerId } : {}),
      },
      select: { id: true, code: true, collegeId: true },
    });
    if (!batch) {
      throw new NotFoundException('Batch not found.');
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

    let nextTrainerId = currentPlan[idx].trainerId;
    let nextTrainerName = currentPlan[idx].trainerName;
    if (body.trainerId && this.prisma.trainer?.findFirst) {
      const tr = await this.prisma.trainer
        .findFirst({
          where: { id: body.trainerId.trim(), deletedAt: null },
          select: { id: true, fullName: true },
        })
        .catch(() => null);
      if (tr) {
        nextTrainerId = tr.id;
        nextTrainerName = tr.fullName;
      }
    } else if (body.trainerName?.trim()) {
      nextTrainerName = body.trainerName.trim();
    }

    const nextStart = body.startTime?.trim() || currentPlan[idx].startTime;
    const nextEnd = body.endTime?.trim() || currentPlan[idx].endTime;
    if (nextStart && nextEnd && nextEnd <= nextStart) {
      throw new BadRequestException('End Time must be after Start Time.');
    }

    const nextTimeRange =
      body.startTime && body.endTime
        ? buildTimeRange(body.startTime.trim(), body.endTime.trim())
        : body.timeRange?.trim() || currentPlan[idx].timeRange;

    const normalizedNextStatus = normalizeSessionStatus(body.status);
    const nextStatus =
      body.status && normalizedNextStatus !== 'ALL'
        ? normalizedNextStatus
        : currentPlan[idx].status;

    currentPlan[idx] = {
      ...currentPlan[idx],
      ...(body.title?.trim() ? { title: body.title.trim() } : {}),
      ...(body.moduleCode?.trim() ? { moduleCode: body.moduleCode.trim().toUpperCase() } : {}),
      ...(body.scheduledDate?.trim()
        ? { scheduledDate: body.scheduledDate.trim().slice(0, 10) }
        : {}),
      ...(nextStart ? { startTime: nextStart } : {}),
      ...(nextEnd ? { endTime: nextEnd } : {}),
      ...(nextTimeRange ? { timeRange: nextTimeRange } : {}),
      ...(nextTrainerId ? { trainerId: nextTrainerId } : {}),
      ...(nextTrainerName ? { trainerName: nextTrainerName } : {}),
      ...(body.materials !== undefined ? { materials: String(body.materials || '').trim() } : {}),
      ...(body.description !== undefined
        ? { description: String(body.description || '').trim() }
        : {}),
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
      collegeId: batch.collegeId,
      action: 'ADMIN_SESSION_UPDATED',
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
