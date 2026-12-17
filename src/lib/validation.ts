import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { BadRequestException } from './errors';
import { flattenValidationErrors } from '../validators/field-validators';

export type DtoConstructor<T = any> = new (...args: any[]) => T;

export async function validateDto<T extends object>(
  DtoClass: DtoConstructor<T>,
  rawPayload: unknown,
): Promise<T> {
  const obj = rawPayload && typeof rawPayload === 'object' ? rawPayload : {};
  const instance = plainToInstance(DtoClass, obj, {
    enableImplicitConversion: true,
  });
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
    stopAtFirstError: false,
  });
  if (errors.length > 0) {
    throw flattenValidationErrors(errors);
  }
  return instance;
}

export async function parseJsonBody(req: Request): Promise<Record<string, any>> {
  const text = await req.text();
  if (!text || !text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    throw new BadRequestException('Invalid JSON request body.');
  }
}
