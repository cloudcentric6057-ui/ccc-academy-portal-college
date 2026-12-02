import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async listAll() {
    return this.prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
  }

  async getByKey<T = Record<string, any>>(key: string): Promise<T | null> {
    const row = await this.prisma.systemSetting.findUnique({ where: { key } });
    return row ? (row.value as T) : null;
  }

  async upsert(
    key: string,
    value: Record<string, any>,
    description: string | undefined,
    updatedById: string,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    const saved = await this.prisma.systemSetting.upsert({
      where: { key },
      update: {
        value: value as Prisma.InputJsonValue,
        ...(description !== undefined ? { description } : {}),
        updatedById,
      },
      create: {
        key,
        value: value as Prisma.InputJsonValue,
        description,
        updatedById,
      },
    });
    await this.auditLogs.logAction({
      userId: updatedById,
      action: 'SYSTEM_SETTING_UPDATED',
      metadata: { key },
      ...meta,
    });
    return saved;
  }
}
