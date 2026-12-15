import { Body, Controller, Get, Put, Req } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RoleCode } from '@prisma/client';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { Request } from 'express';
import {
  AuthenticatedContextUser,
  CurrentUser,
  Roles,
} from '../../common/decorators/auth.decorators';
import { getClientMeta } from '../../common/utils/request-meta';
import { CoordinatorProfileService } from './coordinator-profile.service';

class CoordinatorChangePasswordDto {
  @IsOptional()
  @IsString()
  currentPassword?: string;

  @IsString()
  @IsNotEmpty({ message: 'New password is required.' })
  newPassword!: string;

  @IsString()
  @IsNotEmpty({ message: 'Confirm new password is required.' })
  confirmNewPassword!: string;
}

@ApiTags('Coordinator Profile')
@Controller('coordinator/profile')
@Roles(RoleCode.COLLEGE_COORDINATOR)
export class CoordinatorProfileController {
  constructor(private readonly profileService: CoordinatorProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Get authenticated Coordinator profile details' })
  getProfile(@CurrentUser() user: AuthenticatedContextUser) {
    return this.profileService.getProfile(user);
  }

  @Put('password')
  @ApiOperation({ summary: 'Change portal password for authenticated Coordinator' })
  changePassword(
    @CurrentUser() user: AuthenticatedContextUser,
    @Body() dto: CoordinatorChangePasswordDto,
    @Req() req: Request,
  ) {
    return this.profileService.changePassword(user, dto, getClientMeta(req));
  }
}
