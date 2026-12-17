export const attendanceCategoryConfig = {
  id: 'attendance',
  label: 'Attendance %',
  bannerLabel: 'attendance %',
  formatMetric: (row) => (row?.attendancePct !== null && row?.attendancePct !== undefined ? `${row.attendancePct}%` : '—'),
  metricValue: (row) => row?.attendancePct ?? -1,
  secondaryValue: (row) => row?.sessionsAttended ?? row?.trailheadPoints ?? -1,
  columns: [
    { key: 'rank', label: 'Rank', align: 'left' },
    { key: 'learner', label: 'Learner', align: 'left' },
    { key: 'batch', label: 'Batch', align: 'left' },
    { key: 'attendancePct', label: 'Attendance', align: 'right' },
    { key: 'totalSessions', label: 'Total sessions', align: 'right' },
    { key: 'sessionsAttended', label: 'Sessions attended', align: 'right' },
    { key: 'trailheadPoints', label: 'Trailhead points', align: 'right' },
    { key: 'badgesCount', label: 'Badges', align: 'right' },
  ],
};
