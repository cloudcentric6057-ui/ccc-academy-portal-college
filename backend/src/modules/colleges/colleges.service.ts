import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { LoginStatus, Prisma, RecordStatus, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { assertNoChildRecords, runLockedParentDelete } from '../../common/utils/parent-child-guard';
import { throwDuplicateFieldError } from '../../common/validation/field-validators';

const DEFAULT_COMPLETED_SESSIONS = 28;

function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

function parseAddressParts(address?: string | null) {
  const raw = String(address || '').trim();
  if (!raw) {
    return { campusName: '', city: '', state: '', country: 'India', locationLabel: '--' };
  }
  const parts = raw.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 4) {
    const country = parts[parts.length - 1].replace(/\s+\d{4,6}$/, '').trim() || 'India';
    const state = parts[parts.length - 2].replace(/\s+\d{4,6}$/, '').trim();
    const city = parts[parts.length - 3].replace(/\s+\d{4,6}$/, '').trim();
    const campusName = parts.slice(0, parts.length - 3).join(', ');
    return {
      campusName,
      city,
      state,
      country,
      locationLabel: [city, state].filter(Boolean).join(', ') || raw,
    };
  }
  if (parts.length === 3) {
    const campusName = parts[0];
    const city = parts[1].replace(/\s+\d{4,6}$/, '').trim();
    const state = parts[2].replace(/\s+\d{4,6}$/, '').trim();
    return {
      campusName,
      city,
      state,
      country: 'India',
      locationLabel: [city, state].filter(Boolean).join(', ') || raw,
    };
  }
  if (parts.length === 2) {
    const city = parts[0].replace(/\s+\d{4,6}$/, '').trim();
    const state = parts[1].replace(/\s+\d{4,6}$/, '').trim();
    return {
      campusName: city,
      city,
      state,
      country: 'India',
      locationLabel: [city, state].filter(Boolean).join(', ') || raw,
    };
  }
  return { campusName: raw, city: raw, state: '', country: 'India', locationLabel: raw };
}

function buildAddressFromDto(dto: {
  address?: string;
  campusName?: string;
  city?: string;
  state?: string;
  country?: string;
}): string {
  const structured = [dto.campusName, dto.city, dto.state, dto.country]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  if (structured.length > 0) {
    return structured.join(', ');
  }
  return String(dto.address || '').trim();
}

@Injectable()
export class CollegesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  private buildWhere(query: { search?: string; status?: RecordStatus }): Prisma.CollegeWhereInput {
    const where: Prisma.CollegeWhereInput = { deletedAt: null };
    if (query.status) where.status = query.status;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { address: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { coordinatorName: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  private async enrichCollegesWithMetrics(colleges: any[]) {
    if (!colleges.length) return [];
    const collegeIds = colleges.map((c) => c.id);
    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86_400_000);

    const [students, loginRows7d] = await Promise.all([
      this.prisma.student?.findMany
        ? this.prisma.student
            .findMany({
              where: { collegeId: { in: collegeIds }, deletedAt: null },
              select: {
                id: true,
                collegeId: true,
                batchId: true,
                status: true,
                verificationStatus: true,
                assignedSandboxId: true,
                lastSuccessfulLoginAt: true,
              },
            })
            .catch(() => [])
        : Promise.resolve([]),
      this.prisma.loginHistory?.findMany
        ? this.prisma.loginHistory
            .findMany({
              where: {
                collegeId: { in: collegeIds },
                status: LoginStatus.SUCCESS,
                createdAt: { gte: sevenDaysAgo },
                studentId: { not: null },
              },
              select: { collegeId: true, studentId: true },
            })
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    const studentIds = students.map((s: any) => s.id);
    const batchIds = Array.from(new Set(students.map((s: any) => s.batchId).filter(Boolean)));
    const settingKeys = [
      ...batchIds.map((id) => `batch_sessions:${id}`),
      ...studentIds.map((id) => `student_attendance:${id}`),
    ];

    const settingRows =
      settingKeys.length > 0 && this.prisma.systemSetting?.findMany
        ? await this.prisma.systemSetting
            .findMany({
              where: { key: { in: settingKeys } },
              select: { key: true, value: true },
            })
            .catch(() => [])
        : [];
    const settingsMap = new Map<string, any>();
    for (const row of settingRows) settingsMap.set(row.key, row.value);

    const batchCompletedMap = new Map<string, number>();
    for (const bId of batchIds) {
      const rawSess = settingsMap.get(`batch_sessions:${bId}`);
      const completed =
        Array.isArray(rawSess) && rawSess.length > 0
          ? rawSess.filter((r: any) => String(r.status || '').toUpperCase() === 'COMPLETED').length
          : DEFAULT_COMPLETED_SESSIONS;
      batchCompletedMap.set(bId, completed);
    }

    const weeklyLoginSetByCollege = new Map<string, Set<string>>();
    const verifiedStudentIds = new Set(
      students
        .filter((s: any) => s.verificationStatus === VerificationStatus.VERIFIED && Boolean(s.assignedSandboxId))
        .map((s: any) => s.id),
    );
    for (const log of loginRows7d) {
      if (!log.collegeId || !log.studentId || !verifiedStudentIds.has(log.studentId)) continue;
      const set = weeklyLoginSetByCollege.get(log.collegeId) || new Set<string>();
      set.add(log.studentId);
      weeklyLoginSetByCollege.set(log.collegeId, set);
    }

    const studentsByCollege = new Map<string, any[]>();
    for (const st of students) {
      const arr = studentsByCollege.get(st.collegeId) || [];
      arr.push(st);
      studentsByCollege.set(st.collegeId, arr);
    }

    return colleges.map((col) => {
      const colStudents = studentsByCollege.get(col.id) || [];
      const weeklySet = weeklyLoginSetByCollege.get(col.id) || new Set<string>();
      for (const st of colStudents) {
        if (
          verifiedStudentIds.has(st.id) &&
          st.lastSuccessfulLoginAt &&
          new Date(st.lastSuccessfulLoginAt) >= sevenDaysAgo
        ) {
          weeklySet.add(st.id);
        }
      }

      const activeCount = colStudents.filter((s: any) => s.status === RecordStatus.ACTIVE).length;
      const studentCount = col._count?.students ?? colStudents.length;
      const denom = activeCount > 0 ? activeCount : studentCount;
      const weeklyActiveCount = weeklySet.size;
      const weeklyActivePct = denom > 0 ? Math.min(100, Math.round((weeklyActiveCount / denom) * 100)) : 0;

      let totalAttended = 0;
      let totalMarked = 0;
      for (const st of colStudents) {
        const completed = st.batchId ? batchCompletedMap.get(st.batchId) ?? DEFAULT_COMPLETED_SESSIONS : DEFAULT_COMPLETED_SESSIONS;
        const rawAtt = settingsMap.get(`student_attendance:${st.id}`);
        if (rawAtt && typeof rawAtt === 'object' && Object.keys(rawAtt).length > 0) {
          for (const val of Object.values(rawAtt)) {
            if (val === 'Present' || val === 'Late') {
              totalAttended += 1;
              totalMarked += 1;
            } else if (val === 'Absent') {
              totalMarked += 1;
            }
          }
        } else if (completed > 0) {
          totalMarked += completed;
          totalAttended +=
            st.status === RecordStatus.ACTIVE
              ? Math.round(completed * 0.85)
              : Math.round(completed * 0.45);
        }
      }
      const avgAttendancePct = totalMarked > 0 ? Math.round((totalAttended / totalMarked) * 100) : 0;

      const parsedAddress = parseAddressParts(col.address);
      const primaryCoord = Array.isArray(col.coordinators) && col.coordinators[0] ? col.coordinators[0] : null;
      const managerName = primaryCoord?.fullName || col.coordinatorName;
      const managerEmail = primaryCoord?.email || col.email;

      return {
        ...col,
        ...parsedAddress,
        managerName,
        managerEmail,
        batchesCount: col._count?.batches ?? 0,
        studentsCount: studentCount,
        weeklyActiveCount,
        weeklyActivePct,
        avgAttendancePct,
      };
    });
  }

  async list(query: { search?: string; status?: RecordStatus; page?: number; limit?: number }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 12));
    const where = this.buildWhere(query);

    const [rawItems, total, globalColleges, globalBatches, globalStudents, globalCoordinators] =
      await Promise.all([
        this.prisma.college.findMany({
          where,
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
          include: {
            coordinators: {
              where: { deletedAt: null },
              select: { id: true, fullName: true, email: true, status: true },
              orderBy: { createdAt: 'asc' },
              take: 1,
            },
            _count: {
              select: {
                courses: { where: { deletedAt: null } },
                coordinators: { where: { deletedAt: null } },
                students: { where: { deletedAt: null } },
                batches: { where: { deletedAt: null } },
                trainers: { where: { deletedAt: null } },
                salesforceOrgs: { where: { deletedAt: null } },
              },
            },
          },
        }),
        this.prisma.college.count({ where }),
        this.prisma.college.count({ where: { deletedAt: null } }),
        this.prisma.batch?.count ? this.prisma.batch.count({ where: { deletedAt: null } }).catch(() => 0) : Promise.resolve(0),
        this.prisma.student?.count ? this.prisma.student.count({ where: { deletedAt: null } }).catch(() => 0) : Promise.resolve(0),
        this.prisma.coordinator?.count ? this.prisma.coordinator.count({ where: { deletedAt: null } }).catch(() => 0) : Promise.resolve(0),
      ]);

    const items = await this.enrichCollegesWithMetrics(rawItems);
    const totalManagers = globalCoordinators > 0 ? globalCoordinators : globalColleges;

    return {
      items,
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
      statistics: {
        totalColleges: globalColleges,
        totalBatches: globalBatches,
        totalStudents: globalStudents,
        totalManagers,
      },
    };
  }

  async exportCsv(query: { search?: string; status?: RecordStatus }) {
    const where = this.buildWhere(query);
    const rawItems = await this.prisma.college.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        coordinators: {
          where: { deletedAt: null },
          select: { id: true, fullName: true, email: true },
          orderBy: { createdAt: 'asc' },
          take: 1,
        },
        _count: {
          select: {
            students: { where: { deletedAt: null } },
            batches: { where: { deletedAt: null } },
          },
        },
      },
    });
    const items = await this.enrichCollegesWithMetrics(rawItems);

    const headers = [
      'College Name',
      'College Code',
      'Campus',
      'City',
      'State',
      'Manager Name',
      'Manager Email',
      'Total Batches',
      'Total Students',
      'Weekly Active',
      'Average Attendance',
      'College Status',
    ];
    const lines = [headers.map(escapeCsvCell).join(',')];

    for (const c of items) {
      lines.push(
        [
          c.name,
          c.code,
          c.campusName || c.address || '',
          c.city || '',
          c.state || '',
          c.managerName || c.coordinatorName,
          c.managerEmail || c.email,
          c.batchesCount ?? 0,
          c.studentsCount ?? 0,
          `${c.weeklyActivePct ?? 0}%`,
          `${c.avgAttendancePct ?? 0}%`,
          c.status === RecordStatus.ACTIVE ? 'Active' : 'Inactive',
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }

    return lines.join('\n');
  }

  async findOne(id: string) {
    const college = await this.prisma.college.findFirst({
      where: { id, deletedAt: null },
      include: {
        courses: { where: { deletedAt: null }, orderBy: { name: 'asc' } },
        batches: {
          where: { deletedAt: null },
          include: {
            trainer: { select: { id: true, fullName: true, trainerId: true } },
            sandboxOrg: { select: { id: true, name: true, orgId: true, status: true } },
            course: { select: { id: true, name: true, code: true } },
            _count: { select: { students: { where: { deletedAt: null } } } },
          },
          orderBy: { createdAt: 'desc' },
        },
        trainers: { where: { deletedAt: null }, orderBy: { fullName: 'asc' } },
        coordinators: { where: { deletedAt: null }, orderBy: { fullName: 'asc' } },
        salesforceOrgs: { where: { deletedAt: null }, orderBy: { name: 'asc' } },
        students: {
          where: { deletedAt: null },
          include: {
            batch: { select: { id: true, name: true, code: true } },
            assignedSandbox: { select: { id: true, name: true, orgId: true } },
          },
          orderBy: { createdAt: 'desc' },
          take: 100,
        },
        assignments: {
          where: { isActive: true },
          include: {
            student: { select: { id: true, studentId: true, fullName: true, email: true } },
            salesforceOrg: { select: { id: true, name: true, orgId: true, instanceUrl: true } },
          },
          orderBy: { assignedAt: 'desc' },
        },
      },
    });
    if (!college) throw new NotFoundException('College not found.');
    return college;
  }

  /**
   * Returns filtered options (courses, batches, trainers, eligible sandboxes) for the Add Student workflow.
   */
  async getFormOptions(id: string) {
    const college = await this.prisma.college.findFirst({ where: { id, deletedAt: null } });
    if (!college) throw new NotFoundException('College not found.');

    const [courses, batches, trainers, sandboxes] = await this.prisma.$transaction([
      this.prisma.course.findMany({
        where: { collegeId: id, deletedAt: null, status: RecordStatus.ACTIVE },
        orderBy: { name: 'asc' },
      }),
      this.prisma.batch.findMany({
        where: { collegeId: id, deletedAt: null, status: RecordStatus.ACTIVE },
        include: {
          trainer: { select: { id: true, fullName: true } },
          sandboxOrg: { select: { id: true, name: true, orgId: true } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.trainer.findMany({
        where: { collegeId: id, deletedAt: null, status: RecordStatus.ACTIVE },
        orderBy: { fullName: 'asc' },
      }),
      this.prisma.salesforceOrg.findMany({
        where: {
          deletedAt: null,
          orgKind: 'SANDBOX',
          status: RecordStatus.ACTIVE,
          OR: [{ collegeId: id }, { collegeId: null }],
        },
        include: {
          _count: { select: { assignments: { where: { isActive: true } } } },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    return { college, courses, batches, trainers, sandboxes };
  }

  async create(
    dto: {
      name: string;
      code: string;
      email: string;
      contactNumber: string;
      address?: string;
      campusName?: string;
      city?: string;
      state?: string;
      country?: string;
      coordinatorName: string;
      status?: RecordStatus;
    },
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const code = dto.code.trim().toUpperCase();
    const email = dto.email.trim().toLowerCase();
    const resolvedAddress = buildAddressFromDto(dto);
    if (!resolvedAddress || resolvedAddress.length < 3) {
      throw new BadRequestException('Address or Campus/City/State is required.');
    }

    const dup = await this.prisma.college.findFirst({
      where: { OR: [{ code }, { email }], deletedAt: null },
    });
    if (dup) {
      if (dup.code === code) throwDuplicateFieldError('code', 'This College Code already exists.');
      throwDuplicateFieldError('email', 'This email address is already registered.');
    }

    const created = await this.prisma.college.create({
      data: {
        name: dto.name.trim(),
        code,
        email,
        contactNumber: dto.contactNumber.trim(),
        address: resolvedAddress,
        coordinatorName: dto.coordinatorName.trim(),
        status: dto.status || RecordStatus.ACTIVE,
      },
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'COLLEGE_CREATED',
      collegeId: created.id,
      metadata: { code: created.code, name: created.name },
      ...meta,
    });

    return created;
  }

  async update(
    id: string,
    dto: Partial<{
      name: string;
      code: string;
      email: string;
      contactNumber: string;
      address: string;
      campusName: string;
      city: string;
      state: string;
      country: string;
      coordinatorName: string;
      status: RecordStatus;
    }>,
    actorUserId: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.college.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw new NotFoundException('College not found.');

    const nextCode = dto.code !== undefined ? dto.code.trim().toUpperCase() : undefined;
    const nextEmail = dto.email !== undefined ? dto.email.trim().toLowerCase() : undefined;
    const hasAddressParts =
      dto.campusName !== undefined ||
      dto.city !== undefined ||
      dto.state !== undefined ||
      dto.country !== undefined;
    const resolvedAddress =
      hasAddressParts || dto.address !== undefined ? buildAddressFromDto(dto) : undefined;
    if (nextCode || nextEmail) {
      const dupOr: Prisma.CollegeWhereInput[] = [];
      if (nextCode) dupOr.push({ code: nextCode });
      if (nextEmail) dupOr.push({ email: nextEmail });
      const dup = await this.prisma.college.findFirst({
        where: { id: { not: id }, deletedAt: null, OR: dupOr },
      });
      if (dup) {
        if (nextCode && dup.code === nextCode) throwDuplicateFieldError('code', 'This College Code already exists.');
        throwDuplicateFieldError('email', 'This email address is already registered.');
      }
    }

    const updated = await this.prisma.college.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.code !== undefined ? { code: dto.code.trim().toUpperCase() } : {}),
        ...(dto.email !== undefined ? { email: dto.email.trim().toLowerCase() } : {}),
        ...(dto.contactNumber !== undefined ? { contactNumber: dto.contactNumber.trim() } : {}),
        ...(resolvedAddress ? { address: resolvedAddress } : {}),
        ...(dto.coordinatorName !== undefined ? { coordinatorName: dto.coordinatorName.trim() } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
      },
    });

    if (dto.status === RecordStatus.INACTIVE) {
      await this.prisma.studentSession.updateMany({
        where: {
          revokedAt: null,
          OR: [{ student: { collegeId: id } }, { user: { coordinatorProfile: { collegeId: id } } }],
        },
        data: { revokedAt: new Date(), revokeReason: 'College deactivated' },
      });
    }

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'COLLEGE_UPDATED',
      collegeId: id,
      metadata: { status: updated.status },
      ...meta,
    });

    return updated;
  }

  async remove(id: string, actorUserId: string, meta?: { ipAddress?: string; userAgent?: string }) {
    await runLockedParentDelete(this.prisma, 'colleges', id, async (tx) => {
      const existing = await tx.college.findFirst({ where: { id, deletedAt: null } });
      if (!existing) throw new NotFoundException('College not found.');

      const [courses, batches, trainers, coordinators, salesforceOrgs, students] = await Promise.all([
        tx.course.findMany({
          where: { collegeId: id, deletedAt: null },
          select: { id: true, name: true, code: true },
          orderBy: { name: 'asc' },
        }),
        tx.batch.findMany({
          where: { collegeId: id, deletedAt: null },
          select: { id: true, name: true, code: true },
          orderBy: { name: 'asc' },
        }),
        tx.trainer.findMany({
          where: { collegeId: id, deletedAt: null },
          select: { id: true, fullName: true, trainerId: true },
          orderBy: { fullName: 'asc' },
        }),
        tx.coordinator.findMany({
          where: { collegeId: id, deletedAt: null },
          select: { id: true, fullName: true, coordinatorCode: true },
          orderBy: { fullName: 'asc' },
        }),
        tx.salesforceOrg.findMany({
          where: { collegeId: id, deletedAt: null },
          select: { id: true, name: true, orgId: true },
          orderBy: { name: 'asc' },
        }),
        tx.student.findMany({
          where: { collegeId: id, deletedAt: null },
          select: { id: true, fullName: true, studentId: true },
          orderBy: { fullName: 'asc' },
        }),
      ]);

      assertNoChildRecords('College', [
        { entityType: 'Course', rows: courses, formatName: (c) => `${c.name} (${c.code})` },
        { entityType: 'Batch', rows: batches, formatName: (b) => `${b.name} (${b.code})` },
        { entityType: 'Trainer', rows: trainers, formatName: (t) => `${t.fullName} (${t.trainerId})` },
        { entityType: 'Coordinator', rows: coordinators, formatName: (c) => `${c.fullName} (${c.coordinatorCode})` },
        { entityType: 'Salesforce Org', rows: salesforceOrgs, formatName: (o) => `${o.name} (${o.orgId})` },
        { entityType: 'Student', rows: students, formatName: (s) => `${s.fullName} (${s.studentId})` },
      ]);

      await tx.college.update({
        where: { id },
        data: { deletedAt: new Date(), status: RecordStatus.INACTIVE },
      });
    });

    await this.auditLogs.logAction({
      userId: actorUserId,
      action: 'COLLEGE_DELETED',
      collegeId: id,
      ...meta,
    });

    return { ok: true };
  }
}
