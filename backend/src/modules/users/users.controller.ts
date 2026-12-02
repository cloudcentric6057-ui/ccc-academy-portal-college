import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsEnum, IsString, MinLength } from 'class-validator';
import { RoleCode } from '@prisma/client';
import { UsersService } from './users.service';
import { Roles } from '../../common/decorators/auth.decorators';

class CreateAdminDto {
  @IsEmail()
  email!: string;

  @IsString()
  fullName!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsEnum([RoleCode.SUPER_ADMIN, RoleCode.ADMIN])
  roleCode!: RoleCode;
}

class ToggleUserDto {
  @IsBoolean()
  isActive!: boolean;
}

@ApiTags('Users (Admins)')
@Controller('users')
@Roles(RoleCode.SUPER_ADMIN)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get('admins')
  listAdmins() {
    return this.users.listAdmins();
  }

  @Post('admins')
  createAdmin(@Body() dto: CreateAdminDto) {
    return this.users.createAdmin(dto);
  }

  @Patch(':id/status')
  toggle(@Param('id') id: string, @Body() dto: ToggleUserDto) {
    return this.users.toggleActive(id, dto.isActive);
  }
}
