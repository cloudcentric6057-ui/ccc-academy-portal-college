import { HttpException, HttpStatus } from './errors';

const windows = new Map<string, { count: number; resetAt: number }>();

export function assertRateLimit(key: string, limit: number, ttlMs = 60_000): void {
  if (process.env.NODE_ENV === 'test' || process.env.VITEST) return;

  const now = Date.now();
  const existing = windows.get(key);
  if (!existing || existing.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + ttlMs });
    return;
  }

  if (existing.count >= limit) {
    throw new HttpException(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        error: 'TOO_MANY_REQUESTS',
        message: 'Too many requests. Please wait a moment and try again.',
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  existing.count += 1;
}
