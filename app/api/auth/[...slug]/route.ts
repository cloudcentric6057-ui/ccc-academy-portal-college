import { NextResponse } from 'next/server';
import { RoleCode } from '@prisma/client';
import { getPrimaryFrontendUrl } from '@/lib/env';
import { BadRequestException } from '@/lib/errors';
import {
  applyAuthCookies,
  clearAuthCookies,
  jsonResponse,
  redirectResponse,
  resolveSafeFrontendOrigin,
} from '@/lib/http';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';
import {
  AdminLoginDto,
  ChangePasswordDto,
  IdentifierInitiateDto,
  OAuthHandoffCompleteDto,
  StaffInitiateDto,
  StaffPasswordLoginDto,
  StudentPasswordLoginDto,
  UpdateTrailheadDto,
} from '@/validators/auth-admin.dtos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter('auth', [
  {
    method: 'POST',
    path: '/admin/login',
    public: true,
    rateLimit: { limit: 10, ttlMs: 60_000 },
    dto: AdminLoginDto,
    handler: async ({ req, body, meta }) => {
      const { auth } = getServices();
      const result = await auth.loginAdmin(body.email, body.password, meta);
      const res = jsonResponse(req, {
        user: result.user,
        csrfToken: result.session.csrfToken,
      });
      applyAuthCookies(res, result.session.rawToken, result.session.csrfToken, result.session.expiresAt);
      return res;
    },
  },
  {
    method: 'POST',
    path: '/student/login',
    public: true,
    rateLimit: { limit: 15, ttlMs: 60_000 },
    dto: StudentPasswordLoginDto,
    handler: async ({ req, body, meta }) => {
      const id = (body.identifier || body.email || '').trim();
      if (!id) {
        throw new BadRequestException('Student Username, Student ID, or Email is required.');
      }
      const { auth } = getServices();
      const result = await auth.loginStudentWithPassword(id, body.password, {
        ...meta,
        expectedEmail: body.identifier && body.email ? body.email : undefined,
      });
      const res = jsonResponse(req, {
        user: result.user,
        csrfToken: result.session.csrfToken,
      });
      applyAuthCookies(res, result.session.rawToken, result.session.csrfToken, result.session.expiresAt);
      return res;
    },
  },
  {
    method: 'POST',
    path: '/trainer/login',
    public: true,
    rateLimit: { limit: 10, ttlMs: 60_000 },
    dto: StaffPasswordLoginDto,
    handler: async ({ req, body, meta }) => {
      const { auth } = getServices();
      const result = await auth.loginTrainerWithPassword(
        body.salesforceProductionUsername,
        body.password,
        meta,
      );
      const res = jsonResponse(req, {
        user: result.user,
        csrfToken: result.session.csrfToken,
      });
      applyAuthCookies(res, result.session.rawToken, result.session.csrfToken, result.session.expiresAt);
      return res;
    },
  },
  {
    method: 'POST',
    path: '/coordinator/login',
    public: true,
    rateLimit: { limit: 10, ttlMs: 60_000 },
    dto: StaffPasswordLoginDto,
    handler: async ({ req, body, meta }) => {
      const { auth } = getServices();
      const result = await auth.loginCoordinatorWithPassword(
        body.salesforceProductionUsername,
        body.password,
        meta,
      );
      const res = jsonResponse(req, {
        user: result.user,
        csrfToken: result.session.csrfToken,
      });
      applyAuthCookies(res, result.session.rawToken, result.session.csrfToken, result.session.expiresAt);
      return res;
    },
  },
  {
    method: 'POST',
    path: '/change-password',
    dto: ChangePasswordDto,
    handler: async ({ user, body, meta }) => {
      const { auth } = getServices();
      return auth.changeOwnPassword(user.userId, user.sessionId, body, meta);
    },
  },
  {
    method: 'PATCH',
    path: '/trailhead',
    dto: UpdateTrailheadDto,
    handler: async ({ user, body, meta }) => {
      const { auth } = getServices();
      return auth.updateOwnTrailblazerUsername(user.userId, body.trailblazerUsername, meta);
    },
  },
  {
    method: 'POST',
    path: '/staff/connect-production',
    roles: [RoleCode.TRAINER, RoleCode.COLLEGE_COORDINATOR],
    handler: async ({ req, user, meta }) => {
      const { auth } = getServices();
      return auth.initiateStaffProductionLogin(
        user.email,
        user.roleCode === RoleCode.TRAINER ? 'TRAINER' : 'COORDINATOR',
        {
          ...meta,
          frontendOrigin: resolveSafeFrontendOrigin(req),
        },
      );
    },
  },
  {
    method: 'POST',
    path: '/student/connect-sandbox',
    roles: [RoleCode.STUDENT],
    handler: async ({ req, user, meta }) => {
      const { auth } = getServices();
      return auth.initiateStudentSandboxLogin(user.email, {
        ...meta,
        frontendOrigin: resolveSafeFrontendOrigin(req),
      });
    },
  },
  {
    method: 'POST',
    path: '/student/connect-sandbox-app',
    roles: [RoleCode.STUDENT],
    handler: async ({ user, meta }) => {
      if (!user.studentId) {
        throw new BadRequestException('Student profile not linked.');
      }
      const { auth } = getServices();
      return auth.connectStudentSandboxApp(user.userId, user.studentId, meta);
    },
  },
  {
    method: 'POST',
    path: '/admin/connect-sandbox/:sandboxId',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    handler: async ({ req, user, params, meta }) => {
      const { auth } = getServices();
      return auth.initiateAdminSandboxPkce(user.userId, user.roleCode, params.sandboxId, {
        ...meta,
        frontendOrigin: resolveSafeFrontendOrigin(req),
      });
    },
  },
  {
    method: 'POST',
    path: '/student/initiate',
    public: true,
    rateLimit: { limit: 15, ttlMs: 60_000 },
    dto: IdentifierInitiateDto,
    handler: async ({ req, body, meta }) => {
      const { auth } = getServices();
      return auth.initiateStudentSandboxLogin(body.identifier, {
        ...meta,
        frontendOrigin: resolveSafeFrontendOrigin(req),
      });
    },
  },
  {
    method: 'POST',
    path: '/trainer/initiate',
    public: true,
    rateLimit: { limit: 15, ttlMs: 60_000 },
    dto: IdentifierInitiateDto,
    handler: async ({ req, body, meta }) => {
      const { auth } = getServices();
      return auth.initiateStaffProductionLogin(body.identifier, 'TRAINER', {
        ...meta,
        frontendOrigin: resolveSafeFrontendOrigin(req),
      });
    },
  },
  {
    method: 'POST',
    path: '/coordinator/initiate',
    public: true,
    rateLimit: { limit: 15, ttlMs: 60_000 },
    dto: IdentifierInitiateDto,
    handler: async ({ req, body, meta }) => {
      const { auth } = getServices();
      return auth.initiateStaffProductionLogin(body.identifier, 'COORDINATOR', {
        ...meta,
        frontendOrigin: resolveSafeFrontendOrigin(req),
      });
    },
  },
  {
    method: 'POST',
    path: '/staff/initiate',
    public: true,
    rateLimit: { limit: 15, ttlMs: 60_000 },
    dto: StaffInitiateDto,
    handler: async ({ req, body, meta }) => {
      const id = (body.identifier || body.email || '').trim();
      if (!id) {
        throw new BadRequestException('Email or Trainer/Coordinator ID is required.');
      }
      const { auth } = getServices();
      return auth.initiateStaffProductionLogin(id, body.role, {
        ...meta,
        frontendOrigin: resolveSafeFrontendOrigin(req),
      });
    },
  },
  {
    method: 'GET',
    path: '/salesforce/callback',
    public: true,
    handler: async ({ req, query, meta }) => {
      const fallbackUrl = getPrimaryFrontendUrl();
      const { auth } = getServices();
      try {
        const result = await auth.handleSalesforceCallback(
          {
            code: query.code,
            state: query.state,
            error: query.error,
            errorDescription: query.error_description,
          },
          meta,
        );
        const targetOrigin = (result.frontendOrigin || fallbackUrl).replace(/\/+$/, '');
        const redirectPath = result.redirectPath || '/student/dashboard';

        if (result.session) {
          const callbackHost = String(
            req.headers.get('x-forwarded-host') || req.headers.get('host') || '',
          )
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
            const handoff = auth.createOAuthHandoffToken({
              ...result.session,
              targetOrigin,
            });
            return redirectResponse(
              req,
              `${targetOrigin}/auth/oauth-complete?handoff=${encodeURIComponent(handoff)}&next=${encodeURIComponent(redirectPath)}`,
            );
          }

          const res = NextResponse.redirect(`${targetOrigin}${redirectPath}`, { status: 302 });
          applyAuthCookies(
            res,
            result.session.rawToken,
            result.session.csrfToken,
            result.session.expiresAt,
          );
          return res;
        }
        return redirectResponse(req, `${targetOrigin}${redirectPath}`);
      } catch (err: any) {
        const msg = encodeURIComponent(err?.message || 'Salesforce authentication failed.');
        return redirectResponse(req, `${fallbackUrl}/login?oauth_error=${msg}`);
      }
    },
  },
  {
    method: 'POST',
    path: '/oauth/complete',
    public: true,
    dto: OAuthHandoffCompleteDto,
    handler: async ({ req, body }) => {
      const rawOrigin = (req.headers.get('origin') || '').trim().replace(/\/+$/, '') || undefined;
      const { auth } = getServices();
      const session = await auth.consumeOAuthHandoffToken(body.handoff, rawOrigin);
      const res = jsonResponse(req, { ok: true, csrfToken: session.csrfToken });
      applyAuthCookies(res, session.rawToken, session.csrfToken, session.expiresAt);
      return res;
    },
  },
  {
    method: 'GET',
    path: '/me',
    handler: async ({ user }) => {
      const { auth } = getServices();
      const profile = await auth.getSessionProfile(user.userId);
      return {
        ...profile,
        permissions: user.permissions,
        csrfToken: user.csrfToken,
        verifiedOrgId: user.verifiedOrgId,
      };
    },
  },
  {
    method: 'POST',
    path: '/logout',
    handler: async ({ req, user, meta }) => {
      const { auth } = getServices();
      await auth.logoutSession(user.sessionId, user.userId, meta);
      const res = jsonResponse(req, { ok: true });
      clearAuthCookies(res);
      return res;
    },
  },
  {
    method: 'POST',
    path: '/sessions/:userId/revoke',
    roles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN],
    handler: async ({ params, user }) => {
      const { auth } = getServices();
      return auth.revokeUserSessions(params.userId, user.userId);
    },
  },
]);
