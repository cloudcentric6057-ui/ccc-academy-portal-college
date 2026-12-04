import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  ValidationError,
} from '@nestjs/common';
import { Transform } from 'class-transformer';
import { registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';
import * as bcrypt from 'bcryptjs';

export function Trim() {
  return Transform(({ value }) => (typeof value === 'string' ? value.trim() : value));
}

export function EmptyToUndefined() {
  return Transform(({ value }) => {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed === '' ? undefined : trimmed;
    }
    return value;
  });
}

export function EmptyToNull() {
  return Transform(({ value }) => {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      return trimmed === '' ? null : trimmed;
    }
    return value;
  });
}

export function throwFieldError(
  field: string,
  message: string,
  status: HttpStatus = HttpStatus.BAD_REQUEST,
  error = 'VALIDATION_ERROR',
): never {
  throw new HttpException(
    {
      statusCode: status,
      error,
      message,
      field,
      fieldErrors: { [field]: message },
    },
    status,
  );
}

export function throwDuplicateFieldError(field: string, message: string): never {
  throw new ConflictException({
    statusCode: HttpStatus.CONFLICT,
    error: 'DUPLICATE_RECORD',
    message,
    field,
    fieldErrors: { [field]: message },
  });
}

export function flattenValidationErrors(errors: ValidationError[]): BadRequestException {
  const fieldErrors: Record<string, string> = {};
  const messages: string[] = [];

  const visit = (errs: ValidationError[], prefix = '') => {
    for (const err of errs) {
      const prop = prefix ? `${prefix}.${err.property}` : err.property;
      if (err.constraints) {
        const vals = Object.values(err.constraints);
        if (vals.length > 0 && !fieldErrors[prop]) {
          fieldErrors[prop] = vals[0];
          messages.push(vals[0]);
        }
      }
      if (err.children?.length) {
        visit(err.children, prop);
      }
    }
  };

  visit(errors);
  return new BadRequestException({
    statusCode: HttpStatus.BAD_REQUEST,
    error: 'VALIDATION_ERROR',
    message: messages.length ? messages : ['Validation failed. Please check highlighted fields.'],
    fieldErrors,
  });
}

export const PERSON_NAME_REGEX = /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]{1,119}$/u;
export const CODE_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{1,31}$/;
export const SF_ORG_ID_REGEX = /^00D[A-Za-z0-9]{12}(?:[A-Za-z0-9]{3})?$/;
export const SF_USER_ID_REGEX = /^005[A-Za-z0-9]{12}(?:[A-Za-z0-9]{3})?$/;
export const API_VERSION_REGEX = /^v?\d+\.\d+$/;
export const SF_USERNAME_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export function isValidPhoneNumber(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  if (!trimmed || !/^[+\d()\s.-]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function isValidUrlValue(raw: string, requireHttps = false): boolean {
  try {
    const u = new URL(String(raw || '').trim());
    if (requireHttps) return u.protocol === 'https:' && Boolean(u.hostname);
    return (u.protocol === 'https:' || u.protocol === 'http:') && Boolean(u.hostname);
  } catch {
    return false;
  }
}

export function IsValidPersonName(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidPersonName',
      target: object.constructor,
      propertyName,
      options: {
        message: 'Name must be at least 2 characters and contain valid alphabetic characters.',
        ...options,
      },
      validator: {
        validate(value: any) {
          return typeof value === 'string' && PERSON_NAME_REGEX.test(value.trim());
        },
      },
    });
  };
}

export function IsValidPhone(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidPhone',
      target: object.constructor,
      propertyName,
      options: {
        message: 'Please enter a valid mobile number (7–15 digits, optional + country code).',
        ...options,
      },
      validator: {
        validate(value: any) {
          return typeof value === 'string' && isValidPhoneNumber(value);
        },
      },
    });
  };
}

export function IsValidCode(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidCode',
      target: object.constructor,
      propertyName,
      options: {
        message: 'Code must be 2–32 alphanumeric characters (letters, numbers, hyphens, or underscores).',
        ...options,
      },
      validator: {
        validate(value: any) {
          return typeof value === 'string' && CODE_REGEX.test(value.trim());
        },
      },
    });
  };
}

export function IsSalesforceOrgId(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSalesforceOrgId',
      target: object.constructor,
      propertyName,
      options: {
        message: 'Please enter a valid 15- or 18-character Salesforce Organization ID starting with 00D.',
        ...options,
      },
      validator: {
        validate(value: any) {
          return typeof value === 'string' && SF_ORG_ID_REGEX.test(value.trim());
        },
      },
    });
  };
}

export function IsSalesforceUserId(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isSalesforceUserId',
      target: object.constructor,
      propertyName,
      options: {
        message: 'Please enter a valid 15- or 18-character Salesforce User ID starting with 005.',
        ...options,
      },
      validator: {
        validate(value: any) {
          return typeof value === 'string' && SF_USER_ID_REGEX.test(value.trim());
        },
      },
    });
  };
}

export function IsValidWebUrl(requireHttps = false, options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isValidWebUrl',
      target: object.constructor,
      propertyName,
      options: {
        message: requireHttps
          ? 'Please enter a valid HTTPS URL (e.g. https://example.sandbox.my.salesforce.com).'
          : 'Please enter a valid http:// or https:// URL.',
        ...options,
      },
      validator: {
        validate(value: any) {
          return typeof value === 'string' && isValidUrlValue(value, requireHttps);
        },
      },
    });
  };
}

export function isComplexPasswordValue(value: string): boolean {
  return (
    typeof value === 'string' &&
    value.length >= 8 &&
    value.length <= 128 &&
    value.trim() === value &&
    /[A-Z]/.test(value) &&
    /[a-z]/.test(value) &&
    /\d/.test(value) &&
    /[^A-Za-z0-9\s]/.test(value)
  );
}

export async function validateAndHashPortalPassword(
  password: string,
  confirmPassword?: string,
  field = 'password',
  confirmField = 'confirmPassword',
): Promise<string> {
  if (typeof password !== 'string' || !password.trim()) {
    throwFieldError(field, 'Password is required.');
  }
  if (!isComplexPasswordValue(password)) {
    throwFieldError(
      field,
      'Password must be 8–128 characters and include uppercase, lowercase, a number, and a special character.',
    );
  }
  if (confirmPassword !== undefined && confirmPassword !== password) {
    throwFieldError(confirmField, 'Passwords do not match.');
  }
  return bcrypt.hash(password, 12);
}

export function IsComplexPassword(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isComplexPassword',
      target: object.constructor,
      propertyName,
      options: {
        message:
          'Password must be 8–128 characters and include uppercase, lowercase, a number, and a special character.',
        ...options,
      },
      validator: {
        validate(value: any) {
          return typeof value === 'string' && isComplexPasswordValue(value);
        },
      },
    });
  };
}

export function MatchesField(targetField: string, options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'matchesField',
      target: object.constructor,
      propertyName,
      constraints: [targetField],
      options: {
        message: 'Passwords do not match.',
        ...options,
      },
      validator: {
        validate(value: any, args: ValidationArguments) {
          const [refField] = args.constraints;
          const refVal = (args.object as any)[refField];
          if (!value && !refVal) return true;
          return value === refVal;
        },
      },
    });
  };
}

export function IsStrongPassword(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isStrongPassword',
      target: object.constructor,
      propertyName,
      options: {
        message: 'Password must be at least 8 characters and contain both letters and numbers.',
        ...options,
      },
      validator: {
        validate(value: any) {
          return (
            typeof value === 'string' &&
            value.length >= 8 &&
            value.length <= 128 &&
            /[A-Za-z]/.test(value) &&
            /\d/.test(value)
          );
        },
      },
    });
  };
}

export function IsDateOnOrAfter(startField: string, options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isDateOnOrAfter',
      target: object.constructor,
      propertyName,
      constraints: [startField],
      options: {
        message: 'End Date cannot be earlier than Start Date.',
        ...options,
      },
      validator: {
        validate(value: any, args: ValidationArguments) {
          const [refField] = args.constraints;
          const refVal = (args.object as any)[refField];
          if (!value || !refVal) return true;
          const dEnd = new Date(value);
          const dStart = new Date(refVal);
          if (Number.isNaN(dEnd.getTime()) || Number.isNaN(dStart.getTime())) return false;
          return dEnd.getTime() >= dStart.getTime();
        },
      },
    });
  };
}
