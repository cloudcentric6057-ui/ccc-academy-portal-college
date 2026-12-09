import { BadRequestException, Controller, Get, Patch, Post, Body, Query, Req, Res, Param } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsNotEmpty, IsOptional, IsString, Matches, MinLength } from 'class-validator';
import { Request, Response } from 'express';
import { RoleCode } from '@prisma/client';
import { AuthService } from './auth.service';
import {
  Public,
  Roles,
  CurrentUser,
  AuthenticatedContextUser,
} from '../../common/decorators/auth.decorators';
import { SESSION_COOKIE_NAME, CSRF_COOKIE_NAME } from '../../common/guards/auth.guards';
import { getClientMeta, isAllowedOrigin } from '../../common/utils/request-meta';
import {
  EmptyToUndefined,
  IsComplexPassword,
  MatchesField,
  Trim,
} from '../../common/validation/field-validators';

class AdminLoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}

class IdentifierInitiateDto {
  @IsString()
  identifier!: string;
}

class StudentPasswordLoginDto {
  @IsOptional()
  @IsString()
  identifier?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @MinLength(6)
  password!: string;
}

class StaffPasswordLoginDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Salesforce Production Username is required.' })
  salesforceProductionUsername!: string;

  @IsString()
  @IsNotEmpty({ message: 'Portal Password is required.' })
  password!: string;
}

class ChangePasswordDto {
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @IsString()
  @IsNotEmpty({ message: 'New Password is required.' })
  @IsComplexPassword()
  newPassword!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MatchesField('newPassword', { message: 'Passwords do not match.' })
  confirmNewPassword?: string;
}

class UpdateTrailheadDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Trailblazer username is required.' })
  @Matches(/^[A-Za-z0-9._-]{2,80}$/, {
    message: 'Enter only the handle after trailblazer/ (2–80 letters, numbers, dots, hyphens, or underscores).',
  })
  trailblazerUsername!: string;
}

class StaffInitiateDto {
  @IsOptional()
  @IsString()
  identifier?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsEnum(['TRAINER', 'COORDINATOR'])
  role!: 'TRAINER' | 'COORDINATOR';
}

class OAuthHandoffCompleteDto {
  @IsString()
  @IsNotEmpty({ message: 'OAuth handoff token is required.' })
  handoff!: string;
}

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  private resolveSafeFrontendOrigin(req: Request): string {
    const defaultOrigin = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').split(',')[0].trim().replace(/\/+$/, '');
    const allowedOrigins = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173')
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''));
    const isProd = this.config.get<string>('NODE_ENV') === 'production';
    const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim().replace(/\/+$/, '') : '';

    if (rawOrigin && isAllowedOrigin(rawOrigin, allowedOrigins, isProd)) {
      return rawOrigin;
    }
    return defaultOrigin;
  }

  private setAuthCookies(res: Response, rawToken: string, csrfToken: string, expiresAt: Date) {
    const isProd = this.config.get('NODE_ENV') === 'production';
    res.cookie(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      expires: expiresAt,
      path: '/',
    });
    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: false,
      secure: isProd,
      sameSite: 'lax',
      expires: expiresAt,
      path: '/',
    });
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('admin/login')
  @ApiOperation({ summary: 'Super Admin / Admin email + password authentication' })
  async adminLogin(
    @Body() dto: AdminLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.loginAdmin(dto.email, dto.password, getClientMeta(req));
    this.setAuthCookies(res, result.session.rawToken, result.session.csrfToken, result.session.expiresAt);
    return { user: result.user, csrfToken: result.session.csrfToken };
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post('student/login')
  @ApiOperation({ summary: 'Authenticate Student with registered Username/Email and Portal Password' })
  async studentPasswordLogin(
    @Body() dto: StudentPasswordLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const id = (dto.identifier || dto.email || '').trim();
    if (!id) {
      throw new BadRequestException('Student Username, Student ID, or Email is required.');
    }
    const result = await this.auth.loginStudentWithPassword(id, dto.password, {
      ...getClientMeta(req),
      expectedEmail: dto.identifier && dto.email ? dto.email : undefined,
    });
    this.setAuthCookies(res, result.session.rawToken, result.session.csrfToken, result.session.expiresAt);
    return { user: result.user, csrfToken: result.session.csrfToken };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('trainer/login')
  @ApiOperation({ summary: 'Authenticate Trainer with Salesforce Production Username and Portal Password' })
  async trainerPasswordLogin(
    @Body() dto: StaffPasswordLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.loginTrainerWithPassword(
      dto.salesforceProductionUsername,
      dto.password,
      getClientMeta(req),
    );
    this.setAuthCookies(res, result.session.rawToken, result.session.csrfToken, result.session.expiresAt);
    return { user: result.user, csrfToken: result.session.csrfToken };
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @Post('coordinator/login')
  @ApiOperation({ summary: 'Authenticate Coordinator with Salesforce Production Username and Portal Password' })
  async coordinatorPasswordLogin(
    @Body() dto: StaffPasswordLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.loginCoordinatorWithPassword(
      dto.salesforceProductionUsername,
      dto.password,
      getClientMeta(req),
    );
    this.setAuthCookies(res, result.session.rawToken, result.session.csrfToken, result.session.expiresAt);
    return { user: result.user, csrfToken: result.session.csrfToken };
  }

  @Post('change-password')
  @ApiOperation({ summary: 'Change portal password for the currently signed-in user' })
  changePassword(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
  ) {
    return this.auth.changeOwnPassword(user.userId, user.sessionId, dto, getClientMeta(req));
  }

  @Patch('trailhead')
  @ApiOperation({ summary: 'Update Trailblazer username for the currently signed-in user' })
  updateTrailhead(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() dto: UpdateTrailheadDto,
    @Req() req: Request,
  ) {
    return this.auth.updateOwnTrailblazerUsername(user.userId, dto.trailblazerUsername, getClientMeta(req));
  }

  @Post('staff/connect-production')
  @Roles(RoleCode.TRAINER, RoleCode.COLLEGE_COORDINATOR)
  @ApiOperation({ summary: 'Initiate Salesforce Production OAuth 2.0 PKCE verification for signed-in Trainer or Coordinator' })
  connectStaffProduction(@CurrentUser() user: AuthenticatedContextUser, @Req() req: Request) {
    return this.auth.initiateStaffProductionLogin(
      user.email,
      user.roleCode === RoleCode.TRAINER ? 'TRAINER' : 'COORDINATOR',
      {
        ...getClientMeta(req),
        frontendOrigin: this.resolveSafeFrontendOrigin(req),
      },
    );
  }

  @Post('student/connect-sandbox')
  @Roles(RoleCode.STUDENT)
  @ApiOperation({ summary: 'Initiate PKCE Salesforce Sandbox OAuth for currently signed-in Student' })
  connectAssignedSandbox(@CurrentUser() user: AuthenticatedContextUser, @Req() req: Request) {
    return this.auth.initiateStudentSandboxLogin(user.email, {
      ...getClientMeta(req),
      frontendOrigin: this.resolveSafeFrontendOrigin(req),
    });
  }

  @Post('student/connect-sandbox-app')
  @Roles(RoleCode.STUDENT)
  @ApiOperation({ summary: 'Verify & connect assigned Sandbox via Connected App OAuth when userinfo matches signed-in Student' })
  connectAssignedSandboxApp(@CurrentUser() user: AuthenticatedContextUser, @Req() req: Request) {
    if (!user.studentId) {
      throw new BadRequestException('Student profile not linked.');
    }
    return this.auth.connectStudentSandboxApp(user.userId, user.studentId, getClientMeta(req));
  }

  @Post('admin/connect-sandbox/:sandboxId')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  @ApiOperation({ summary: 'Initiate PKCE Salesforce Sandbox OAuth for Admin authorization on a specific Sandbox' })
  initiateAdminSandboxConnect(
    @CurrentUser() user: AuthenticatedContextUser,
    @Param('sandboxId') sandboxId: string,
    @Req() req: Request,
  ) {
    return this.auth.initiateAdminSandboxPkce(user.userId, user.roleCode, sandboxId, {
      ...getClientMeta(req),
      frontendOrigin: this.resolveSafeFrontendOrigin(req),
    });
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post('student/initiate')
  @ApiOperation({ summary: 'Initiate PKCE Salesforce Sandbox OAuth for a student by Student ID, Email, or Salesforce Username' })
  initiateStudent(@Body() dto: IdentifierInitiateDto, @Req() req: Request) {
    return this.auth.initiateStudentSandboxLogin(dto.identifier, {
      ...getClientMeta(req),
      frontendOrigin: this.resolveSafeFrontendOrigin(req),
    });
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post('trainer/initiate')
  @ApiOperation({ summary: 'Initiate PKCE Salesforce Production OAuth for a Trainer by Email, Trainer ID, or SF Username' })
  initiateTrainer(@Body() dto: IdentifierInitiateDto, @Req() req: Request) {
    return this.auth.initiateStaffProductionLogin(dto.identifier, 'TRAINER', {
      ...getClientMeta(req),
      frontendOrigin: this.resolveSafeFrontendOrigin(req),
    });
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post('coordinator/initiate')
  @ApiOperation({ summary: 'Initiate PKCE Salesforce Production OAuth for a Coordinator by Email, Coordinator ID, or SF Username' })
  initiateCoordinator(@Body() dto: IdentifierInitiateDto, @Req() req: Request) {
    return this.auth.initiateStaffProductionLogin(dto.identifier, 'COORDINATOR', {
      ...getClientMeta(req),
      frontendOrigin: this.resolveSafeFrontendOrigin(req),
    });
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post('staff/initiate')
  @ApiOperation({ summary: 'Initiate PKCE Salesforce Production OAuth for Trainer or Coordinator' })
  initiateStaff(@Body() dto: StaffInitiateDto, @Req() req: Request) {
    const id = (dto.identifier || dto.email || '').trim();
    if (!id) {
      throw new BadRequestException('Email or Trainer/Coordinator ID is required.');
    }
    return this.auth.initiateStaffProductionLogin(id, dto.role, {
      ...getClientMeta(req),
      frontendOrigin: this.resolveSafeFrontendOrigin(req),
    });
  }

  @Public()
  @Get('salesforce/callback')
  @ApiOperation({ summary: 'Salesforce OAuth 2.0 PKCE callback endpoint' })
  async salesforceCallback(
    @Query('code') code: string | undefined,
    @Query('state') state: string | undefined,
    @Query('error') error: string | undefined,
    @Query('error_description') errorDescription: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const fallbackUrl = (this.config.get<string>('FRONTEND_URL') || 'http://localhost:5173').split(',')[0].trim().replace(/\/+$/, '');
    try {
      const result = await this.auth.handleSalesforceCallback(
        { code, state, error, errorDescription },
        getClientMeta(req),
      );
      const targetOrigin = (result.frontendOrigin || fallbackUrl).replace(/\/+$/, '');
      const redirectPath = result.redirectPath || '/student/dashboard';

      if (result.session) {
        const callbackHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
          .split(',')[0]
          .trim()
          .split(':')[0]
          .toLowerCase();
        let targetHost = '';
        try {
          targetHost = new URL(targetOrigin).hostname.toLowerCase();
        } catch {
          targetHost = callbackHost;
        }

        if (targetHost && callbackHost && targetHost !== callbackHost) {
          const handoff = this.auth.createOAuthHandoffToken({
            ...result.session,
            targetOrigin,
          });
          return res.redirect(
            `${targetOrigin}/auth/oauth-complete?handoff=${encodeURIComponent(handoff)}&next=${encodeURIComponent(redirectPath)}`,
          );
        }

        this.setAuthCookies(res, result.session.rawToken, result.session.csrfToken, result.session.expiresAt);
      }
      return res.redirect(`${targetOrigin}${redirectPath}`);
    } catch (err: any) {
      const msg = encodeURIComponent(err?.message || 'Salesforce authentication failed.');
      return res.redirect(`${fallbackUrl}/login?oauth_error=${msg}`);
    }
  }

  @Public()
  @Post('oauth/complete')
  @ApiOperation({ summary: 'Complete cross-host OAuth handoff and set session cookies on the active origin' })
  async completeOAuthHandoff(
    @Body() dto: OAuthHandoffCompleteDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const rawOrigin = typeof req.headers.origin === 'string' ? req.headers.origin.trim().replace(/\/+$/, '') : undefined;
    const session = await this.auth.consumeOAuthHandoffToken(dto.handoff, rawOrigin);
    this.setAuthCookies(res, session.rawToken, session.csrfToken, session.expiresAt);
    return { ok: true, csrfToken: session.csrfToken };
  }

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated portal user, role, permissions, and assigned Sandbox summary' })
  async me(@CurrentUser() user: AuthenticatedContextUser) {
    const profile = await this.auth.getSessionProfile(user.userId);
    return {
      ...profile,
      permissions: user.permissions,
      csrfToken: user.csrfToken,
      verifiedOrgId: user.verifiedOrgId,
    };
  }

  @Post('logout')
  async logout(
    @CurrentUser() user: AuthenticatedContextUser,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.auth.logoutSession(user.sessionId, user.userId, getClientMeta(req));
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.clearCookie(CSRF_COOKIE_NAME, { path: '/' });
    return { ok: true };
  }

  @Post('sessions/:userId/revoke')
  @Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
  revokeSessions(@Param('userId') targetUserId: string, @CurrentUser('userId') actorUserId: string) {
    return this.auth.revokeUserSessions(targetUserId, actorUserId);
  }
}
