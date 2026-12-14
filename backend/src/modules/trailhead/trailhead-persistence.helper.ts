import { PrismaService } from '../../prisma/prisma.service';
import { computeRankProgress } from './trailhead-rank.util';
import type { AuthorizedTrailheadImportPayload } from './trailhead-sync.service';

const ALLOWED_BADGE_CATEGORIES = new Set([
  'MODULES',
  'PROJECTS',
  'SUPERBADGES',
  'EVENT_COMMUNITY',
  'PEER_ASSESSMENT',
]);

export async function persistTrailheadSyncPayload(
  prisma: PrismaService,
  params: {
    studentId: string;
    profile: {
      id: string;
      profileUrl: string;
      profileImageUrl: string | null;
      currentRank: string | null;
      agentblazerStatus: string | null;
      trailheadAccountId: string | null;
      totalPoints: number | null;
      totalBadges: number | null;
      totalSuperbadges: number | null;
      totalTrailsCompleted: number | null;
      certificationCount: number | null;
      communityStats: any;
      badges?: Array<{ badgeName: string }>;
      certifications?: Array<{ certificationName: string }>;
    };
    payload: AuthorizedTrailheadImportPayload;
    syncSource: 'PUBLIC_TRAILHEAD_API' | 'AUTHORIZED_IMPORT' | 'ADMIN_VERIFIED';
    syncMessage: string;
  },
) {
  const { studentId, profile, payload, syncSource, syncMessage } = params;
  const pointsBefore = profile.totalPoints;
  const badgesBefore = profile.totalBadges;
  const rankBefore = profile.currentRank;

  const existingBadges =
    profile.badges ||
    (await prisma.studentTrailheadBadge.findMany({
      where: { studentId },
      select: { badgeName: true },
    }));
  const existingCerts =
    profile.certifications ||
    (await prisma.studentTrailheadCertification.findMany({
      where: { studentId },
      select: { certificationName: true },
    }));

  const existingBadgeNames = new Set(existingBadges.map((b) => b.badgeName.toLowerCase()));
  const existingCertNames = new Set(existingCerts.map((c) => c.certificationName.toLowerCase()));

  const normalizedBadges = Array.isArray(payload.badges)
    ? payload.badges.filter((b) => b && String(b.badgeName || '').trim())
    : [];
  const normalizedCerts = Array.isArray(payload.certifications)
    ? payload.certifications.filter((c) => c && String(c.certificationName || '').trim())
    : [];
  const normalizedSkills = Array.isArray(payload.skills)
    ? payload.skills.filter((s) => s && String(s.skillName || '').trim())
    : [];

  const totalPoints =
    typeof payload.totalPoints === 'number' && Number.isFinite(payload.totalPoints)
      ? Math.max(0, Math.round(payload.totalPoints))
      : profile.totalPoints;
  const totalBadges =
    typeof payload.totalBadges === 'number' && Number.isFinite(payload.totalBadges)
      ? Math.max(0, Math.round(payload.totalBadges))
      : normalizedBadges.length > 0
      ? normalizedBadges.length
      : profile.totalBadges;
  const superbadgeItemsCount = normalizedBadges.filter(
    (b) => b.isSuperbadge || b.badgeCategory === 'SUPERBADGES',
  ).length;
  const totalSuperbadges =
    typeof payload.totalSuperbadges === 'number' && Number.isFinite(payload.totalSuperbadges)
      ? Math.max(0, Math.round(payload.totalSuperbadges))
      : superbadgeItemsCount > 0
      ? superbadgeItemsCount
      : profile.totalSuperbadges;
  const totalTrailsCompleted =
    typeof payload.totalTrailsCompleted === 'number' &&
    Number.isFinite(payload.totalTrailsCompleted)
      ? Math.max(0, Math.round(payload.totalTrailsCompleted))
      : profile.totalTrailsCompleted;
  const certificationCount =
    typeof payload.certificationCount === 'number' && Number.isFinite(payload.certificationCount)
      ? Math.max(0, Math.round(payload.certificationCount))
      : normalizedCerts.length > 0
      ? normalizedCerts.length
      : profile.certificationCount;

  const computedRank = computeRankProgress(totalPoints, totalBadges, payload.currentRank || null);
  const now = new Date();

  let newBadgesCount = 0;
  let newCertsCount = 0;

  await prisma.$transaction(async (tx) => {
    for (const b of normalizedBadges) {
      const name = String(b.badgeName).trim();
      const catRaw = String(
        b.badgeCategory || (b.isSuperbadge ? 'SUPERBADGES' : 'MODULES'),
      ).toUpperCase();
      const badgeCategory = ALLOWED_BADGE_CATEGORIES.has(catRaw) ? catRaw : 'MODULES';
      const isSuper = Boolean(b.isSuperbadge || badgeCategory === 'SUPERBADGES');
      if (!existingBadgeNames.has(name.toLowerCase())) newBadgesCount += 1;

      await tx.studentTrailheadBadge.upsert({
        where: {
          studentId_badgeName: { studentId, badgeName: name },
        },
        create: {
          studentId,
          profileId: profile.id,
          badgeName: name,
          badgeImageUrl: b.badgeImageUrl || null,
          badgeDescription: b.badgeDescription || null,
          badgeCategory,
          pointsAwarded: typeof b.pointsAwarded === 'number' ? b.pointsAwarded : null,
          earnedAt: b.earnedAt ? new Date(b.earnedAt) : null,
          skills: Array.isArray(b.skills) ? b.skills : [],
          sourceUrl: b.sourceUrl || profile.profileUrl,
          isSuperbadge: isSuper,
        },
        update: {
          badgeImageUrl: b.badgeImageUrl || null,
          badgeDescription: b.badgeDescription || null,
          badgeCategory,
          pointsAwarded: typeof b.pointsAwarded === 'number' ? b.pointsAwarded : null,
          earnedAt: b.earnedAt ? new Date(b.earnedAt) : null,
          skills: Array.isArray(b.skills) ? b.skills : [],
          sourceUrl: b.sourceUrl || profile.profileUrl,
          isSuperbadge: isSuper,
        },
      });
    }

    for (const c of normalizedCerts) {
      const name = String(c.certificationName).trim();
      if (!existingCertNames.has(name.toLowerCase())) newCertsCount += 1;
      const authorizedStatus = Boolean(c.statusAuthorized) && Boolean(c.certificationStatus);

      await tx.studentTrailheadCertification.upsert({
        where: {
          studentId_certificationName: { studentId, certificationName: name },
        },
        create: {
          studentId,
          profileId: profile.id,
          certificationName: name,
          certificationCategory: String(c.certificationCategory || 'Salesforce Certification').trim(),
          certificationImageUrl: c.certificationImageUrl || null,
          certificationDescription: c.certificationDescription || null,
          earnedAt: c.earnedAt ? new Date(c.earnedAt) : null,
          verificationUrl: c.verificationUrl || profile.profileUrl,
          certificationStatus: authorizedStatus ? String(c.certificationStatus).trim() : null,
          statusAuthorized: authorizedStatus,
          lastVerifiedAt: now,
        },
        update: {
          certificationCategory: String(c.certificationCategory || 'Salesforce Certification').trim(),
          certificationImageUrl: c.certificationImageUrl || null,
          certificationDescription: c.certificationDescription || null,
          earnedAt: c.earnedAt ? new Date(c.earnedAt) : null,
          verificationUrl: c.verificationUrl || profile.profileUrl,
          certificationStatus: authorizedStatus ? String(c.certificationStatus).trim() : null,
          statusAuthorized: authorizedStatus,
          lastVerifiedAt: now,
        },
      });
    }

    for (const s of normalizedSkills) {
      const skillName = String(s.skillName).trim();
      await tx.studentTrailheadSkill.upsert({
        where: {
          studentId_skillName: { studentId, skillName },
        },
        create: {
          studentId,
          profileId: profile.id,
          skillName,
          skillCategory: s.skillCategory || null,
          proficiency:
            typeof s.proficiency === 'number' ? Math.min(100, Math.max(0, s.proficiency)) : null,
          relatedBadgesCount: typeof s.relatedBadgesCount === 'number' ? s.relatedBadgesCount : null,
          relatedTrailsCount: typeof s.relatedTrailsCount === 'number' ? s.relatedTrailsCount : null,
          sourceUrl: s.sourceUrl || profile.profileUrl,
        },
        update: {
          skillCategory: s.skillCategory || null,
          proficiency:
            typeof s.proficiency === 'number' ? Math.min(100, Math.max(0, s.proficiency)) : null,
          relatedBadgesCount: typeof s.relatedBadgesCount === 'number' ? s.relatedBadgesCount : null,
          relatedTrailsCount: typeof s.relatedTrailsCount === 'number' ? s.relatedTrailsCount : null,
          sourceUrl: s.sourceUrl || profile.profileUrl,
        },
      });
    }

    await tx.studentTrailheadProfile.update({
      where: { id: profile.id },
      data: {
        profileVisibility: 'PUBLIC',
        profileImageUrl:
          payload.profileImageUrl !== undefined ? payload.profileImageUrl : profile.profileImageUrl,
        currentRank: computedRank.currentRank,
        agentblazerStatus:
          payload.agentblazerStatus !== undefined
            ? payload.agentblazerStatus
            : profile.agentblazerStatus,
        trailheadAccountId:
          payload.trailheadAccountId !== undefined
            ? payload.trailheadAccountId
            : profile.trailheadAccountId,
        totalPoints,
        totalBadges,
        totalSuperbadges,
        totalTrailsCompleted,
        certificationCount,
        communityStats:
          payload.communityStats !== undefined
            ? payload.communityStats
            : (profile.communityStats as any) ?? undefined,
        verificationStatus: 'CONNECTED',
        syncStatus: 'SYNCED',
        syncSource,
        syncMessage,
        lastVerifiedAt: now,
        lastSyncedAt: now,
      },
    });

    await tx.studentTrailheadSyncLog.create({
      data: {
        studentId,
        profileId: profile.id,
        status: 'SYNCED',
        syncSource,
        pointsBefore,
        pointsAfter: totalPoints,
        badgesBefore,
        badgesAfter: totalBadges,
        newBadgesCount,
        newCertsCount,
        rankBefore,
        rankAfter: computedRank.currentRank,
        message: syncMessage,
      },
    });
  });

  return { newBadgesCount, newCertsCount, totalPoints, totalBadges };
}
