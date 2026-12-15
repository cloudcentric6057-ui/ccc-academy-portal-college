import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RoleCode } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Request } from 'express';
import { CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { InquiriesService, VALID_INQUIRY_STATUSES } from './inquiries.service';

class CreatePublicInquiryDto {
  @IsString()
  @IsNotEmpty({ message: 'Full Name is required.' })
  @MinLength(2, { message: 'Full Name must be at least 2 characters.' })
  @MaxLength(120)
  fullName!: string;

  @IsEmail({}, { message: 'Please provide a valid email address.' })
  @MaxLength(180)
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsString()
  @IsNotEmpty({ message: 'College / Company Name is required.' })
  @MaxLength(180)
  organization!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsString()
  @IsNotEmpty({ message: 'Inquiry Type is required.' })
  @MaxLength(80)
  inquiryType!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  organizationType?: string;

  @IsString()
  @IsNotEmpty({ message: 'Interested Programme is required.' })
  @MaxLength(120)
  interestedProgramme!: string;

  @IsString()
  @IsNotEmpty({ message: 'Preferred Technology Track is required.' })
  @MaxLength(120)
  preferredTrack!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;

  @IsOptional()
  @IsString()
  @MaxLength(512)
  captchaToken?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  captchaAnswer?: string;
}

class UpdateInquiryStatusDto {
  @IsString()
  @IsIn(VALID_INQUIRY_STATUSES)
  submissionStatus!: string;
}

class UpdateInquirySecuritySettingsDto {
  @IsBoolean()
  ipPreventionEnabled!: boolean;

  @IsInt()
  @Min(1)
  @Max(10080)
  restrictionMinutes!: number;

  @IsInt()
  @Min(1)
  @Max(100)
  maxSubmissionsPerIp!: number;

  @IsBoolean()
  emailPreventionEnabled!: boolean;

  @IsBoolean()
  captchaEnabled!: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  trustedIps?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  trustedProxies?: string[];
}

@ApiTags('Public Inquiries')
@Controller('public/inquiries')
export class InquiriesController {
  constructor(private readonly inquiries: InquiriesService) {}

  @Public()
  @Get('security-policy')
  @ApiOperation({ summary: 'Get inquiry security policy (CAPTCHA requirement & challenge)' })
  securityPolicy() {
    return this.inquiries.getPublicSecurityPolicy();
  }

  @Public()
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @Post()
  @ApiOperation({ summary: 'Submit academy inquiry with server-side IP capture & duplicate guard' })
  async submit(@Body() dto: CreatePublicInquiryDto, @Req() req: Request) {
    const resolved = await this.inquiries.resolveRequestMeta(req);
    return this.inquiries.create(dto, resolved);
  }
}

@ApiTags('Admin Inquiries')
@Controller('inquiries')
@Roles(RoleCode.SUPER_ADMIN, RoleCode.ADMIN)
export class AdminInquiriesController {
  constructor(private readonly inquiries: InquiriesService) {}

  @Get('security-settings')
  @ApiOperation({ summary: 'Get inquiry IP prevention & CAPTCHA settings' })
  getSecuritySettings() {
    return this.inquiries.getSecuritySettings();
  }

  @Put('security-settings')
  @ApiOperation({ summary: 'Update inquiry IP prevention, trusted IPs, & CAPTCHA settings' })
  async updateSecuritySettings(
    @Body() dto: UpdateInquirySecuritySettingsDto,
    @CurrentUser('userId') userId: string,
    @Req() req: Request,
  ) {
    const resolved = await this.inquiries.resolveRequestMeta(req);
    return this.inquiries.updateSecuritySettings(dto, userId, {
      ipAddress: resolved.ipAddress,
      userAgent: resolved.userAgent,
    });
  }

  @Get()
  @ApiOperation({ summary: 'List stored homepage inquiries for Admin dashboard' })
  list(
    @Query('search') search?: string,
    @Query('inquiryType') inquiryType?: string,
    @Query('preferredTrack') preferredTrack?: string,
    @Query('submissionStatus') submissionStatus?: string,
    @Query('ipAddress') ipAddress?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.inquiries.findAll({
      search,
      inquiryType,
      preferredTrack,
      submissionStatus,
      ipAddress,
      dateFrom,
      dateTo,
      page,
      limit,
    });
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update inquiry submission status' })
  updateStatus(@Param('id') id: string, @Body() dto: UpdateInquiryStatusDto) {
    return this.inquiries.updateStatus(id, dto.submissionStatus);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an inquiry entry' })
  remove(@Param('id') id: string) {
    return this.inquiries.remove(id);
  }
}
