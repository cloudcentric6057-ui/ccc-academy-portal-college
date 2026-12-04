import { Controller, Get, Post, Patch, Param, Query, Body, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { RoleCode } from '@prisma/client';
import { SandboxAssignmentsService } from './sandbox-assignments.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import { EmptyToUndefined, Trim } from '../../common/validation/field-validators';

class AssignStudentSandboxDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Student.' })
  studentId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Salesforce Sandbox.' })
  salesforceOrgId!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  reason?: string;
}

class AssignBatchSandboxDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Batch.' })
  batchId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Salesforce Sandbox.' })
  salesforceOrgId!: string;
}

class RevokeAssignmentDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

@ApiTags('Sandbox Assignments')
@Controller('sandbox-assignments')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN, RoleCode.COLLEGE_COORDINATOR, RoleCode.TRAINER)
export class SandboxAssignmentsController {
  constructor(private readonly assignments: SandboxAssignmentsService) {}

  @Get()
  @RequirePermissions('assignments:read')
  list(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('studentId') studentId?: string,
    @Query('salesforceOrgId') salesforceOrgId?: string,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('activeOnly') activeOnly?: string,
  ) {
    const scopedCollege =
      user.roleCode === RoleCode.COLLEGE_COORDINATOR ? user.collegeId || undefined : collegeId;
    return this.assignments.list({
      studentId,
      salesforceOrgId,
      collegeId: scopedCollege,
      batchId,
      activeOnly: activeOnly === 'true',
    });
  }

  @Post('student')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('assignments:write')
  assignStudent(
    @Body() dto: AssignStudentSandboxDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.assignments.assignStudent(dto.studentId, dto.salesforceOrgId, userId, dto.reason, getClientMeta(req));
  }

  @Post('batch')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('assignments:write')
  assignBatch(
    @Body() dto: AssignBatchSandboxDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.assignments.assignBatch(dto.batchId, dto.salesforceOrgId, userId, getClientMeta(req));
  }

  @Patch(':id/revoke')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @RequirePermissions('assignments:write')
  revoke(@Param('id') id: string, @Body() dto: RevokeAssignmentDto, @CurrentUser('userId') userId: string) {
    return this.assignments.revokeAssignment(id, userId, dto.reason);
  }
}
