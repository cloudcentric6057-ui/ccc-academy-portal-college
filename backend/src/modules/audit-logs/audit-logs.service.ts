import { Injectable } from '@nestjs/common';
import { LoginStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuditLogInput {
  userId?: string | null;
  action: string;
  status?: 'SUCCESS' | 'FAILED';
  failureReason?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  collegeId?: string | null;
  studentId?: string | null;
  sandboxOrgId?: string | null;
  metadata?: Record<string, any> | null;
}

export interface LoginHistoryInput {
  userId?: string | null;
  studentId?: string | null;
  collegeId?: string | null;
  salesforceOrgId?: string | null;
  identifier: string;
  authFlow: string;
  status: LoginStatus;
  failureReason?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuditLogsService {
  constructor(private readonly prisma: PrismaService) {}

  async logAction(input: AuditLogInput) {
    return this.prisma.auditLog.create({
      data: {
        userId: input.userId || null,
        action: input.action,
        status: input.status || 'SUCCESS',
        failureReason: input.failureReason || null,
        ipAddress: input.ipAddress || null,
        userAgent: input.userAgent || null,
        collegeId: input.collegeId || null,
        studentId: input.studentId || null,
        sandboxOrgId: input.sandboxOrgId || null,
        metadata: (input.metadata as Prisma.InputJsonValue) ?? Prisma.JsonNull,
      },
    });
  }

  async logLogin(input: LoginHistoryInput) {
    return this.prisma.loginHistory.create({
      data: {
        userId: input.userId || null,
        studentId: input.studentId || null,
        collegeId: input.collegeId || null,
        salesforceOrgId: input.salesforceOrgId || null,
        identifier: input.identifier,
        authFlow: input.authFlow,
        status: input.status,
        failureReason: input.failureReason || null,
        ipAddress: input.ipAddress || null,
        userAgent: input.userAgent || null,
      },
    });
  }

  async findAuditLogs(query: {
    action?: string;
    status?: string;
    collegeId?: string;
    studentId?: string;
    sandboxOrgId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const where: Prisma.AuditLogWhereInput = {};

    if (query.action) where.action = query.action;
    if (query.status) where.status = query.status;
    if (query.collegeId) where.collegeId = query.collegeId;
    if (query.studentId) where.studentId = query.studentId;
    if (query.sandboxOrgId) where.sandboxOrgId = query.sandboxOrgId;
    if (query.search) {
      where.OR = [
        { action: { contains: query.search, mode: 'insensitive' } },
        { failureReason: { contains: query.search, mode: 'insensitive' } },
        { user: { email: { contains: query.search, mode: 'insensitive' } } },
        { student: { fullName: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: { select: { id: true, email: true, fullName: true } },
          college: { select: { id: true, name: true, code: true } },
          student: { select: { id: true, studentId: true, fullName: true } },
          sandboxOrg: { select: { id: true, name: true, orgId: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }

  async findLoginHistory(query: {
    status?: LoginStatus;
    collegeId?: string;
    studentId?: string;
    salesforceOrgId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const where: Prisma.LoginHistoryWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.collegeId) where.collegeId = query.collegeId;
    if (query.studentId) where.studentId = query.studentId;
    if (query.salesforceOrgId) where.salesforceOrgId = query.salesforceOrgId;
    if (query.search) {
      where.OR = [
        { identifier: { contains: query.search, mode: 'insensitive' } },
        { failureReason: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.loginHistory.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          user: { select: { id: true, email: true, fullName: true } },
          student: { select: { id: true, studentId: true, fullName: true } },
          college: { select: { id: true, name: true, code: true } },
          salesforceOrg: { select: { id: true, name: true, orgId: true } },
        },
      }),
      this.prisma.loginHistory.count({ where }),
    ]);

    return { items, total, page, limit, pages: Math.max(1, Math.ceil(total / limit)) };
  }
}
