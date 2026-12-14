export function buildBatchComparisonItems(batchComparison) {
  const tp = batchComparison?.trailheadPoints || {};
  const sl = batchComparison?.sandboxLogins30d || {};
  const att = batchComparison?.attendancePct || {};

  return [
    {
      id: 'trailheadPoints',
      label: 'Trailhead points',
      student: tp.student ?? null,
      batchAvg: tp.batchAvg ?? null,
      unit: '',
    },
    {
      id: 'sandboxLogins30d',
      label: 'Sandbox logins (30d)',
      student: sl.student ?? null,
      batchAvg: sl.batchAvg ?? null,
      unit: '',
    },
    {
      id: 'attendancePct',
      label: 'Attendance %',
      student: att.student ?? null,
      batchAvg: att.batchAvg ?? null,
      unit: '%',
    },
  ];
}
