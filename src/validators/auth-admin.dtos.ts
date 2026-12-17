import 'reflect-metadata';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { RoleCode } from '@prisma/client';
import {
  EmptyToUndefined,
  IsComplexPassword,
  IsStrongPassword,
  IsValidPersonName,
  MatchesField,
  Trim,
} from './field-validators';
import { VALID_INQUIRY_STATUSES } from '../services/inquiries.service';

export class AdminLoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}

export class IdentifierInitiateDto {
  @IsString()
  identifier!: string;
}

export class StudentPasswordLoginDto {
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

export class StaffPasswordLoginDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Salesforce Production Username is required.' })
  salesforceProductionUsername!: string;

  @IsString()
  @IsNotEmpty({ message: 'Portal Password is required.' })
  password!: string;
}

export class ChangePasswordDto {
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

export class UpdateTrailheadDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Trailblazer username is required.' })
  @Matches(/^[A-Za-z0-9._-]{2,80}$/, {
    message:
      'Enter only the handle after trailblazer/ (2–80 letters, numbers, dots, hyphens, or underscores).',
  })
  trailblazerUsername!: string;
}

export class StaffInitiateDto {
  @IsOptional()
  @IsString()
  identifier?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsEnum(['TRAINER', 'COORDINATOR'])
  role!: 'TRAINER' | 'COORDINATOR';
}

export class OAuthHandoffCompleteDto {
  @IsString()
  @IsNotEmpty({ message: 'OAuth handoff token is required.' })
  handoff!: string;
}

export class CreateAdminDto {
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

  @IsEnum([RoleCode.SUPER_ADMIN, RoleCode.ADMIN], {
    message: 'Please select a valid Administrator role.',
  })
  roleCode!: RoleCode;
}

export class ToggleUserDto {
  @IsBoolean()
  isActive!: boolean;
}

export class UpdateSettingDto {
  @IsObject()
  value!: Record<string, any>;

  @IsOptional()
  @IsString()
  description?: string;
}

export class CreatePublicInquiryDto {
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

export class UpdateInquiryStatusDto {
  @IsString()
  @IsIn(VALID_INQUIRY_STATUSES)
  submissionStatus!: string;
}

export class UpdateInquirySecuritySettingsDto {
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
