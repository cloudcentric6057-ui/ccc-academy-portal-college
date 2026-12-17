import { RoleCode } from '@prisma/client';
import { createModuleRouter } from '@/lib/router';
import { getServices } from '@/repositories/container';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'salesforce',
  [
    {
      method: 'GET',
      path: '/status',
      permissions: ['salesforce:explore'],
      handler: async ({ user }) => {
        const { sfVerification } = getServices();
        if (sfVerification && user.studentId) {
          return sfVerification.resolveForStudent(user.studentId);
        }
        return { verified: false, status: 'NOT_CONNECTED', statusLabel: 'Not Connected' };
      },
    },
    {
      method: 'POST',
      path: '/auto-renew',
      permissions: ['salesforce:explore'],
      handler: async ({ user }) => {
        const { sfOAuth, sfVerification } = getServices();
        if (!user.studentId) {
          return { renewed: false, verified: false, status: 'NOT_CONNECTED' };
        }
        const tokenResult = await sfOAuth.ensureStudentAccessToken(user.studentId, { forceRenew: true });
        const verification = await sfVerification.resolveForStudent(user.studentId);
        return {
          renewed: tokenResult.renewed,
          method: tokenResult.method,
          expiresAt: tokenResult.expiresAt,
          verification,
        };
      },
    },
    {
      method: 'GET',
      path: '/overview',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getSandboxMetadataOverview(
          user,
          query.refresh === 'true' || query.refresh === '1',
        );
      },
    },
    {
      method: 'POST',
      path: '/sync',
      permissions: ['salesforce:explore'],
      handler: async ({ user }) => {
        const { sfApi } = getServices();
        return sfApi.getSandboxMetadataOverview(user, true);
      },
    },
    {
      method: 'GET',
      path: '/objects',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.listObjects(
          user,
          query.search,
          (query.type as 'all' | 'standard' | 'custom') || 'all',
          {
            sortBy: query.sortBy as 'name' | 'label' | 'custom' | undefined,
            sortDir: query.sortDir as 'ASC' | 'DESC' | undefined,
            page: query.page ? Number(query.page) : undefined,
            limit: query.limit ? Number(query.limit) : undefined,
            refresh: query.refresh === 'true' || query.refresh === '1',
          },
        );
      },
    },
    {
      method: 'GET',
      path: '/objects/counts',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        const list = String(query.names || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        return sfApi.getObjectsCounts(
          user,
          list,
          query.refresh === 'true' || query.refresh === '1',
        );
      },
    },
    {
      method: 'GET',
      path: '/objects/:apiName',
      permissions: ['salesforce:explore'],
      handler: async ({ user, params, query }) => {
        const { sfApi } = getServices();
        return sfApi.describeObject(
          user,
          params.apiName,
          query.refresh === 'true' || query.refresh === '1',
        );
      },
    },
    {
      method: 'GET',
      path: '/records/counts',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        const list = String(query.names || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        return sfApi.getObjectsCounts(
          user,
          list,
          query.refresh === 'true' || query.refresh === '1',
        );
      },
    },
    {
      method: 'GET',
      path: '/records/:apiName/:recordId',
      permissions: ['salesforce:explore'],
      handler: async ({ user, params }) => {
        const { sfApi } = getServices();
        return sfApi.getRecordDetail(user, params.apiName, params.recordId);
      },
    },
    {
      method: 'GET',
      path: '/records/:apiName',
      permissions: ['salesforce:explore'],
      handler: async ({ user, params, query }) => {
        const { sfApi } = getServices();
        return sfApi.queryRecords(user, params.apiName, {
          search: query.search,
          filterField: query.filterField,
          filterValue: query.filterValue,
          sortBy: query.sortBy,
          sortDir: query.sortDir as 'ASC' | 'DESC' | undefined,
          page: query.page ? Number(query.page) : undefined,
          limit: query.limit ? Number(query.limit) : undefined,
        });
      },
    },
    {
      method: 'GET',
      path: '/metadata/apex-classes/:recordId',
      permissions: ['salesforce:explore'],
      handler: async ({ user, params }) => {
        const { sfApi } = getServices();
        return sfApi.getApexClassDetail(user, params.recordId);
      },
    },
    {
      method: 'GET',
      path: '/metadata/apex-classes',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getApexClasses(
          user,
          query.refresh === 'true' || query.refresh === '1',
          undefined,
          query.object,
        );
      },
    },
    {
      method: 'GET',
      path: '/metadata/apex-triggers',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getApexTriggers(
          user,
          query.refresh === 'true' || query.refresh === '1',
          undefined,
          query.object,
        );
      },
    },
    {
      method: 'GET',
      path: '/metadata/flows',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getFlows(
          user,
          query.refresh === 'true' || query.refresh === '1',
          undefined,
          query.object,
        );
      },
    },
    {
      method: 'GET',
      path: '/metadata/validation-rules/:recordId',
      permissions: ['salesforce:explore'],
      handler: async ({ user, params }) => {
        const { sfApi } = getServices();
        return sfApi.getValidationRuleDetail(user, params.recordId);
      },
    },
    {
      method: 'GET',
      path: '/metadata/validation-rules',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getValidationRules(
          user,
          query.refresh === 'true' || query.refresh === '1',
          undefined,
          query.object,
        );
      },
    },
    {
      method: 'GET',
      path: '/metadata/record-types',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getRecordTypes(
          user,
          query.sobjectType || query.object,
          query.refresh === 'true' || query.refresh === '1',
        );
      },
    },
    {
      method: 'GET',
      path: '/metadata/profiles',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getProfiles(user, query.refresh === 'true' || query.refresh === '1');
      },
    },
    {
      method: 'GET',
      path: '/metadata/permission-sets',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getPermissionSets(user, query.refresh === 'true' || query.refresh === '1');
      },
    },
    {
      method: 'GET',
      path: '/metadata/custom-tabs',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getCustomTabs(user, query.refresh === 'true' || query.refresh === '1');
      },
    },
    {
      method: 'GET',
      path: '/metadata/aura',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getAuraComponents(user, query.refresh === 'true' || query.refresh === '1');
      },
    },
    {
      method: 'GET',
      path: '/metadata/lwc',
      permissions: ['salesforce:explore'],
      handler: async ({ user, query }) => {
        const { sfApi } = getServices();
        return sfApi.getLwcComponents(user, query.refresh === 'true' || query.refresh === '1');
      },
    },
  ],
  {
    defaultRoles: [RoleCode.STUDENT],
    defaultSandboxGuard: true,
  },
);
