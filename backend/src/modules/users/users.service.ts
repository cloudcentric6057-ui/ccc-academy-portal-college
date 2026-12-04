import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { throwDuplicateFieldError } from '../../common/validation/field-validators';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async listAdmins() {
    return this.prisma.user.findMany({
      where: {
        deletedAt: null,
        role: { code: { in: [RoleCode.SUPER_ADMIN, RoleCode.ADMIN] } },
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        role: { select: { code: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createAdmin(dto: { email: string; fullName: string; password: string; roleCode: RoleCode }) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) throwDuplicateFieldError('email', 'This email address is already registered.');

    const role = await this.prisma.role.findUnique({ where: { code: dto.roleCode } });
    if (!role) throw new NotFoundException('Role not found.');

    return this.prisma.user.create({
      data: {
        email,
        fullName: dto.fullName.trim(),
        passwordHash: await bcrypt.hash(dto.password, 12),
        roleId: role.id,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        createdAt: true,
        role: { select: { code: true, name: true } },
      },
    });
  }

  async toggleActive(id: string, isActive: boolean) {
    const user = await this.prisma.user.update({
      where: { id },
      data: { isActive },
      select: { id: true, email: true, fullName: true, isActive: true },
    });
    if (!isActive) {
      await this.prisma.studentSession.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date(), revokeReason: 'User deactivated' },
      });
    }
    return user;
  }
}
