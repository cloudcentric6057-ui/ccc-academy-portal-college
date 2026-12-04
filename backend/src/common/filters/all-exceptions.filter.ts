import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { PARENT_DELETE_BLOCKED_MESSAGE } from '../utils/parent-child-guard';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let code = 'INTERNAL_ERROR';
    let extra: Record<string, any> = {};

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const obj = res as Record<string, any>;
        message = obj.message || exception.message;
        code = obj.error || code;
        for (const key of ['field', 'fieldErrors', 'parentEntity', 'totalChildren', 'childSummary', 'childRecords']) {
          if (obj[key] !== undefined) extra[key] = obj[key];
        }
      }
    } else if (exception instanceof Error) {
      const prismaCode = (exception as any).code;
      if (prismaCode === 'P2002') {
        status = HttpStatus.CONFLICT;
        const target = (exception as any).meta?.target;
        const firstField = Array.isArray(target) ? String(target[target.length - 1]) : undefined;
        message = 'A record with the same unique identifier already exists.';
        code = 'DUPLICATE_RECORD';
        if (firstField) {
          extra.field = firstField;
          extra.fieldErrors = { [firstField]: message };
        }
      } else if (prismaCode === 'P2003' || prismaCode === 'P2014' || prismaCode === '23503') {
        status = HttpStatus.CONFLICT;
        message = PARENT_DELETE_BLOCKED_MESSAGE;
        code = 'PARENT_HAS_CHILDREN';
      } else if (prismaCode === 'P2025') {
        status = HttpStatus.NOT_FOUND;
        message = 'Requested record was not found.';
        code = 'NOT_FOUND';
      } else {
        this.logger.error(`Unhandled error on ${request.method} ${request.url}: ${exception.message}`, exception.stack);
      }
    }

    response.status(status).json({
      statusCode: status,
      error: code,
      message,
      ...extra,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
