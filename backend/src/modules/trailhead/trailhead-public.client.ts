import { Logger } from '@nestjs/common';
import type { AuthorizedTrailheadImportPayload } from './trailhead-sync.service';

const PROFILE_GRAPHQL_URL = 'https://profile.api.trailhead.com/graphql';
const COMMUNITY_GRAPHQL_URL = 'https://community.api.trailhead.com/graphql';

export interface PublicTrailheadFetchResult {
  found: boolean;
  isPrivate: boolean;
  trailheadAccountId: string | null;
  slug: string;
  payload: AuthorizedTrailheadImportPayload | null;
  errorCode?: 'NOT_FOUND' | 'PRIVATE_PROFILE' | 'UNAVAILABLE';
  errorMessage?: string;
}

const PUBLIC_PROFILE_QUERY = `
  query PublicTrailheadFull($slug: String!) {
    profile(slug: $slug) {
      __typename
      ... on PublicProfile {
        id
        slug
        trailheadStats {
          earnedPointsSum
          earnedBadgesCount
          completedTrailCount
          superbadgeCount
          rank {
            title
            requiredPointsSum
            requiredBadgesCount
            imageUrl
          }
          nextRank {
            title
            requiredPointsSum
            requiredBadgesCount
            imageUrl
          }
          learnerStatusLevels {
            statusName
            title
            level
            imageUrl
            completedAt
            progress
            edition
            medalImageUrl
            active
          }
        }
        earnedSkills {
          id
          earnedPointsSum
          itemProgressEntryCount
          skill {
            id
            apiName
            name
          }
        }
        credential {
          certifications {
            title
            product
            publicDescription
            dateCompleted
            dateExpired
            logoUrl
            infoUrl
            status {
              title
              expired
            }
          }
        }
        earnedAwards(first: 100) {
          edges {
            node {
              __typename
              id
              award {
                id
                title
                type
                icon
                content {
                  webUrl
                  description
                }
              }
            }
          }
        }
      }
    }
  }
`;

const PUBLIC_COMMUNITY_QUERY = `
  query PublicComm($userSlug: ID!) {
    profileData(userSlug: $userSlug) {
      communityUserId
      questionAndAnswersStats {
        answersCount
        bestAnswersCount
        questionsCount
      }
      communityConnections {
        followers { totalCount }
        following { totalCount }
        groups { totalCount }
      }
    }
  }
`;

function mapAwardCategory(rawType?: string | null): string {
  const upper = String(rawType || '').toUpperCase();
  if (upper.includes('SUPER')) return 'SUPERBADGES';
  if (upper.includes('PROJECT')) return 'PROJECTS';
  if (upper.includes('EVENT') || upper.includes('COMMUNITY')) return 'EVENT_COMMUNITY';
  if (upper.includes('PEER')) return 'PEER_ASSESSMENT';
  return 'MODULES';
}

export async function fetchPublicTrailheadProfile(
  slug: string,
  logger?: Logger,
): Promise<PublicTrailheadFetchResult> {
  const cleanSlug = String(slug || '').trim().replace(/^@/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const [profileRes, communityRes] = await Promise.allSettled([
      fetch(PROFILE_GRAPHQL_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          operationName: 'PublicTrailheadFull',
          query: PUBLIC_PROFILE_QUERY,
          variables: { slug: cleanSlug },
        }),
        signal: controller.signal,
      }),
      fetch(COMMUNITY_GRAPHQL_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          operationName: 'PublicComm',
          query: PUBLIC_COMMUNITY_QUERY,
          variables: { userSlug: cleanSlug },
        }),
        signal: controller.signal,
      }),
    ]);

    if (profileRes.status !== 'fulfilled') {
      return {
        found: false,
        isPrivate: false,
        trailheadAccountId: null,
        slug: cleanSlug,
        payload: null,
        errorCode: 'UNAVAILABLE',
        errorMessage: 'Unable to reach Salesforce Trailhead public profile API right now.',
      };
    }

    const res = profileRes.value;
    if (!res.ok) {
      return {
        found: false,
        isPrivate: false,
        trailheadAccountId: null,
        slug: cleanSlug,
        payload: null,
        errorCode: res.status === 404 ? 'NOT_FOUND' : 'UNAVAILABLE',
        errorMessage:
          res.status === 404
            ? `Trailhead profile "${cleanSlug}" was not found.`
            : `Trailhead service responded with status ${res.status}.`,
      };
    }

    const json: any = await res.json().catch(() => null);
    const notFoundErr = Array.isArray(json?.errors)
      ? json.errors.find(
          (e: any) =>
            e?.extensions?.code === 'NOT_FOUND' ||
            e?.extensions?.statusCode === 404 ||
            String(e?.message || '').toLowerCase().includes('not be found'),
        )
      : null;

    if (notFoundErr || !json?.data?.profile) {
      return {
        found: false,
        isPrivate: false,
        trailheadAccountId: null,
        slug: cleanSlug,
        payload: null,
        errorCode: 'NOT_FOUND',
        errorMessage: `Trailhead profile "${cleanSlug}" could not be found.`,
      };
    }

    const prof = json.data.profile;
    if (prof.__typename === 'PrivateProfile') {
      return {
        found: true,
        isPrivate: true,
        trailheadAccountId: prof.id || null,
        slug: cleanSlug,
        payload: null,
        errorCode: 'PRIVATE_PROFILE',
        errorMessage: 'This Trailblazer profile is set to Private.',
      };
    }

    const stats = prof.trailheadStats || {};
    const statusLevels: any[] = Array.isArray(stats.learnerStatusLevels) ? stats.learnerStatusLevels : [];
    const highestAgentblazer =
      statusLevels.find((l) => l.statusName === 'Agentblazer' && l.completedAt) ||
      statusLevels.find((l) => l.statusName === 'Agentblazer' && l.active) ||
      null;

    const awardsEdges: any[] = Array.isArray(prof.earnedAwards?.edges) ? prof.earnedAwards.edges : [];
    const badges = awardsEdges
      .map((edge: any) => {
        const node = edge?.node || {};
        const award = node.award || {};
        const badgeCategory = mapAwardCategory(award.type);
        return {
          badgeName: String(award.title || '').trim(),
          badgeImageUrl: award.icon || null,
          badgeDescription: award.content?.description || null,
          badgeCategory,
          pointsAwarded: null,
          earnedAt: null,
          skills: [],
          sourceUrl: award.content?.webUrl || null,
          isSuperbadge: badgeCategory === 'SUPERBADGES',
        };
      })
      .filter((b) => b.badgeName);

    const certsRaw: any[] = Array.isArray(prof.credential?.certifications)
      ? prof.credential.certifications
      : [];
    const certifications = certsRaw
      .map((c: any) => ({
        certificationName: String(c?.title || '').trim(),
        certificationCategory: String(c?.product || 'Salesforce Certification').trim(),
        certificationImageUrl: c?.logoUrl || null,
        certificationDescription: c?.publicDescription || null,
        earnedAt: c?.dateCompleted || null,
        verificationUrl: c?.infoUrl || null,
        certificationStatus: c?.status?.title ? String(c.status.title) : null,
        statusAuthorized: Boolean(c?.status?.title),
      }))
      .filter((c) => c.certificationName);

    const skillsRaw: any[] = Array.isArray(prof.earnedSkills) ? prof.earnedSkills : [];
    const maxSkillPts = skillsRaw.reduce(
      (max, s) => Math.max(max, Number(s?.earnedPointsSum || 0)),
      0,
    );
    const skills = skillsRaw
      .map((s: any) => {
        const pts = typeof s?.earnedPointsSum === 'number' ? s.earnedPointsSum : null;
        const profPct =
          pts !== null && maxSkillPts > 0
            ? Math.max(15, Math.min(100, Math.round((pts / maxSkillPts) * 100)))
            : null;
        return {
          skillName: String(s?.skill?.name || '').trim(),
          skillCategory: typeof pts === 'number' ? `${pts.toLocaleString()} pts earned` : 'Trailhead Skill',
          proficiency: profPct,
          relatedBadgesCount:
            typeof s?.itemProgressEntryCount === 'number' ? s.itemProgressEntryCount : null,
          relatedTrailsCount: null,
          sourceUrl: `https://www.salesforce.com/trailblazer/${encodeURIComponent(cleanSlug)}`,
        };
      })
      .filter((s) => s.skillName);

    let communityStats: Record<string, any> | null = null;
    if (communityRes.status === 'fulfilled' && communityRes.value.ok) {
      const commJson: any = await communityRes.value.json().catch(() => null);
      const pd = commJson?.data?.profileData;
      if (pd) {
        const qa = pd.questionAndAnswersStats || {};
        const conn = pd.communityConnections || {};
        communityStats = {
          questionsAsked: typeof qa.questionsCount === 'number' ? qa.questionsCount : null,
          questionsAnswered: typeof qa.answersCount === 'number' ? qa.answersCount : null,
          bestAnswers: typeof qa.bestAnswersCount === 'number' ? qa.bestAnswersCount : null,
          followers: typeof conn.followers?.totalCount === 'number' ? conn.followers.totalCount : null,
          following: typeof conn.following?.totalCount === 'number' ? conn.following.totalCount : null,
          groupsCount: typeof conn.groups?.totalCount === 'number' ? conn.groups.totalCount : null,
          stampsCount: null,
        };
      }
    }

    return {
      found: true,
      isPrivate: false,
      trailheadAccountId: prof.id || null,
      slug: prof.slug || cleanSlug,
      payload: {
        trailheadAccountId: prof.id || null,
        currentRank: stats.rank?.title || null,
        agentblazerStatus: highestAgentblazer?.title || null,
        totalPoints: typeof stats.earnedPointsSum === 'number' ? stats.earnedPointsSum : null,
        totalBadges: typeof stats.earnedBadgesCount === 'number' ? stats.earnedBadgesCount : null,
        totalSuperbadges: typeof stats.superbadgeCount === 'number' ? stats.superbadgeCount : null,
        totalTrailsCompleted:
          typeof stats.completedTrailCount === 'number' ? stats.completedTrailCount : null,
        certificationCount: certifications.length,
        communityStats,
        badges,
        certifications,
        skills,
      },
    };
  } catch (err: any) {
    logger?.warn(`Public Trailhead lookup failed for @${cleanSlug}: ${err?.message || 'network error'}`);
    return {
      found: false,
      isPrivate: false,
      trailheadAccountId: null,
      slug: cleanSlug,
      payload: null,
      errorCode: 'UNAVAILABLE',
      errorMessage: 'Unable to fetch public Trailhead profile right now.',
    };
  } finally {
    clearTimeout(timeout);
  }
}
