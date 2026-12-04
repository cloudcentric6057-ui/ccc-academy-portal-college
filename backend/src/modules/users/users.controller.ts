import { Controller, Get, Post, Patch, Param, Body } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { RoleCode } from '@prisma/client';
import { UsersService } from './users.service';
import { Roles } from '../../common/decorators/auth.decorators';
import { IsStrongPassword, IsValidPersonName, Trim } from '../../common/validation/field-validators';

class CreateAdminDto {
  @Trim()
  @IsNotEmpty({ message: 'Email Address is required.' })
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Full Name is required.' })
  @IsValidPersonName({ message: 'Please enter a valid Full Name (e.g. Rahul Sharma).' })
  fullName!: string;

  @IsString()
  @IsNotEmpty({ message: 'Password is required.' })
  @IsStrongPassword()
  password!: string;

  @IsEnum([RoleCode.SUPER_ADMIN, RoleCode.ADMIN], { message: 'Please select a valid Administrator role.' })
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
