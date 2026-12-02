import { Body, Controller, Get, HttpCode, Param, Post, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsArray, IsOptional, IsString } from 'class-validator';
import { RecordStatus, RoleCode, VerificationStatus } from '@prisma/client';
import { Response } from 'express';
import { AuthenticatedContextUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { AdminSalesforceService, MonitoringConnectionStatus } from './admin-salesforce.service';
import { SalesforceApiService } from './salesforce-api.service';

class BulkSyncDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sandboxIds?: string[];
}

@ApiTags('Admin Student Sandbox Monitoring & Sync')
@Controller('admin/salesforce')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
export class AdminSalesforceController {
  constructor(
    private readonly adminSf: AdminSalesforceService,
    private readonly sfApi: SalesforceApiService,
  ) {}

  @Get('monitoring')
  getMonitoring(
    @Query('search') search?: string,
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('trainerId') trainerId?: string,
    @Query('sandboxId') sandboxId?: string,
    @Query('connectionStatus') connectionStatus?: MonitoringConnectionStatus,
    @Query('loginStatus') loginStatus?: VerificationStatus,
    @Query('accountStatus') accountStatus?: RecordStatus,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: 'ASC' | 'DESC',
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.adminSf.getMonitoringList({
      search,
      collegeId,
      batchId,
      trainerId,
      sandboxId,
      connectionStatus,
      loginStatus,
      accountStatus,
      sortBy,
      sortDir,
      page,
      limit,
    });
  }

  @Get('comparison')
  getComparison(
    @Query('collegeId') collegeId?: string,
    @Query('batchId') batchId?: string,
    @Query('trainerId') trainerId?: string,
    @Query('studentId') studentId?: string,
    @Query('sandboxId') sandboxId?: string,
    @Query('connectionStatus') connectionStatus?: MonitoringConnectionStatus,
  ) {
    return this.adminSf.getComparisonOverview({
      collegeId,
      batchId,
      trainerId,
      studentId,
      sandboxId,
      connectionStatus,
    });
  }

  /* =====================  STUDENT-SCOPED INSPECTOR  ===================== */
  @Get('students/:studentId/overview')
  getStudentOverview(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('studentId') studentId: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.adminSf.getStudentSandboxDashboard(actor, studentId, refresh === 'true' || refresh === '1');
  }

  @Post('students/:studentId/sync')
  syncStudentSandbox(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('studentId') studentId: string,
  ) {
    return this.adminSf.syncSingleSandbox(actor, { studentId, triggerMode: 'ADMIN_SINGLE' });
  }

  @Get('students/:studentId/objects')
  async listStudentObjects(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('studentId') studentId: string,
    @Query('search') search?: string,
    @Query('type') type?: 'all' | 'standard' | 'custom',
    @Query('sortBy') sortBy?: 'name' | 'label' | 'custom',
    @Query('sortDir') sortDir?: 'ASC' | 'DESC',
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('refresh') refresh?: string,
  ) {
    const force = refresh === 'true' || refresh === '1';
    const ctx = await this.adminSf.resolveTargetContext(actor, { studentId, refresh: force });
    return this.sfApi.listObjects(
      actor,
      search,
      type || 'all',
      { sortBy, sortDir, page, limit, refresh: force },
      ctx,
    );
  }

  @Get('students/:studentId/objects/:apiName')
  async describeStudentObject(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('studentId') studentId: string,
    @Param('apiName') apiName: string,
    @Query('refresh') refresh?: string,
  ) {
    const force = refresh === 'true' || refresh === '1';
    const ctx = await this.adminSf.resolveTargetContext(actor, { studentId, refresh: force });
    return this.sfApi.describeObject(actor, apiName, force, ctx);
  }

  @Get('students/:studentId/records/:apiName/export')
  async exportStudentRecords(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('studentId') studentId: string,
    @Param('apiName') apiName: string,
    @Query('search') search: string | undefined,
    @Query('filterField') filterField: string | undefined,
    @Query('filterValue') filterValue: string | undefined,
    @Query('sortBy') sortBy: string | undefined,
    @Query('sortDir') sortDir: 'ASC' | 'DESC' | undefined,
    @Res() res: Response,
  ) {
    const ctx = await this.adminSf.resolveTargetContext(actor, { studentId, refresh: true });
    const result = await this.sfApi.exportRecordsCsv(
      actor,
      apiName,
      { search, filterField, filterValue, sortBy, sortDir },
      ctx,
    );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    res.send(result.csv);
  }

  @Get('students/:studentId/records/:apiName')
  async queryStudentRecords(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('studentId') studentId: string,
    @Param('apiName') apiName: string,
    @Query('search') search?: string,
    @Query('filterField') filterField?: string,
    @Query('filterValue') filterValue?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: 'ASC' | 'DESC',
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    const ctx = await this.adminSf.resolveTargetContext(actor, { studentId, refresh: true });
    return this.sfApi.queryRecords(
      actor,
      apiName,
      { search, filterField, filterValue, sortBy, sortDir, page, limit },
      ctx,
    );
  }

  @Get('students/:studentId/records/:apiName/:recordId')
  async getStudentRecordDetail(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('studentId') studentId: string,
    @Param('apiName') apiName: string,
    @Param('recordId') recordId: string,
  ) {
    const ctx = await this.adminSf.resolveTargetContext(actor, { studentId, refresh: true });
    return this.sfApi.getRecordDetail(actor, apiName, recordId, ctx);
  }

  @Get('students/:studentId/metadata/apex-classes/:recordId')
  async studentApexClassDetail(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('studentId') studentId: string,
    @Param('recordId') recordId: string,
  ) {
    const ctx = await this.adminSf.resolveTargetContext(actor, { studentId, refresh: true });
    return this.sfApi.getApexClassDetail(actor, recordId, ctx);
  }

  @Get('students/:studentId/metadata/validation-rules/:recordId')
  async studentValidationRuleDetail(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('studentId') studentId: string,
    @Param('recordId') recordId: string,
  ) {
    const ctx = await this.adminSf.resolveTargetContext(actor, { studentId, refresh: true });
    return this.sfApi.getValidationRuleDetail(actor, recordId, ctx);
  }

  @Get('students/:studentId/metadata/:module')
  getStudentMetadataModule(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('studentId') studentId: string,
    @Param('module') module: string,
    @Query('refresh') refresh?: string,
    @Query('sobjectType') sobjectType?: string,
  ) {
    return this.adminSf.fetchMetadataModule(
      actor,
      { studentId },
      module,
      { refresh: refresh === 'true' || refresh === '1', sobjectType },
    );
  }

  /* =====================  CENTRALIZED SANDBOX SYNC & JOBS  ===================== */
  @Post('sandboxes/:sandboxId/sync')
  syncSandbox(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('sandboxId') sandboxId: string,
  ) {
    return this.adminSf.syncSingleSandbox(actor, { sandboxId, triggerMode: 'ADMIN_SINGLE' });
  }

  @Post('sync-all')
  @HttpCode(202)
  enqueueSyncAll(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Body() dto: BulkSyncDto,
  ) {
    return this.adminSf.enqueueBulkSyncJob(actor, dto?.sandboxIds);
  }

  @Get('sync-jobs')
  listSyncJobs(
    @Query('sandboxId') sandboxId?: string,
    @Query('studentId') studentId?: string,
    @Query('status') status?: string,
  ) {
    return this.adminSf.listSyncJobsAndHistory({ sandboxId, studentId, status });
  }

  @Post('sync-history/:syncId/retry')
  retrySyncRun(
    @CurrentUser() actor: AuthenticatedContextUser,
    @Param('syncId') syncId: string,
  ) {
    return this.adminSf.retrySyncHistory(actor, syncId);
  }
}
