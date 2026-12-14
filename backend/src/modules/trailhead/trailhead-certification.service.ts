import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { computeRankProgress } from './trailhead-rank.util';

@Injectable()
export class TrailheadCertificationService {
  constructor(private readonly prisma: PrismaService) {}

  async getStatistics(user: AuthenticatedContextUser) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const profile = await this.prisma.studentTrailheadProfile.findUnique({
      where: { studentId: user.studentId },
      select: {
        trailblazerUsername: true,
        profileUrl: true,
        currentRank: true,
        agentblazerStatus: true,
        totalPoints: true,
        totalBadges: true,
        totalSuperbadges: true,
        totalTrailsCompleted: true,
        certificationCount: true,
        verificationStatus: true,
        syncStatus: true,
        lastSyncedAt: true,
      },
    });

    if (!profile) {
      return {
        connected: false,
        totalPoints: null,
        totalBadges: null,
        totalSuperbadges: null,
        totalTrailsCompleted: null,
        certificationCount: null,
        rankProgress: computeRankProgress(null, null, null),
      };
    }

    return {
      connected: true,
      ...profile,
      lastSyncedAt: profile.lastSyncedAt ? profile.lastSyncedAt.toISOString() : null,
      rankProgress: computeRankProgress(
        profile.totalPoints,
        profile.totalBadges,
        profile.currentRank,
      ),
    };
  }

  async getBadges(
    user: AuthenticatedContextUser,
    opts?: { category?: string; search?: string; superbadgesOnly?: boolean },
  ) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const where: any = { studentId: user.studentId };
    if (opts?.superbadgesOnly) {
      where.OR = [{ isSuperbadge: true }, { badgeCategory: 'SUPERBADGES' }];
    } else if (opts?.category && opts.category !== 'ALL') {
      where.badgeCategory = String(opts.category).toUpperCase();
    }

    if (opts?.search && String(opts.search).trim()) {
      where.badgeName = { contains: String(opts.search).trim(), mode: 'insensitive' };
    }

    const rows = await this.prisma.studentTrailheadBadge.findMany({
      where,
      orderBy: [{ earnedAt: 'desc' }, { createdAt: 'desc' }],
    });

    return rows.map((b) => ({
      id: b.id,
      badgeName: b.badgeName,
      badgeImageUrl: b.badgeImageUrl,
      badgeDescription: b.badgeDescription,
      badgeCategory: b.badgeCategory,
      pointsAwarded: b.pointsAwarded,
      earnedAt: b.earnedAt ? b.earnedAt.toISOString() : null,
      skills: Array.isArray(b.skills) ? b.skills : [],
      sourceUrl: b.sourceUrl,
      isSuperbadge: b.isSuperbadge || b.badgeCategory === 'SUPERBADGES',
    }));
  }

  async getCertifications(user: AuthenticatedContextUser) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const rows = await this.prisma.studentTrailheadCertification.findMany({
      where: { studentId: user.studentId },
      orderBy: [{ earnedAt: 'desc' }, { createdAt: 'desc' }],
    });

    return rows.map((c) => ({
      id: c.id,
      certificationName: c.certificationName,
      certificationCategory: c.certificationCategory,
      certificationImageUrl: c.certificationImageUrl,
      certificationDescription: c.certificationDescription,
      earnedAt: c.earnedAt ? c.earnedAt.toISOString() : null,
      verificationUrl: c.verificationUrl,
      certificationStatus: c.statusAuthorized ? c.certificationStatus : null,
      statusAuthorized: c.statusAuthorized,
      lastVerifiedAt: c.lastVerifiedAt ? c.lastVerifiedAt.toISOString() : null,
    }));
  }

  async getSkills(user: AuthenticatedContextUser) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const rows = await this.prisma.studentTrailheadSkill.findMany({
      where: { studentId: user.studentId },
      orderBy: [{ proficiency: 'desc' }, { skillName: 'asc' }],
    });

    return rows.map((s) => ({
      id: s.id,
      skillName: s.skillName,
      skillCategory: s.skillCategory,
      proficiency: s.proficiency,
      relatedBadgesCount: s.relatedBadgesCount,
      relatedTrailsCount: s.relatedTrailsCount,
      sourceUrl: s.sourceUrl,
    }));
  }
}
