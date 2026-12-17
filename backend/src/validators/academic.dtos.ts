import 'reflect-metadata';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { RecordStatus } from '@prisma/client';
import {
  EmptyToNull,
  EmptyToUndefined,
  IsComplexPassword,
  IsDateOnOrAfter,
  IsSalesforceUserId,
  IsStrongPassword,
  IsValidCode,
  IsValidPersonName,
  IsValidPhone,
  MatchesField,
  Trim,
} from './field-validators';

export class CreateCollegeDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'College Name is required.' })
  @MinLength(2, { message: 'College Name must be at least 2 characters.' })
  @MaxLength(150)
  name!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'College Code is required.' })
  @IsValidCode({ message: 'College Code must be 2–32 alphanumeric characters (e.g. COEP001).' })
  code!: string;

  @Trim()
  @IsNotEmpty({ message: 'Email Address is required.' })
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Contact Number is required.' })
  @IsValidPhone({ message: 'Please enter a valid mobile number (e.g. +91 9876543210).' })
  contactNumber!: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(3, { message: 'Address must be at least 3 characters.' })
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(120)
  campusName?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  state?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  country?: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Coordinator Name is required.' })
  @IsValidPersonName({ message: 'Please enter a valid Coordinator Name (e.g. Rahul Sharma).' })
  coordinatorName!: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

export class UpdateCollegeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'College Name cannot be empty.' })
  @MinLength(2, { message: 'College Name must be at least 2 characters.' })
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'College Code cannot be empty.' })
  @IsValidCode({ message: 'College Code must be 2–32 alphanumeric characters (e.g. COEP001).' })
  code?: string;

  @IsOptional()
  @Trim()
  @IsNotEmpty({ message: 'Email Address cannot be empty.' })
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Contact Number cannot be empty.' })
  @IsValidPhone({ message: 'Please enter a valid mobile number (e.g. +91 9876543210).' })
  contactNumber?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Address cannot be empty.' })
  @MinLength(3, { message: 'Address must be at least 3 characters.' })
  @MaxLength(300)
  address?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(120)
  campusName?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  state?: string;

  @IsOptional()
  @EmptyToUndefined()
  @Trim()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Coordinator Name cannot be empty.' })
  @IsValidPersonName({ message: 'Please enter a valid Coordinator Name (e.g. Rahul Sharma).' })
  coordinatorName?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

export class ToggleStatusDto {
  @IsEnum(RecordStatus)
  status!: RecordStatus;
}

export class CreateCourseDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
  collegeId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Course Name is required.' })
  @MinLength(2, { message: 'Course Name must be at least 2 characters.' })
  @MaxLength(120)
  name!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Course Code is required.' })
  @IsValidCode({ message: 'Course Code must be 2–32 alphanumeric characters (e.g. COMP).' })
  code!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class UpdateCourseDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Course Name cannot be empty.' })
  @MinLength(2, { message: 'Course Name must be at least 2 characters.' })
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Course Code cannot be empty.' })
  @IsValidCode({ message: 'Course Code must be 2–32 alphanumeric characters (e.g. COMP).' })
  code?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

export class CreateBatchDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Batch Name is required.' })
  @MinLength(2, { message: 'Batch Name must be at least 2 characters.' })
  @MaxLength(120)
  name!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Batch Code is required.' })
  @IsValidCode({ message: 'Batch Code must be 2–32 alphanumeric characters (e.g. COEP-B1).' })
  code!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
  collegeId!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  courseId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  sandboxOrgId?: string;

  @Trim()
  @IsNotEmpty({ message: 'Start Date is required.' })
  @IsDateString({}, { message: 'Please enter a valid Start Date.' })
  startDate!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsDateString({}, { message: 'Please enter a valid End Date.' })
  @IsDateOnOrAfter('startDate', { message: 'End Date cannot be earlier than Start Date.' })
  endDate?: string;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class UpdateBatchDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Batch Name cannot be empty.' })
  @MinLength(2, { message: 'Batch Name must be at least 2 characters.' })
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Batch Code cannot be empty.' })
  @IsValidCode({ message: 'Batch Code must be 2–32 alphanumeric characters (e.g. COEP-B1).' })
  code?: string;

  @IsOptional()
  @EmptyToNull()
  @IsString()
  courseId?: string | null;

  @IsOptional()
  @EmptyToNull()
  @IsString()
  trainerId?: string | null;

  @IsOptional()
  @EmptyToNull()
  @IsString()
  sandboxOrgId?: string | null;

  @IsOptional()
  @Trim()
  @IsDateString({}, { message: 'Please enter a valid Start Date.' })
  startDate?: string;

  @IsOptional()
  @EmptyToNull()
  @IsDateString({}, { message: 'Please enter a valid End Date.' })
  @IsDateOnOrAfter('startDate', { message: 'End Date cannot be earlier than Start Date.' })
  endDate?: string | null;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;

  @IsOptional()
  @EmptyToNull()
  @IsString()
  @MaxLength(500)
  description?: string | null;
}

export class AssignBatchStudentsDto {
  @IsArray()
  @IsString({ each: true })
  studentIds!: string[];
}

export class CreateTrainerDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Trainer ID is required.' })
  @IsValidCode({ message: 'Trainer ID must be 2–32 alphanumeric characters (e.g. TRN-001).' })
  trainerId!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Full Name is required.' })
  @IsValidPersonName({ message: 'Please enter a valid Full Name (e.g. Rahul Sharma).' })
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

  @Trim()
  @IsNotEmpty({ message: 'Salesforce Production Username is required.' })
  @IsEmail({}, { message: 'Please enter a valid Salesforce username (e.g. trainer@example.com).' })
  salesforceProductionUsername!: string;

  @IsString()
  @IsNotEmpty({ message: 'Password is required.' })
  @IsComplexPassword()
  password!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MatchesField('password', { message: 'Passwords do not match.' })
  confirmPassword?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsSalesforceUserId()
  salesforceUserId?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  collegeId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  batchIds?: string[];

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

export class UpdateTrainerDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Full Name cannot be empty.' })
  @IsValidPersonName({ message: 'Please enter a valid Full Name (e.g. Rahul Sharma).' })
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
  @IsNotEmpty({ message: 'Salesforce Production Username cannot be empty.' })
  @IsEmail({}, { message: 'Please enter a valid Salesforce username (e.g. trainer@example.com).' })
  salesforceProductionUsername?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @IsComplexPassword()
  password?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MatchesField('password', { message: 'Passwords do not match.' })
  confirmPassword?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsSalesforceUserId()
  salesforceUserId?: string;

  @IsOptional()
  @EmptyToNull()
  @IsString()
  collegeId?: string | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  batchIds?: string[];

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

export class ResetStaffPasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Password is required.' })
  @IsComplexPassword()
  password!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MatchesField('password', { message: 'Passwords do not match.' })
  confirmPassword?: string;
}

export class CreateCoordinatorDto {
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Coordinator Code is required.' })
  @IsValidCode({ message: 'Coordinator Code must be 2–32 alphanumeric characters (e.g. CRD-001).' })
  coordinatorCode!: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Full Name is required.' })
  @IsValidPersonName({ message: 'Please enter a valid Full Name (e.g. Rahul Sharma).' })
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

  @Trim()
  @IsNotEmpty({ message: 'Salesforce Production Username is required.' })
  @IsEmail({}, { message: 'Please enter a valid Salesforce username (e.g. coordinator@example.com).' })
  salesforceProductionUsername!: string;

  @IsString()
  @IsNotEmpty({ message: 'Password is required.' })
  @IsComplexPassword()
  password!: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MatchesField('password', { message: 'Passwords do not match.' })
  confirmPassword?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsSalesforceUserId()
  salesforceUserId?: string;

  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
  collegeId!: string;

  @IsOptional()
  @IsObject()
  accessScope?: Record<string, boolean>;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

export class UpdateCoordinatorDto {
  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Full Name cannot be empty.' })
  @IsValidPersonName({ message: 'Please enter a valid Full Name (e.g. Rahul Sharma).' })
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
  @IsNotEmpty({ message: 'Salesforce Production Username cannot be empty.' })
  @IsEmail({}, { message: 'Please enter a valid Salesforce username (e.g. coordinator@example.com).' })
  salesforceProductionUsername?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @IsComplexPassword()
  password?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsString()
  @MatchesField('password', { message: 'Passwords do not match.' })
  confirmPassword?: string;

  @IsOptional()
  @EmptyToUndefined()
  @IsSalesforceUserId()
  salesforceUserId?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please select a College.' })
  collegeId?: string;

  @IsOptional()
  @IsObject()
  accessScope?: Record<string, boolean>;

  @IsOptional()
  @IsEnum(RecordStatus)
  status?: RecordStatus;
}

export class CoordinatorChangePasswordDto {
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

export class CreateAdminSessionDto {
  @IsString()
  @IsNotEmpty()
  collegeId!: string;

  @IsString()
  @IsNotEmpty()
  batchId!: string;

  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  moduleCode!: string;

  @IsString()
  @IsNotEmpty()
  scheduledDate!: string;

  @IsString()
  @IsNotEmpty()
  startTime!: string;

  @IsString()
  @IsNotEmpty()
  endTime!: string;

  @IsOptional()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @IsString()
  trainerName?: string;

  @IsOptional()
  @IsString()
  materials?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateSessionDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  moduleCode?: string;

  @IsOptional()
  @IsString()
  scheduledDate?: string;

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;

  @IsOptional()
  @IsString()
  timeRange?: string;

  @IsOptional()
  @IsString()
  trainerId?: string;

  @IsOptional()
  @IsString()
  trainerName?: string;

  @IsOptional()
  @IsString()
  materials?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  status?: string;
}
