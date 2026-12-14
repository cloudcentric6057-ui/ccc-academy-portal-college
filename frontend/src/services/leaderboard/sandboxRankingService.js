export const sandboxLoginsCategoryConfig = {
  id: 'logins',
  label: 'Sandbox logins (30d)',
  bannerLabel: 'sandbox logins (30d)',
  formatMetric: (row) =>
    row?.sandboxLogins30d !== null && row?.sandboxLogins30d !== undefined
      ? Number(row.sandboxLogins30d).toLocaleString()
      : '0',
  metricValue: (row) => row?.sandboxLogins30d ?? -1,
  secondaryValue: (row) => row?.totalSandboxLogins ?? -1,
  columns: [
    { key: 'rank', label: 'Rank', align: 'left' },
    { key: 'learner', label: 'Learner', align: 'left' },
    { key: 'batch', label: 'Batch', align: 'left' },
    { key: 'sandboxLogins30d', label: 'Sandbox logins (30d)', align: 'right' },
    { key: 'totalSandboxLogins', label: 'Total Sandbox logins', align: 'right' },
    { key: 'lastSandboxLoginAt', label: 'Last login', align: 'right' },
    { key: 'attendancePct', label: 'Attendance', align: 'right' },
    { key: 'trailheadPoints', label: 'Trailhead points', align: 'right' },
  ],
};
