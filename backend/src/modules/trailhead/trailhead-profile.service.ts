import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { SalesforceVerificationService } from '../salesforce-api/salesforce-verification.service';
import { computeRankProgress, parseTrailblazerInput } from './trailhead-rank.util';
import { fetchPublicTrailheadProfile } from './trailhead-public.client';
import { persistTrailheadSyncPayload } from './trailhead-persistence.helper';

@Injectable()
export class TrailheadProfileService {
  private readonly logger = new Logger(TrailheadProfileService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
  ) {}

  private async ensureUniqueTrailblazerUsername(
    username: string,
    studentId: string,
    userId: string,
    allowSharedByAdmin = false,
  ) {
    if (allowSharedByAdmin) return;

    const existingProfile = await this.prisma.studentTrailheadProfile.findFirst({
      where: {
        trailblazerUsername: { equals: username, mode: 'insensitive' },
        studentId: { not: studentId },
      },
      select: { id: true, studentId: true },
    });
    if (existingProfile) {
      throw new ConflictException({
        message: 'This Trailblazer account is already linked to another student.',
        fieldErrors: {
          trailblazerUsername: 'This Trailblazer account is already connected to another student.',
        },
      });
    }

    const existingUser = await this.prisma.user.findFirst({
      where: {
        trailblazerUsername: { equals: username, mode: 'insensitive' },
        id: { not: userId },
        deletedAt: null,
      },
      select: { id: true },
    });
    if (existingUser) {
      throw new ConflictException({
        message: 'This Trailblazer username is already claimed by another user.',
        fieldErrors: {
          trailblazerUsername: 'This Trailblazer username is already assigned to another account.',
        },
      });
    }
  }

  async verifyInput(user: AuthenticatedContextUser, rawInput: string) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');
    const { username, profileUrl } = parseTrailblazerInput(rawInput);

    await this.ensureUniqueTrailblazerUsername(username, user.studentId, user.userId, false);

    const live = await fetchPublicTrailheadProfile(username, this.logger);
    if (live.errorCode === 'NOT_FOUND') {
      return {
        valid: false,
        username,
        profileUrl,
        verificationStatus: 'PROFILE_NOT_FOUND',
        message: `Trailhead profile "${username}" was not found.`,
      };
    }

    return {
      valid: true,
      isPrivate: live.isPrivate,
      username: live.slug || username,
      profileUrl,
      trailheadAccountId: live.trailheadAccountId,
      verificationStatus: 'CONNECTED',
      totalPoints: live.payload?.totalPoints ?? null,
      totalBadges: live.payload?.totalBadges ?? null,
      currentRank: live.payload?.currentRank ?? null,
      message: live.isPrivate
        ? 'Trailblazer profile exists but is set to Private.'
        : 'Public Trailblazer profile verified directly.',
    };
  }

  async connectAccount(
    user: AuthenticatedContextUser,
    rawInput: string,
    meta?: { ipAddress?: string; userAgent?: string; allowSharedByAdmin?: boolean },
  ) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');
    const { username, profileUrl } = parseTrailblazerInput(rawInput);

    const student = await this.prisma.student.findUnique({
      where: { id: user.studentId },
      select: { id: true, userId: true, fullName: true },
    });
    if (!student || student.userId !== user.userId) {
      throw new NotFoundException('Authenticated student record not found.');
    }

    await this.ensureUniqueTrailblazerUsername(
      username,
      student.id,
      user.userId,
      Boolean(meta?.allowSharedByAdmin),
    );

    const live = await fetchPublicTrailheadProfile(username, this.logger);
    if (live.errorCode === 'NOT_FOUND') {
      throw new NotFoundException({
        message: `Trailhead profile "${username}" not found. Check your Trailblazer username and try again.`,
        fieldErrors: {
          trailblazerUsername: 'Trailhead profile not found for this username.',
        },
      });
    }

    const finalUsername = live.slug || username;
    const finalProfileUrl = `https://www.salesforce.com/trailblazer/${encodeURIComponent(finalUsername)}`;
    const now = new Date();
    const existing = await this.prisma.studentTrailheadProfile.findUnique({
      where: { studentId: student.id },
      include: {
        badges: { select: { badgeName: true } },
        certifications: { select: { certificationName: true } },
      },
    });

    const profile = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.userId },
        data: { trailblazerUsername: finalUsername },
      });

      if (existing) {
        return tx.studentTrailheadProfile.update({
          where: { id: existing.id },
          data: {
            trailblazerUsername: finalUsername,
            profileUrl: finalProfileUrl,
            profileVisibility: live.isPrivate ? 'PRIVATE' : 'PUBLIC',
            trailheadAccountId: live.trailheadAccountId || existing.trailheadAccountId,
            verificationStatus: 'CONNECTED',
            syncStatus: live.isPrivate
              ? 'MANUAL_IMPORT_ONLY'
              : live.payload
              ? existing.syncStatus
              : 'SYNC_FAILED',
            syncMessage: live.isPrivate
              ? 'Your Trailblazer profile is Private. Set it to Public on Trailhead to enable automatic sync.'
              : live.errorMessage || existing.syncMessage,
            lastVerifiedAt: now,
          },
        });
      }

      return tx.studentTrailheadProfile.create({
        data: {
          studentId: student.id,
          trailblazerUsername: finalUsername,
          profileUrl: finalProfileUrl,
          profileVisibility: live.isPrivate ? 'PRIVATE' : 'PUBLIC',
          trailheadAccountId: live.trailheadAccountId,
          verificationStatus: 'CONNECTED',
          syncStatus: live.isPrivate
            ? 'MANUAL_IMPORT_ONLY'
            : live.payload
            ? 'SYNCING'
            : 'SYNC_FAILED',
          syncSource: live.payload ? 'PUBLIC_TRAILHEAD_API' : 'NONE',
          syncMessage: live.isPrivate
            ? 'Your Trailblazer profile is Private. Set it to Public on Trailhead to enable automatic sync.'
            : live.errorMessage || 'Trailblazer profile verified.',
          lastVerifiedAt: now,
        },
      });
    });

    // Automatically synchronize public achievements without requiring any Sandbox connection
    if (live.found && !live.isPrivate && live.payload) {
      await persistTrailheadSyncPayload(this.prisma, {
        studentId: student.id,
        profile: {
          ...profile,
          badges: existing?.badges,
          certifications: existing?.certifications,
        },
        payload: live.payload,
        syncSource: 'PUBLIC_TRAILHEAD_API',
        syncMessage: 'Synchronized directly from public Trailblazer profile.',
      });
    }

    await this.auditLogs.logAction({
      userId: user.userId,
      studentId: student.id,
      action: 'TRAILHEAD_ACCOUNT_CONNECTED',
      metadata: {
        trailblazerUsername: finalUsername,
        profileUrl: finalProfileUrl,
        synced: Boolean(live.payload),
      },
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return this.getFullProfile(user);
  }

  async adminConnectAccount(
    studentId: string,
    rawInput: string,
    adminUserId: string,
    meta?: { ipAddress?: string; userAgent?: string; allowSharedByAdmin?: boolean },
  ) {
    const target = await this.prisma.student.findFirst({
      where: { id: studentId, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (!target) throw new NotFoundException('Target student not found.');

    return this.connectAccount(
      { userId: target.userId, studentId: target.id } as any,
      rawInput,
      { ...meta, allowSharedByAdmin: Boolean(meta?.allowSharedByAdmin) },
    );
  }

  async updateProfile(
    user: AuthenticatedContextUser,
    body: {
      trailblazerUsername?: string;
      profileVisibility?: string;
      profileImageUrl?: string | null;
      agentblazerStatus?: string | null;
    },
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    if (body.trailblazerUsername) {
      await this.connectAccount(user, body.trailblazerUsername, meta);
    }

    const existing = await this.prisma.studentTrailheadProfile.findUnique({
      where: { studentId: user.studentId },
    });
    if (!existing) {
      throw new BadRequestException('Connect a Trailblazer username before updating profile preferences.');
    }

    const updateData: any = {};
    if (body.profileVisibility && ['PUBLIC', 'PRIVATE', 'PORTAL_ONLY'].includes(body.profileVisibility)) {
      updateData.profileVisibility = body.profileVisibility;
    }
    if (body.profileImageUrl !== undefined) {
      updateData.profileImageUrl = body.profileImageUrl ? String(body.profileImageUrl).trim() : null;
    }
    if (body.agentblazerStatus !== undefined) {
      updateData.agentblazerStatus = body.agentblazerStatus ? String(body.agentblazerStatus).trim() : null;
    }

    if (Object.keys(updateData).length > 0) {
      await this.prisma.studentTrailheadProfile.update({
        where: { id: existing.id },
        data: updateData,
      });
    }

    return this.getFullProfile(user);
  }

  async disconnectAccount(
    user: AuthenticatedContextUser,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    await this.prisma.$transaction(async (tx) => {
      await tx.studentTrailheadProfile.deleteMany({
        where: { studentId: user.studentId! },
      });
      await tx.user.update({
        where: { id: user.userId },
        data: { trailblazerUsername: null },
      });
    });

    await this.auditLogs.logAction({
      userId: user.userId,
      studentId: user.studentId,
      action: 'TRAILHEAD_ACCOUNT_DISCONNECTED',
      ipAddress: meta?.ipAddress,
      userAgent: meta?.userAgent,
    });

    return {
      ok: true,
      connected: false,
      verificationStatus: 'NOT_CONNECTED',
      syncStatus: 'IDLE',
    };
  }

  async getFullProfile(user: AuthenticatedContextUser) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const student = await this.prisma.student.findUnique({
      where: { id: user.studentId },
      select: {
        id: true,
        studentId: true,
        fullName: true,
        verificationStatus: true,
        assignedSandboxId: true,
        batch: { select: { code: true, name: true } },
        college: { select: { name: true, code: true } },
        user: { select: { trailblazerUsername: true } },
      },
    });
    if (!student) throw new NotFoundException('Student profile not found.');

    let profile = await this.prisma.studentTrailheadProfile.findUnique({
      where: { studentId: student.id },
      include: {
        badges: { orderBy: [{ earnedAt: 'desc' }, { createdAt: 'desc' }] },
        certifications: { orderBy: [{ earnedAt: 'desc' }, { createdAt: 'desc' }] },
        skills: { orderBy: [{ proficiency: 'desc' }, { skillName: 'asc' }] },
        syncLogs: { orderBy: { syncedAt: 'desc' }, take: 5 },
      },
    });

    // Seamless auto-link if User.trailblazerUsername was saved earlier
    if (!profile && student.user?.trailblazerUsername) {
      const { username, profileUrl } = parseTrailblazerInput(student.user.trailblazerUsername);
      profile = await this.prisma.studentTrailheadProfile.create({
        data: {
          studentId: student.id,
          trailblazerUsername: username,
          profileUrl,
          verificationStatus: 'CONNECTED',
          syncStatus: 'IDLE',
          syncSource: 'NONE',
          syncMessage: 'Linked from your saved Trailblazer username.',
          lastVerifiedAt: new Date(),
        },
        include: {
          badges: { orderBy: [{ earnedAt: 'desc' }, { createdAt: 'desc' }] },
          certifications: { orderBy: [{ earnedAt: 'desc' }, { createdAt: 'desc' }] },
          skills: { orderBy: [{ proficiency: 'desc' }, { skillName: 'asc' }] },
          syncLogs: { orderBy: { syncedAt: 'desc' }, take: 5 },
        },
      });
    }

    // Automatically fetch live public Trailblazer data if linked & not yet synced (or stale > 15m)
    const isStale =
      profile &&
      profile.profileVisibility !== 'PRIVATE' &&
      (!profile.lastSyncedAt || Date.now() - profile.lastSyncedAt.getTime() > 15 * 60_000) &&
      profile.syncSource !== 'AUTHORIZED_IMPORT';

    if (profile && isStale && !process.env.VITEST) {
      const live = await fetchPublicTrailheadProfile(profile.trailblazerUsername, this.logger);
      if (live.found && !live.isPrivate && live.payload) {
        await persistTrailheadSyncPayload(this.prisma, {
          studentId: student.id,
          profile,
          payload: live.payload,
          syncSource: 'PUBLIC_TRAILHEAD_API',
          syncMessage: 'Synchronized directly from public Trailblazer profile.',
        });
        profile = await this.prisma.studentTrailheadProfile.findUnique({
          where: { studentId: student.id },
          include: {
            badges: { orderBy: [{ earnedAt: 'desc' }, { createdAt: 'desc' }] },
            certifications: { orderBy: [{ earnedAt: 'desc' }, { createdAt: 'desc' }] },
            skills: { orderBy: [{ proficiency: 'desc' }, { skillName: 'asc' }] },
            syncLogs: { orderBy: { syncedAt: 'desc' }, take: 5 },
          },
        });
      }
    }

    if (!profile) {
      return {
        connected: false,
        verificationStatus: 'NOT_CONNECTED',
        syncStatus: 'IDLE',
        student: {
          id: student.id,
          studentCode: student.studentId,
          fullName: student.fullName,
          batchCode: student.batch?.code || null,
          collegeName: student.college?.name || null,
        },
        profile: null,
        rankProgress: computeRankProgress(null, null, null),
        badges: [],
        superbadges: [],
        certifications: [],
        skills: [],
        syncLogs: [],
      };
    }

    const rankProgress = computeRankProgress(
      profile.totalPoints,
      profile.totalBadges,
      profile.currentRank,
    );

    const badges = profile.badges.map((b) => ({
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

    return {
      connected: true,
      verificationStatus: profile.verificationStatus,
      syncStatus: profile.syncStatus,
      syncSource: profile.syncSource,
      syncMessage: profile.syncMessage,
      student: {
        id: student.id,
        studentCode: student.studentId,
        fullName: student.fullName,
        batchCode: student.batch?.code || null,
        collegeName: student.college?.name || null,
      },
      profile: {
        id: profile.id,
        trailblazerUsername: profile.trailblazerUsername,
        profileUrl: profile.profileUrl,
        profileImageUrl: profile.profileImageUrl,
        profileVisibility: profile.profileVisibility,
        trailheadAccountId: profile.trailheadAccountId,
        currentRank: rankProgress.currentRank,
        agentblazerStatus: profile.agentblazerStatus,
        totalPoints: profile.totalPoints,
        totalBadges: profile.totalBadges,
        totalSuperbadges: profile.totalSuperbadges,
        totalTrailsCompleted: profile.totalTrailsCompleted,
        certificationCount: profile.certificationCount,
        communityStats: profile.communityStats || null,
        lastVerifiedAt: profile.lastVerifiedAt ? profile.lastVerifiedAt.toISOString() : null,
        lastSyncedAt: profile.lastSyncedAt ? profile.lastSyncedAt.toISOString() : null,
      },
      rankProgress,
      badges,
      superbadges: badges.filter((b) => b.isSuperbadge),
      certifications: profile.certifications.map((c) => ({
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
      })),
      skills: profile.skills.map((s) => ({
        id: s.id,
        skillName: s.skillName,
        skillCategory: s.skillCategory,
        proficiency: s.proficiency,
        relatedBadgesCount: s.relatedBadgesCount,
        relatedTrailsCount: s.relatedTrailsCount,
        sourceUrl: s.sourceUrl,
      })),
      syncLogs: profile.syncLogs.map((l) => ({
        id: l.id,
        status: l.status,
        syncSource: l.syncSource,
        pointsBefore: l.pointsBefore,
        pointsAfter: l.pointsAfter,
        pointsDelta:
          typeof l.pointsAfter === 'number' && typeof l.pointsBefore === 'number'
            ? l.pointsAfter - l.pointsBefore
            : null,
        badgesBefore: l.badgesBefore,
        badgesAfter: l.badgesAfter,
        badgesDelta:
          typeof l.badgesAfter === 'number' && typeof l.badgesBefore === 'number'
            ? l.badgesAfter - l.badgesBefore
            : null,
        newBadgesCount: l.newBadgesCount,
        newCertsCount: l.newCertsCount,
        rankBefore: l.rankBefore,
        rankAfter: l.rankAfter,
        message: l.message,
        syncedAt: l.syncedAt.toISOString(),
      })),
    };
  }
}
