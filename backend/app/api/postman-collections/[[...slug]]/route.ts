import { RoleCode } from '@prisma/client';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { createModuleRouter } from '@/lib/router';
import { validateDto } from '@/lib/validation';
import { getServices } from '@/repositories/container';
import { EmptyToUndefined, Trim } from '@/validators/field-validators';

class ImportPostmanDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Target Salesforce Org / Sandbox.' })
  salesforceOrgId!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  notes?: string;
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const { OPTIONS, GET, POST, PUT, PATCH, DELETE } = createModuleRouter(
  'postman-collections',
  [
    {
      method: 'GET',
      path: '/',
      permissions: ['postman:read'],
      handler: async ({ query }) => {
        const { postmanCollections } = getServices();
        return postmanCollections.list(query.salesforceOrgId);
      },
    },
    {
      method: 'POST',
      path: '/import',
      permissions: ['postman:write'],
      multipart: true,
      handler: async ({ file, body, user, meta }) => {
        const dto = await validateDto(ImportPostmanDto, body);
        const { postmanCollections } = getServices();
        return postmanCollections.importCollection(
          dto.salesforceOrgId,
          file as any,
          dto.notes,
          user.userId,
          meta,
        );
      },
    },
    {
      method: 'GET',
      path: '/:id',
      permissions: ['postman:read'],
      handler: async ({ params }) => {
        const { postmanCollections } = getServices();
        return postmanCollections.findOne(params.id);
      },
    },
    {
      method: 'DELETE',
      path: '/:id',
      permissions: ['postman:write'],
      handler: async ({ params }) => {
        const { postmanCollections } = getServices();
        return postmanCollections.deleteCollection(params.id);
      },
    },
  ],
  { defaultRoles: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN] },
);
