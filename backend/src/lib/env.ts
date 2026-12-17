export class AppConfigService {
  get<T = string>(key: string, fallback?: T): T | undefined {
    const val = process.env[key];
    if (val === undefined || val === '') return fallback;
    return val as unknown as T;
  }
}

export function isProdEnv(): boolean {
  return process.env.NODE_ENV === 'production';
}

export function getFrontendUrls(): string[] {
  const raw = process.env.FRONTEND_URL || 'http://localhost:5173';
  return raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

export function getPrimaryFrontendUrl(): string {
  return getFrontendUrls()[0] || 'http://localhost:5173';
}
