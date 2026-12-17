import { RecordStatus, RoleCode, VerificationStatus } from '@prisma/client';
import { ForbiddenException } from '@/lib/errors';
import { csvResponse } from '@/lib/http';
import { createModuleRouter } from '@/lib/router';
import { validateDto } from '@/lib/validation';
import { getServices } from '@/repositories/container';
import { ToggleStatusDto } from '@/validators/academic.dtos';
import { CreateStudentDto, UpdateStudentDto } from '@/validators/salesforce-student.dtos';
import { IsOptional, IsString } from 'class-validator';
import { EmptyToUndefined, Trim } from '@/validators/field-validators';

class BulkImportDefaultsBody {
  @Trim()
  @IsString()
  collegeId!: string;

  @Trim()
  @IsString()
  batchId!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  courseId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  assignedSandboxId?: string;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('students', [
  {
    method: 'GET',
    path: '/',
    permissions: ['students:read'],
    handler: async ({ user, query }) => {
      const { students } = getServices();
      const scopedCollege =
        user.roleCode === RoleCode.COLLEGE_COORDINATOR
          ? user.collegeId || undefined
          : query.collegeId;
      const scopedTrainer =
        user.roleCode === RoleCode.TRAINER ? user.trainerId || undefined : query.trainerId;
      return students.list({
        search: query.search,
        collegeId: scopedCollege,
        batchId: query.batchId,
        trainerId: scopedTrainer,
        sandboxOrgId: query.sandboxOrgId,
        status: query.status as RecordStatus | undefined,
        verificationStatus: query.verificationStatus as VerificationStatus | undefined,
        page: query.page ? Number(query.page) : undefined,
        limit: query.limit ? Number(query.limit) : undefined,
      });
    },
  },
  {
    method: 'GET',
    path: '/export',
    permissions: ['students:read'],
    handler: async ({ req, user, query }) => {
      const { students } = getServices();
      const scopedCollege =
        user.roleCode === RoleCode.COLLEGE_COORDINATOR
          ? user.collegeId || undefined
          : query.collegeId;
      const csv = await students.exportCsv({
        collegeId: scopedCollege,
        batchId: query.batchId,
        sandboxOrgId: query.sandboxOrgId,
      });
      return csvResponse(req, csv, `students-${new Date().toISOString().slice(0, 10)}.csv`);
    },
  },
  {
    method: 'GET',
    path: '/:id',
    permissions: ['students:read'],
    handler: async ({ user, params }) => {
      const { students } = getServices();
      const st = await students.findOne(params.id);
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && st.collegeId !== user.collegeId) {
        throw new ForbiddenException('You can only view students in your college.');
      }
      if (
        user.roleCode === RoleCode.TRAINER &&
        st.trainerId !== user.trainerId &&
        st.batch?.trainerId !== user.trainerId
      ) {
        throw new ForbiddenException('You can only view your assigned students.');
      }
      return st;
    },
  },
  {
    method: 'POST',
    path: '/',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR],
    permissions: ['students:write'],
    dto: CreateStudentDto,
    handler: async ({ user, body, meta }) => {
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && body.collegeId !== user.collegeId) {
        throw new ForbiddenException('You can only enroll students in your assigned college.');
      }
      const { students } = getServices();
      return students.create(
        {
          ...body,
          collegeId: body.collegeId || user.collegeId || '',
        },
        user.userId,
        meta,
      );
    },
  },
  {
    method: 'POST',
    path: '/import',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR],
    permissions: ['students:write'],
    multipart: true,
    handler: async ({ user, file, body, meta }) => {
      const dto = await validateDto(BulkImportDefaultsBody, body);
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR && dto.collegeId !== user.collegeId) {
        throw new ForbiddenException('You can only import students into your assigned college.');
      }
      const { students } = getServices();
      return students.bulkImport(file as any, dto, user.userId, meta);
    },
  },
  {
    method: 'PUT',
    path: '/:id',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR],
    permissions: ['students:write'],
    dto: UpdateStudentDto,
    handler: async ({ user, params, body, meta }) => {
      const { students } = getServices();
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR) {
        const st = await students.findOne(params.id);
        if (st.collegeId !== user.collegeId) throw new ForbiddenException('Access denied.');
      }
      return students.update(params.id, body, user.userId, meta);
    },
  },
  {
    method: 'PATCH',
    path: '/:id/status',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR],
    permissions: ['students:write'],
    dto: ToggleStatusDto,
    handler: async ({ user, params, body, meta }) => {
      const { students } = getServices();
      if (user.roleCode === RoleCode.COLLEGE_COORDINATOR) {
        const st = await students.findOne(params.id);
        if (st.collegeId !== user.collegeId) throw new ForbiddenException('Access denied.');
      }
      return students.update(params.id, { status: body.status }, user.userId, meta);
    },
  },
  {
    method: 'DELETE',
    path: '/:id',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    permissions: ['students:delete'],
    handler: async ({ params, user, meta }) => {
      const { students } = getServices();
      return students.remove(params.id, user.userId, meta);
    },
  },
]);
