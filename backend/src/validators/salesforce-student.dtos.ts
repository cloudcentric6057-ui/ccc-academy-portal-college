import 'reflect-metadata';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { OrgKind, RecordStatus, SandboxType } from '@prisma/client';
import {
  API_VERSION_REGEX,
  EmptyToNull,
  EmptyToUndefined,
  IsSalesforceOrgId,
  IsSalesforceUserId,
  IsStrongPassword,
  IsValidCode,
  IsValidPersonName,
  IsValidPhone,
  IsValidWebUrl,
  Trim,
} from './field-validators';
import type { AuthorizedTrailheadImportPayload } from '../services/trailhead-sync.service';

export class CreateStudentDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Student ID is required.' })
  @IsValidCode({ message: 'Student ID must be 2–32 alphanumeric characters (e.g. STU1001).' })
  studentId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Student Name is required.' })
  @IsValidPersonName({ message: 'Please enter a valid Student Name (e.g. Rahul Sharma).' })
  fullName!: string;

  @Trim()
  @IsNotEmpty({ message: 'Email Address is required.' })
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Mobile Number is required.' })
  @IsValidPhone({ message: 'Please enter a valid mobile number (e.g. +91 9876543210).' })
  mobileNumber!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  collegeId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  courseId?: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Batch.' })
  batchId!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  assignedSandboxId?: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Salesforce Username is required.' })
  salesforceUsername!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsEmail({}, { message: 'Please enter a valid Salesforce email address.' })
  salesforceEmail?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsSalesforceUserId()
  salesforceUserId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  trailblazerUsername?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsDateString({}, { message: 'Please enter a valid Enrollment Date.' })
  enrollmentDate?: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @EmptyToUndefined()
  @IsStrongPassword()
  portalPassword?: string;
}

export class UpdateStudentDto {
  @IsOptional()
  @EmptyToUndefined()
  @IsValidCode({ message: 'Student ID must be 2–32 alphanumeric characters.' })
  studentId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Student Name cannot be empty.' })
  @IsValidPersonName({ message: 'Please enter a valid Student Name (e.g. Rahul Sharma).' })
  fullName?: string;

  @IsOptional()
  @Trim()
  @IsNotEmpty({ message: 'Email Address cannot be empty.' })
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Mobile Number cannot be empty.' })
  @IsValidPhone({ message: 'Please enter a valid mobile number (e.g. +91 9876543210).' })
  mobileNumber?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
  collegeId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  courseId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Batch.' })
  batchId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  assignedSandboxId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Salesforce Username cannot be empty.' })
  salesforceUsername?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsEmail({}, { message: 'Please enter a valid Salesforce email address.' })
  salesforceEmail?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsSalesforceUserId()
  salesforceUserId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  trailblazerUsername?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsDateString({}, { message: 'Enrollment date must be a valid date.' })
  enrollmentDate?: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @EmptyToUndefined()
  @IsStrongPassword()
  portalPassword?: string;
}

export class SyncStudentsSalesforceDto {
  @IsOptional()
  @IsString()
  collegeId?: string;

  @IsOptional()
  @IsString()
  batchId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  studentIds?: string[];
}

export class StudentCertificationDto {
  @IsBoolean()
  certified!: boolean;
}

export class StudentCertificateStatusDto {
  @IsBoolean()
  downloaded!: boolean;
}

export class CreateSandboxDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Org / Sandbox Name is required.' })
  @MinLength(2, { message: 'Org / Sandbox Name must be at least 2 characters.' })
  @MaxLength(120)
  name!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Salesforce Organization ID is required.' })
  @IsSalesforceOrgId()
  orgId!: string;

  @Trim()
  @IsNotEmpty({ message: 'Salesforce Instance URL is required.' })
  @IsValidWebUrl(true, {
    message: 'Please enter a valid HTTPS URL (e.g. https://example.sandbox.my.salesforce.com).',
  })
  instanceUrl!: string;

  @Trim()
  @IsNotEmpty({ message: 'Salesforce Login URL is required.' })
  @IsValidWebUrl(true, {
    message: 'Please enter a valid HTTPS Login URL (e.g. https://test.salesforce.com).',
  })
  loginUrl!: string;

  @IsOptional()
  @IsEnum(OrgKind)
  orgKind?: OrgKind;

  @IsOptional()
  @IsEnum(SandboxType)
  sandboxType?: SandboxType;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @EmptyToUndefined()
  @Type(() => Number)
  @IsInt({ message: 'Student Capacity must be a whole number.' })
  @Min(1, { message: 'Student Capacity must be at least 1.' })
  capacity?: number;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  collegeId?: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Connected App OAuth Client ID is required.' })
  oauthClientId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'OAuth Client Secret is required.' })
  oauthClientSecret!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @Matches(API_VERSION_REGEX, { message: 'API Version must follow the format v66.0.' })
  apiVersion?: string;

  @Trim()
  @IsNotEmpty({ message: 'OAuth Callback URL is required.' })
  @IsValidWebUrl(false, {
    message: 'Please enter a valid HTTP/HTTPS Callback URL.',
  })
  callbackUrl!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  scopes?: string;
}

export class UpdateSandboxDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Org / Sandbox Name cannot be empty.' })
  @MinLength(2, { message: 'Org / Sandbox Name must be at least 2 characters.' })
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Salesforce Organization ID cannot be empty.' })
  @IsSalesforceOrgId()
  orgId?: string;

  @IsOptional()
  @Trim()
  @IsValidWebUrl(true, {
    message: 'Please enter a valid HTTPS URL (e.g. https://example.sandbox.my.salesforce.com).',
  })
  instanceUrl?: string;

  @IsOptional()
  @Trim()
  @IsValidWebUrl(true, {
    message: 'Please enter a valid HTTPS Login URL (e.g. https://test.salesforce.com).',
  })
  loginUrl?: string;

  @IsOptional()
  @IsEnum(OrgKind)
  orgKind?: OrgKind;

  @IsOptional()
  @IsEnum(SandboxType)
  sandboxType?: SandboxType;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @EmptyToNull()
  @Type(() => Number)
  @IsInt({ message: 'Student Capacity must be a whole number.' })
  @Min(1, { message: 'Student Capacity must be at least 1.' })
  capacity?: number | null;

  @IsOptional()
  @EmptyToNull()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @EmptyToNull()
  @IsString()
  collegeId?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Connected App OAuth Client ID cannot be empty.' })
  oauthClientId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  oauthClientSecret?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @Matches(API_VERSION_REGEX, { message: 'API Version must follow the format v66.0.' })
  apiVersion?: string;

  @IsOptional()
  @Trim()
  @IsValidWebUrl(false, {
    message: 'Please enter a valid HTTP/HTTPS Callback URL.',
  })
  callbackUrl?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  scopes?: string;
}

export class AssignStudentSandboxDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Student.' })
  studentId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Salesforce Sandbox.' })
  salesforceOrgId!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  reason?: string;
}

export class AssignBatchSandboxDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Batch.' })
  batchId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a Salesforce Sandbox.' })
  salesforceOrgId!: string;
}

export class RevokeAssignmentDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

export class BulkSyncDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  sandboxIds?: string[];
}

export class ConnectTrailheadDto {
  @IsOptional()
  @IsString()
  input?: string;

  @IsOptional()
  @IsString()
  trailblazerUsername?: string;

  @IsOptional()
  @IsString()
  profileUrl?: string;
}

export class UpdateTrailheadProfileDto {
  @IsOptional()
  @IsString()
  trailblazerUsername?: string;

  @IsOptional()
  @IsString()
  profileVisibility?: string;

  @IsOptional()
  @IsString()
  profileImageUrl?: string;

  @IsOptional()
  @IsString()
  agentblazerStatus?: string;
}

export class SyncTrailheadDto {
  @IsOptional()
  @IsObject()
  exportData?: AuthorizedTrailheadImportPayload;
}

export class RefreshTrailheadDto {
  @IsOptional()
  @IsString()
  collegeId?: string;

  @IsOptional()
  @IsString()
  batchId?: string;
}

export class RejectReasonDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

export class UpsertTemplateDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  programmeId?: string;

  @IsString()
  templateName!: string;

  @IsObject()
  templateConfiguration!: Record<string, any>;

  @IsOptional()
  @IsString()
  logoPath?: string;

  @IsOptional()
  @IsString()
  signaturePath?: string;
}

export class UpsertRequirementDto {
  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  programmeId?: string;

  @IsString()
  requirementName!: string;

  @IsString()
  requirementType!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNumber()
  minimumValue!: number;

  @IsOptional()
  @IsString()
  unitLabel?: string;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsNumber()
  displayOrder?: number;
}
