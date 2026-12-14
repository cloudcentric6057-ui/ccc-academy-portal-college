export function sortBadgesNewestFirst(badges = []) {
  return [...(Array.isArray(badges) ? badges : [])].sort((a, b) => {
    const ta = a?.earnedAt ? new Date(a.earnedAt).getTime() : 0;
    const tb = b?.earnedAt ? new Date(b.earnedAt).getTime() : 0;
    return tb - ta;
  });
}

export function formatTrailheadSummary(trailhead) {
  if (!trailhead) {
    return {
      configured: false,
      username: null,
      status: 'NOT_CONFIGURED',
      points: null,
      badgesCount: null,
      rankTitle: null,
      recentBadges: [],
    };
  }
  return {
    ...trailhead,
    recentBadges: sortBadgesNewestFirst(trailhead.recentBadges),
  };
}
