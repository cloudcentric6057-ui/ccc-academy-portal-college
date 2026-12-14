export function formatSandboxLoginSummary(sandboxLogins) {
  if (!sandboxLogins) {
    return {
      total: 0,
      last7Days: 0,
      last30Days: 0,
      currentStreakDays: 0,
      lastLoginAt: null,
      weekly: [],
      heatmap90Days: [],
    };
  }
  return {
    total: Number(sandboxLogins.total) || 0,
    last7Days: Number(sandboxLogins.last7Days) || 0,
    last30Days: Number(sandboxLogins.last30Days) || 0,
    currentStreakDays: Number(sandboxLogins.currentStreakDays) || 0,
    lastLoginAt: sandboxLogins.lastLoginAt || null,
    weekly: Array.isArray(sandboxLogins.weekly) ? sandboxLogins.weekly : [],
    heatmap90Days: Array.isArray(sandboxLogins.heatmap90Days) ? sandboxLogins.heatmap90Days : [],
  };
}
