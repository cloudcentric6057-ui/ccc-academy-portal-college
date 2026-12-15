import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { RecordStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { throwFieldError } from '../../common/validation/field-validators';

function getInitials(fullName: string): string {
  const parts = String(fullName || '')
    .trim()
    .replace(/^(Dr\.?|Prof\.?|Mr\.?|Ms\.?|Mrs\.?)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function isValidCoordinatorPassword(value: string): boolean {
  return (
    typeof value === 'string' &&
    value.length >= 8 &&
    value.length <= 128 &&
    value.trim() === value &&
    /[A-Za-z]/.test(value) &&
    /\d/.test(value)
  );
}

@Injectable()
export class CoordinatorProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
  ) {}

  async getProfile(user: AuthenticatedContextUser) {
    if (!user?.userId) {
      throw new UnauthorizedException('Authentication required.');
    }

    const dbUser = await this.prisma.user.findFirst({
      where: { id: user.userId, deletedAt: null },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        passwordHash: true,
        salesforceUsername: true,
        lastLoginAt: true,
        role: { select: { code: true, name: true } },
        coordinatorProfile: {
          include: {
            college: { select: { id: true, name: true, code: true, status: true } },
          },
        },
      },
    });

    if (!dbUser) {
      throw new NotFoundException('Coordinator account not found.');
    }

    const coord = dbUser.coordinatorProfile;
    if (!coord) {
      throw new ForbiddenException('Coordinator profile is not linked to this account.');
    }

    const scopeObj =
      coord.accessScope && typeof coord.accessScope === 'object'
        ? (coord.accessScope as Record<string, any>)
        : {};

    const fullName = coord.fullName || dbUser.fullName;
    const status =
      coord.status === RecordStatus.INACTIVE || !dbUser.isActive
        ? RecordStatus.INACTIVE
        : RecordStatus.ACTIVE;

    return {
      id: coord.id,
      userId: dbUser.id,
      coordinatorCode: coord.coordinatorCode,
      fullName,
      initials: getInitials(fullName),
      roleLabel: 'College Manager',
      title: String(scopeObj.title || scopeObj.designation || 'Programme Coordinator'),
      email: coord.email || dbUser.email,
      mobileNumber: coord.mobileNumber || '—',
      collegeId: coord.collegeId,
      collegeName: coord.college?.name || 'Assigned College',
      collegeCode: coord.college?.code || '',
      salesforceProductionUsername:
        coord.salesforceProductionUsername || dbUser.salesforceUsername || null,
      status,
      hasPassword: Boolean(dbUser.passwordHash),
      lastLoginAt: coord.lastLoginAt || dbUser.lastLoginAt || null,
      passwordUpdatedAt: coord.passwordUpdatedAt || null,
    };
  }

  async changePassword(
    user: AuthenticatedContextUser,
    dto: {
      currentPassword?: string;
      newPassword: string;
      confirmNewPassword: string;
    },
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    if (!user?.userId) {
      throw new UnauthorizedException('Authentication required.');
    }

    const dbUser = await this.prisma.user.findFirst({
      where: { id: user.userId, deletedAt: null, isActive: true },
      include: {
        role: true,
        coordinatorProfile: { select: { id: true, status: true } },
      },
    });

    if (!dbUser || !dbUser.coordinatorProfile) {
      throw new UnauthorizedException('Coordinator account not found or deactivated.');
    }
    if (dbUser.coordinatorProfile.status !== RecordStatus.ACTIVE) {
      throw new ForbiddenException('Your coordinator account is currently inactive.');
    }

    if (dbUser.passwordHash) {
      if (!dto.currentPassword) {
        throwFieldError('currentPassword', 'Current password is required.');
      }
      const matches = await bcrypt.compare(dto.currentPassword, dbUser.passwordHash);
      if (!matches) {
        throwFieldError('currentPassword', 'Current password is incorrect.');
      }
    }

    if (!dto.newPassword || !isValidCoordinatorPassword(dto.newPassword)) {
      throwFieldError(
        'newPassword',
        'New password must be at least 8 characters and include letters and numbers.',
      );
    }

    if (dto.newPassword !== dto.confirmNewPassword) {
      throwFieldError('confirmNewPassword', 'Confirm password must match the new password.');
    }

    if (dbUser.passwordHash) {
      const sameAsOld = await bcrypt.compare(dto.newPassword, dbUser.passwordHash);
      if (sameAsOld) {
        throw new BadRequestException(
          'New password must be different from your current password.',
        );
      }
    }

    const nextHash = await bcrypt.hash(dto.newPassword, 12);
    const now = new Date();

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: dbUser.id },
        data: { passwordHash: nextHash },
      });
      await tx.coordinator.update({
        where: { id: dbUser.coordinatorProfile!.id },
        data: { passwordUpdatedAt: now },
      });
      if (tx.studentSession?.updateMany) {
        await tx.studentSession.updateMany({
          where: {
            userId: dbUser.id,
            ...(user.sessionId ? { id: { not: user.sessionId } } : {}),
            revokedAt: null,
          },
          data: {
            revokedAt: now,
            revokeReason: 'Coordinator password updated',
          },
        });
      }
    });

    await this.auditLogs.logAction({
      userId: dbUser.id,
      action: 'PASSWORD_CHANGED',
      metadata: { role: dbUser.role?.code || 'COLLEGE_COORDINATOR' },
      ...meta,
    });

    return {
      ok: true,
      message: 'Password updated successfully.',
      passwordUpdatedAt: now.toISOString(),
    };
  }
}
