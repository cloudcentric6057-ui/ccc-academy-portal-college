import { Controller, Get, Post, Param, Query, UseGuards, Optional } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { SalesforceApiService } from './salesforce-api.service';
import { SalesforceVerificationService } from './salesforce-verification.service';
import { Roles, RequirePermissions, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { StudentSandboxParamGuard } from '../../common/guards/auth.guards';

@ApiTags('Salesforce Sandbox Sync & Overview')
@Controller('salesforce')
@Roles(RoleCode.STUDENT)
@RequirePermissions('salesforce:explore')
@UseGuards(StudentSandboxParamGuard)
export class SalesforceOverviewController {
  constructor(
    private readonly sfApi: SalesforceApiService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
  ) {}

  @Get('status')
  getStatus(@CurrentUser() user: AuthenticatedContextUser) {
    if (this.sfVerification && user.studentId) {
      return this.sfVerification.resolveForStudent(user.studentId);
    }
    return { verified: false, status: 'NOT_CONNECTED', statusLabel: 'Not Connected' };
  }

  @Get('overview')
  getOverview(@CurrentUser() user: AuthenticatedContextUser, @Query('refresh') refresh?: string) {
    return this.sfApi.getSandboxMetadataOverview(user, refresh === 'true' || refresh === '1');
  }

  @Post('sync')
  syncAll(@CurrentUser() user: AuthenticatedContextUser) {
    return this.sfApi.getSandboxMetadataOverview(user, true);
  }
}

@ApiTags('Salesforce Object Explorer')
@Controller('salesforce/objects')
@Roles(RoleCode.STUDENT)
@RequirePermissions('salesforce:explore')
@UseGuards(StudentSandboxParamGuard)
export class SalesforceObjectsController {
  constructor(private readonly sfApi: SalesforceApiService) {}

  @Get()
  listObjects(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('search') search?: string,
    @Query('type') type?: 'all' | 'standard' | 'custom',
    @Query('sortBy') sortBy?: 'name' | 'label' | 'custom',
    @Query('sortDir') sortDir?: 'ASC' | 'DESC',
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('refresh') refresh?: string,
  ) {
    return this.sfApi.listObjects(user, search, type || 'all', {
      sortBy,
      sortDir,
      page,
      limit,
      refresh: refresh === 'true' || refresh === '1',
    });
  }

  @Get('counts')
  getObjectsCounts(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('names') names?: string,
    @Query('refresh') refresh?: string,
  ) {
    const list = String(names || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return this.sfApi.getObjectsCounts(user, list, refresh === 'true' || refresh === '1');
  }

  @Get(':apiName')
  describeObject(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('apiName') apiName: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.sfApi.describeObject(user, apiName, refresh === 'true' || refresh === '1');
  }
}

@ApiTags('Salesforce Records Explorer')
@Controller('salesforce/records')
@Roles(RoleCode.STUDENT)
@RequirePermissions('salesforce:explore')
@UseGuards(StudentSandboxParamGuard)
export class SalesforceRecordsController {
  constructor(private readonly sfApi: SalesforceApiService) {}

  @Get('counts')
  getObjectsCounts(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('names') names?: string,
    @Query('refresh') refresh?: string,
  ) {
    const list = String(names || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return this.sfApi.getObjectsCounts(user, list, refresh === 'true' || refresh === '1');
  }

  @Get(':apiName')
  queryRecords(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('apiName') apiName: string,
    @Query('search') search?: string,
    @Query('filterField') filterField?: string,
    @Query('filterValue') filterValue?: string,
    @Query('sortBy') sortBy?: string,
    @Query('sortDir') sortDir?: 'ASC' | 'DESC',
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.sfApi.queryRecords(user, apiName, {
      search,
      filterField,
      filterValue,
      sortBy,
      sortDir,
      page,
      limit,
    });
  }

  @Get(':apiName/:recordId')
  getRecordDetail(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('apiName') apiName: string,
    @Param('recordId') recordId: string,
  ) {
    return this.sfApi.getRecordDetail(user, apiName, recordId);
  }
}

@ApiTags('Salesforce Metadata & Tooling')
@Controller('salesforce/metadata')
@Roles(RoleCode.STUDENT)
@RequirePermissions('salesforce:explore')
@UseGuards(StudentSandboxParamGuard)
export class SalesforceMetadataController {
  constructor(private readonly sfApi: SalesforceApiService) {}

  @Get('apex-classes')
  apexClasses(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('object') object?: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.sfApi.getApexClasses(user, refresh === 'true' || refresh === '1', undefined, object);
  }

  @Get('apex-classes/:recordId')
  apexClassDetail(@CurrentUser() user: AuthenticatedContextUser, @Param('recordId') recordId: string) {
    return this.sfApi.getApexClassDetail(user, recordId);
  }

  @Get('apex-triggers')
  apexTriggers(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('object') object?: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.sfApi.getApexTriggers(user, refresh === 'true' || refresh === '1', undefined, object);
  }

  @Get('flows')
  flows(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('object') object?: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.sfApi.getFlows(user, refresh === 'true' || refresh === '1', undefined, object);
  }

  @Get('validation-rules')
  validationRules(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('object') object?: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.sfApi.getValidationRules(user, refresh === 'true' || refresh === '1', undefined, object);
  }

  @Get('validation-rules/:recordId')
  validationRuleDetail(@CurrentUser() user: AuthenticatedContextUser, @Param('recordId') recordId: string) {
    return this.sfApi.getValidationRuleDetail(user, recordId);
  }

  @Get('record-types')
  recordTypes(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('sobjectType') sobjectType?: string,
    @Query('object') object?: string,
    @Query('refresh') refresh?: string,
  ) {
    return this.sfApi.getRecordTypes(user, sobjectType || object, refresh === 'true' || refresh === '1');
  }

  @Get('profiles')
  profiles(@CurrentUser() user: AuthenticatedContextUser, @Query('refresh') refresh?: string) {
    return this.sfApi.getProfiles(user, refresh === 'true' || refresh === '1');
  }

  @Get('permission-sets')
  permissionSets(@CurrentUser() user: AuthenticatedContextUser, @Query('refresh') refresh?: string) {
    return this.sfApi.getPermissionSets(user, refresh === 'true' || refresh === '1');
  }

  @Get('custom-tabs')
  customTabs(@CurrentUser() user: AuthenticatedContextUser, @Query('refresh') refresh?: string) {
    return this.sfApi.getCustomTabs(user, refresh === 'true' || refresh === '1');
  }

  @Get('aura')
  aura(@CurrentUser() user: AuthenticatedContextUser, @Query('refresh') refresh?: string) {
    return this.sfApi.getAuraComponents(user, refresh === 'true' || refresh === '1');
  }

  @Get('lwc')
  lwc(@CurrentUser() user: AuthenticatedContextUser, @Query('refresh') refresh?: string) {
    return this.sfApi.getLwcComponents(user, refresh === 'true' || refresh === '1');
  }
}
