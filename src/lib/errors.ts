export const HttpStatus = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

export class HttpException extends Error {
  private readonly responsePayload: string | Record<string, any>;
  private readonly status: number;

  constructor(response: string | Record<string, any>, status: number) {
    const msg =
      typeof response === 'string'
        ? response
        : Array.isArray(response?.message)
          ? response.message.join(', ')
          : response?.message || 'Request failed';
    super(msg);
    this.name = new.target.name;
    this.responsePayload = response;
    this.status = status;
  }

  getStatus(): number {
    return this.status;
  }

  getResponse(): string | Record<string, any> {
    return this.responsePayload;
  }
}

export class BadRequestException extends HttpException {
  constructor(response: string | Record<string, any> = 'Bad Request') {
    super(response, HttpStatus.BAD_REQUEST);
  }
}

export class UnauthorizedException extends HttpException {
  constructor(response: string | Record<string, any> = 'Unauthorized') {
    super(response, HttpStatus.UNAUTHORIZED);
  }
}

export class ForbiddenException extends HttpException {
  constructor(response: string | Record<string, any> = 'Forbidden') {
    super(response, HttpStatus.FORBIDDEN);
  }
}

export class NotFoundException extends HttpException {
  constructor(response: string | Record<string, any> = 'Not Found') {
    super(response, HttpStatus.NOT_FOUND);
  }
}

export class ConflictException extends HttpException {
  constructor(response: string | Record<string, any> = 'Conflict') {
    super(response, HttpStatus.CONFLICT);
  }
}

export class InternalServerErrorException extends HttpException {
  constructor(response: string | Record<string, any> = 'Internal Server Error') {
    super(response, HttpStatus.INTERNAL_SERVER_ERROR);
  }
}

export class Logger {
  constructor(private readonly context = 'Application') {}

  log(message: string) {
    if (process.env.NODE_ENV !== 'test') {
      console.info(`[${this.context}] ${message}`);
    }
  }

  debug(message: string) {
    if (process.env.NODE_ENV === 'development') {
      console.debug(`[${this.context}] ${message}`);
    }
  }

  warn(message: string) {
    console.warn(`[${this.context}] ${message}`);
  }

  error(message: string, trace?: string) {
    console.error(`[${this.context}] ${message}`, trace || '');
  }
}
