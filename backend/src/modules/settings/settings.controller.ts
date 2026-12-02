import { Controller, Get, Put, Param, Body, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import { RoleCode } from '@prisma/client';
import { SettingsService } from './settings.service';
import { Roles, RequirePermissions, CurrentUser } from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';

class UpdateSettingDto {
  @IsObject()
  value!: Record<string, any>;

  @IsOptional()
  @IsString()
  description?: string;
}

@ApiTags('System Settings')
@Controller('settings')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @RequirePermissions('settings:manage')
  list() {
    return this.settings.listAll();
  }

  @Put(':key')
  @Roles(RoleCode.SUPER_ADMIN)
  @RequirePermissions('settings:manage')
  update(
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    return this.settings.upsert(key, dto.value, dto.description, userId, getClientMeta(req));
  }
}
