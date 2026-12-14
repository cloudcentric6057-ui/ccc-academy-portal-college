import { BadRequestException } from '@nestjs/common';

export interface RankTier {
  name: string;
  minPoints: number;
  minBadges: number;
}

export const TRAILBLAZER_RANKS: RankTier[] = [
  { name: 'Scout', minPoints: 0, minBadges: 0 },
  { name: 'Hiker', minPoints: 200, minBadges: 1 },
  { name: 'Explorer', minPoints: 3000, minBadges: 5 },
  { name: 'Adventurer', minPoints: 9000, minBadges: 10 },
  { name: 'Mountaineer', minPoints: 18000, minBadges: 25 },
  { name: 'Expeditioner', minPoints: 35000, minBadges: 50 },
  { name: 'Ranger', minPoints: 50000, minBadges: 100 },
  { name: 'Double Star Ranger', minPoints: 100000, minBadges: 200 },
  { name: 'Triple Star Ranger', minPoints: 150000, minBadges: 300 },
  { name: 'Four Star Ranger', minPoints: 200000, minBadges: 400 },
  { name: 'Five Star Ranger', minPoints: 250000, minBadges: 500 },
  { name: 'All Star Ranger', minPoints: 300000, minBadges: 600 },
];

const HANDLE_REGEX = /^[A-Za-z0-9._-]{2,80}$/;

export function parseTrailblazerInput(rawInput: string): {
  username: string;
  profileUrl: string;
} {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    throw new BadRequestException('Trailblazer username or profile URL is required.');
  }

  let candidate = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new BadRequestException('Enter a valid Trailblazer profile URL or username.');
    }
    const host = parsed.hostname.toLowerCase();
    const isSalesforceHost =
      host === 'salesforce.com' ||
      host === 'www.salesforce.com' ||
      host === 'trailblazer.me' ||
      host === 'www.trailblazer.me';
    if (!isSalesforceHost) {
      throw new BadRequestException(
        'Trailblazer URL must point to salesforce.com/trailblazer/<username> or trailblazer.me/id/<username>.',
      );
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length >= 2 && (parts[0].toLowerCase() === 'trailblazer' || parts[0].toLowerCase() === 'id')) {
      candidate = parts[1];
    } else if (parts.length === 1 && parts[0].toLowerCase() !== 'trailblazer') {
      candidate = parts[0];
    } else {
      throw new BadRequestException('Could not extract Trailblazer username from URL.');
    }
  } else {
    candidate = candidate.replace(/^@/, '');
  }

  if (!HANDLE_REGEX.test(candidate)) {
    throw new BadRequestException(
      'Trailblazer username must be 2–80 characters using letters, numbers, dots, hyphens, or underscores.',
    );
  }

  const username = candidate;
  return {
    username,
    profileUrl: `https://www.salesforce.com/trailblazer/${encodeURIComponent(username)}`,
  };
}

export function computeRankProgress(
  points: number | null | undefined,
  badgesCount: number | null | undefined,
  explicitRank?: string | null,
) {
  const hasPoints = typeof points === 'number' && Number.isFinite(points);
  const hasBadges = typeof badgesCount === 'number' && Number.isFinite(badgesCount);

  if (!hasPoints) {
    return {
      currentRank: explicitRank || null,
      nextRank: null,
      pointsToNextRank: null,
      badgesToNextRank: null,
      progressPct: null,
      currentTierMinPoints: null,
      nextTierMinPoints: null,
    };
  }

  const pts = points as number;
  const bdgs = hasBadges ? (badgesCount as number) : 0;

  let currentIdx = 0;
  for (let i = 0; i < TRAILBLAZER_RANKS.length; i += 1) {
    const tier = TRAILBLAZER_RANKS[i];
    if (pts >= tier.minPoints && (!hasBadges || bdgs >= tier.minBadges)) {
      currentIdx = i;
    }
  }

  const currentTier = TRAILBLAZER_RANKS[currentIdx];
  const nextTier = TRAILBLAZER_RANKS[currentIdx + 1] || null;
  const currentRank = explicitRank || currentTier.name;

  if (!nextTier) {
    return {
      currentRank,
      nextRank: null,
      pointsToNextRank: 0,
      badgesToNextRank: 0,
      progressPct: 100,
      currentTierMinPoints: currentTier.minPoints,
      nextTierMinPoints: currentTier.minPoints,
    };
  }

  const span = Math.max(1, nextTier.minPoints - currentTier.minPoints);
  const earnedInTier = Math.max(0, pts - currentTier.minPoints);
  const progressPct = Math.min(99, Math.max(0, Math.round((earnedInTier / span) * 100)));

  return {
    currentRank,
    nextRank: nextTier.name,
    pointsToNextRank: Math.max(0, nextTier.minPoints - pts),
    badgesToNextRank: hasBadges ? Math.max(0, nextTier.minBadges - bdgs) : null,
    progressPct,
    currentTierMinPoints: currentTier.minPoints,
    nextTierMinPoints: nextTier.minPoints,
  };
}
