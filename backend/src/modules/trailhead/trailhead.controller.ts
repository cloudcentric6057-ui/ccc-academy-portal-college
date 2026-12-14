import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { IsObject, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { Roles, CurrentUser, AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { StudentSandboxParamGuard } from '../../common/guards/auth.guards';
import { getClientMeta } from '../../common/utils/request-meta';
import { TrailheadProfileService } from './trailhead-profile.service';
import { AuthorizedTrailheadImportPayload, TrailheadSyncService } from './trailhead-sync.service';
import { TrailheadCertificationService } from './trailhead-certification.service';

class ConnectTrailheadDto {
  @IsOptional()
  @IsString()
  input?: string;

  @IsOptional()
  @IsString()
  trailblazerUsername?: string;

  @IsOptional()
  @IsString()
  profileUrl?: string;
}

class UpdateTrailheadProfileDto {
  @IsOptional()
  @IsString()
  trailblazerUsername?: string;

  @IsOptional()
  @IsString()
  profileVisibility?: string;

  @IsOptional()
  @IsString()
  profileImageUrl?: string;

  @IsOptional()
  @IsString()
  agentblazerStatus?: string;
}

class SyncTrailheadDto {
  @IsOptional()
  @IsObject()
  exportData?: AuthorizedTrailheadImportPayload;
}

@ApiTags('Student Trailhead')
@Controller('student/trailhead')
export class TrailheadController {
  constructor(
    private readonly profileService: TrailheadProfileService,
    private readonly syncService: TrailheadSyncService,
    private readonly certService: TrailheadCertificationService,
  ) {}

  @Post('connect')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  connect(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() dto: ConnectTrailheadDto,
    @Req() req: Request,
  ) {
    const raw = dto.input || dto.profileUrl || dto.trailblazerUsername || '';
    return this.profileService.connectAccount(user, raw, getClientMeta(req));
  }

  @Post('verify')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  verify(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() dto: ConnectTrailheadDto,
  ) {
    const raw = dto.input || dto.profileUrl || dto.trailblazerUsername || '';
    return this.profileService.verifyInput(user, raw);
  }

  @Get('profile')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getProfile(@CurrentUser() user: AuthenticatedContextUser) {
    return this.profileService.getFullProfile(user);
  }

  @Put('profile')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  updateProfile(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() dto: UpdateTrailheadProfileDto,
    @Req() req: Request,
  ) {
    return this.profileService.updateProfile(user, dto, getClientMeta(req));
  }

  @Delete('profile')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  disconnectProfile(
    @CurrentUser() user: AuthenticatedContextUser,
    @Req() req: Request,
  ) {
    return this.profileService.disconnectAccount(user, getClientMeta(req));
  }

  @Post('sync')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  sync(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() dto: SyncTrailheadDto,
    @Req() req: Request,
  ) {
    return this.syncService.syncTrailheadData(user, dto?.exportData, getClientMeta(req));
  }

  @Get('sync-status')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getSyncStatus(@CurrentUser() user: AuthenticatedContextUser) {
    return this.syncService.getSyncStatus(user);
  }

  @Get('statistics')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getStatistics(@CurrentUser() user: AuthenticatedContextUser) {
    return this.certService.getStatistics(user);
  }

  @Get('badges')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getBadges(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('category') category?: string,
    @Query('search') search?: string,
  ) {
    return this.certService.getBadges(user, { category, search });
  }

  @Get('superbadges')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getSuperbadges(
    @CurrentUser() user: AuthenticatedContextUser,
    @Query('search') search?: string,
  ) {
    return this.certService.getBadges(user, { search, superbadgesOnly: true });
  }

  @Get('certifications')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getCertifications(@CurrentUser() user: AuthenticatedContextUser) {
    return this.certService.getCertifications(user);
  }

  @Get('skills')
  @Roles(RoleCode.STUDENT)
  @UseGuards(StudentSandboxParamGuard)
  getSkills(@CurrentUser() user: AuthenticatedContextUser) {
    return this.certService.getSkills(user);
  }

  @Patch('admin/students/:studentId')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  adminMapStudentTrailhead(
    @Param('studentId') studentId: string,
    @CurrentUser() admin: AuthenticatedContextUser,
    @Body() dto: ConnectTrailheadDto,
    @Req() req: Request,
  ) {
    const raw = dto.input || dto.profileUrl || dto.trailblazerUsername || '';
    return this.profileService.adminConnectAccount(studentId, raw, admin.userId, getClientMeta(req));
  }
}
