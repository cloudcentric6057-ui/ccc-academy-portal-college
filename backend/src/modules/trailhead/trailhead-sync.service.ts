import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';
import { SalesforceVerificationService } from '../salesforce-api/salesforce-verification.service';
import { TrailheadProfileService } from './trailhead-profile.service';
import { fetchPublicTrailheadProfile } from './trailhead-public.client';
import { persistTrailheadSyncPayload } from './trailhead-persistence.helper';

export interface AuthorizedTrailheadImportPayload {
  profileImageUrl?: string | null;
  currentRank?: string | null;
  agentblazerStatus?: string | null;
  totalPoints?: number | null;
  totalBadges?: number | null;
  totalSuperbadges?: number | null;
  totalTrailsCompleted?: number | null;
  certificationCount?: number | null;
  trailheadAccountId?: string | null;
  communityStats?: Record<string, any> | null;
  badges?: Array<{
    badgeName: string;
    badgeImageUrl?: string | null;
    badgeDescription?: string | null;
    badgeCategory?: string;
    pointsAwarded?: number | null;
    earnedAt?: string | null;
    skills?: string[];
    sourceUrl?: string | null;
    isSuperbadge?: boolean;
  }>;
  certifications?: Array<{
    certificationName: string;
    certificationCategory: string;
    certificationImageUrl?: string | null;
    certificationDescription?: string | null;
    earnedAt?: string | null;
    verificationUrl?: string | null;
    certificationStatus?: string | null;
    statusAuthorized?: boolean;
  }>;
  skills?: Array<{
    skillName: string;
    skillCategory?: string | null;
    proficiency?: number | null;
    relatedBadgesCount?: number | null;
    relatedTrailsCount?: number | null;
    sourceUrl?: string | null;
  }>;
}

@Injectable()
export class TrailheadSyncService {
  private readonly logger = new Logger(TrailheadSyncService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLogs: AuditLogsService,
    private readonly profileService: TrailheadProfileService,
    @Optional() private readonly sfVerification?: SalesforceVerificationService,
  ) {}

  async syncTrailheadData(
    user: AuthenticatedContextUser,
    importData?: AuthorizedTrailheadImportPayload,
    meta?: { ipAddress?: string; userAgent?: string },
  ) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const profile = await this.prisma.studentTrailheadProfile.findUnique({
      where: { studentId: user.studentId },
      include: {
        badges: { select: { badgeName: true } },
        certifications: { select: { certificationName: true } },
      },
    });
    if (!profile) {
      throw new BadRequestException(
        'No Trailblazer account is connected yet. Connect your Trailblazer username in My Profile first.',
      );
    }

    // Path 1: Authorized manual import supplied explicitly
    if (importData && typeof importData === 'object') {
      const summary = await persistTrailheadSyncPayload(this.prisma, {
        studentId: user.studentId,
        profile,
        payload: importData,
        syncSource: 'AUTHORIZED_IMPORT',
        syncMessage: 'Synchronized from authorized Trailhead export.',
      });

      await this.auditLogs.logAction({
        userId: user.userId,
        studentId: user.studentId,
        action: 'TRAILHEAD_AUTHORIZED_IMPORT_SYNCED',
        metadata: summary,
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });

      return this.profileService.getFullProfile(user);
    }

    // Path 2: Direct public Trailblazer profile synchronization (no Salesforce Sandbox required)
    const live = await fetchPublicTrailheadProfile(profile.trailblazerUsername, this.logger);

    if (live.found && !live.isPrivate && live.payload) {
      const summary = await persistTrailheadSyncPayload(this.prisma, {
        studentId: user.studentId,
        profile,
        payload: live.payload,
        syncSource: 'PUBLIC_TRAILHEAD_API',
        syncMessage: `Synchronized directly from public Trailblazer profile (@${profile.trailblazerUsername}).`,
      });

      await this.auditLogs.logAction({
        userId: user.userId,
        studentId: user.studentId,
        action: 'TRAILHEAD_PUBLIC_SYNC_COMPLETED',
        metadata: {
          trailblazerUsername: profile.trailblazerUsername,
          ...summary,
        },
        ipAddress: meta?.ipAddress,
        userAgent: meta?.userAgent,
      });

      return this.profileService.getFullProfile(user);
    }

    // Non-destructive failure handling: preserve previously verified metrics
    const errMsg =
      live.errorCode === 'NOT_FOUND'
        ? `Trailhead profile "@${profile.trailblazerUsername}" was not found.`
        : live.errorCode === 'PRIVATE_PROFILE'
        ? 'Your Trailblazer profile is set to Private. Make it Public or import verified data.'
        : live.errorMessage || 'Unable to sync public Trailhead profile right now. Previously verified data preserved.';

    await this.prisma.$transaction(async (tx) => {
      await tx.studentTrailheadProfile.update({
        where: { id: profile.id },
        data: {
          profileVisibility: live.isPrivate ? 'PRIVATE' : profile.profileVisibility,
          verificationStatus: live.errorCode === 'NOT_FOUND' ? 'PROFILE_NOT_FOUND' : profile.verificationStatus,
          syncStatus: 'SYNC_FAILED',
          syncMessage: errMsg,
        },
      });
      await tx.studentTrailheadSyncLog.create({
        data: {
          studentId: user.studentId!,
          profileId: profile.id,
          status: 'SYNC_FAILED',
          syncSource: 'PUBLIC_TRAILHEAD_API',
          pointsBefore: profile.totalPoints,
          pointsAfter: profile.totalPoints,
          badgesBefore: profile.totalBadges,
          badgesAfter: profile.totalBadges,
          newBadgesCount: 0,
          newCertsCount: 0,
          rankBefore: profile.currentRank,
          rankAfter: profile.currentRank,
          message: errMsg,
        },
      });
    });

    return this.profileService.getFullProfile(user);
  }

  async getSyncStatus(user: AuthenticatedContextUser) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const profile = await this.prisma.studentTrailheadProfile.findUnique({
      where: { studentId: user.studentId },
      include: { syncLogs: { orderBy: { syncedAt: 'desc' }, take: 5 } },
    });

    if (!profile) {
      return {
        connected: false,
        verificationStatus: 'NOT_CONNECTED',
        syncStatus: 'IDLE',
        syncSource: 'NONE',
        lastVerifiedAt: null,
        lastSyncedAt: null,
        message: 'No Trailblazer profile connected yet.',
        logs: [],
      };
    }

    return {
      connected: true,
      verificationStatus: profile.verificationStatus,
      syncStatus: profile.syncStatus,
      syncSource: profile.syncSource,
      lastVerifiedAt: profile.lastVerifiedAt ? profile.lastVerifiedAt.toISOString() : null,
      lastSyncedAt: profile.lastSyncedAt ? profile.lastSyncedAt.toISOString() : null,
      message: profile.syncMessage,
      logs: profile.syncLogs.map((l) => ({
        id: l.id,
        status: l.status,
        syncSource: l.syncSource,
        newBadgesCount: l.newBadgesCount,
        newCertsCount: l.newCertsCount,
        message: l.message,
        syncedAt: l.syncedAt.toISOString(),
      })),
    };
  }
}
