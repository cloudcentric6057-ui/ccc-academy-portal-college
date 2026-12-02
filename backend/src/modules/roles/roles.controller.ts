import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { RolesService } from './roles.service';
import { Roles } from '../../common/decorators/auth.decorators';

@ApiTags('Roles & Permissions')
@Controller('roles')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  listRoles() {
    return this.roles.listRoles();
  }

  @Get('permissions')
  listPermissions() {
    return this.roles.listPermissions();
  }
}
