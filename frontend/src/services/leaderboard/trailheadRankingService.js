export const trailheadPointsCategoryConfig = {
  id: 'points',
  label: 'Trailhead points',
  bannerLabel: 'Trailhead points',
  formatMetric: (row) =>
    row?.trailheadPoints !== null && row?.trailheadPoints !== undefined
      ? Number(row.trailheadPoints).toLocaleString()
      : '—',
  metricValue: (row) => row?.trailheadPoints ?? -1,
  secondaryValue: (row) => row?.badgesCount ?? -1,
  columns: [
    { key: 'rank', label: 'Rank', align: 'left' },
    { key: 'learner', label: 'Learner', align: 'left' },
    { key: 'batch', label: 'Batch', align: 'left' },
    { key: 'trailheadPoints', label: 'Trailhead points', align: 'right' },
    { key: 'trailheadRank', label: 'Trailhead rank', align: 'center' },
    { key: 'badgesCount', label: 'Badges', align: 'right' },
    { key: 'attendancePct', label: 'Attendance', align: 'right' },
    { key: 'sandboxLogins30d', label: 'Sandbox logins (30d)', align: 'right' },
  ],
};

export const badgesCategoryConfig = {
  id: 'badges',
  label: 'Badges',
  bannerLabel: 'earned badges',
  formatMetric: (row) =>
    row?.badgesCount !== null && row?.badgesCount !== undefined
      ? Number(row.badgesCount).toLocaleString()
      : '—',
  metricValue: (row) => row?.badgesCount ?? -1,
  secondaryValue: (row) => row?.superbadgesCount ?? row?.trailheadPoints ?? -1,
  columns: [
    { key: 'rank', label: 'Rank', align: 'left' },
    { key: 'learner', label: 'Learner', align: 'left' },
    { key: 'batch', label: 'Batch', align: 'left' },
    { key: 'badgesCount', label: 'Badges earned', align: 'right' },
    { key: 'superbadgesCount', label: 'Superbadges', align: 'right' },
    { key: 'trailheadPoints', label: 'Trailhead points', align: 'right' },
    { key: 'trailheadRank', label: 'Trailhead rank', align: 'center' },
    { key: 'attendancePct', label: 'Attendance', align: 'right' },
  ],
};
