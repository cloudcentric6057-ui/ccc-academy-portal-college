import { attendanceCategoryConfig } from './attendanceRankingService.js';
import { sandboxLoginsCategoryConfig } from './sandboxRankingService.js';
import {
  trailheadPointsCategoryConfig,
  badgesCategoryConfig,
} from './trailheadRankingService.js';

export const LEADERBOARD_CATEGORIES = [
  attendanceCategoryConfig,
  sandboxLoginsCategoryConfig,
  trailheadPointsCategoryConfig,
  badgesCategoryConfig,
];

export const CATEGORY_MAP = Object.fromEntries(
  LEADERBOARD_CATEGORIES.map((cfg) => [cfg.id, cfg]),
);

const AVATAR_COLORS = [
  'bg-[#7C3AED]',
  'bg-[#1D8CF8]',
  'bg-[#5B72F2]',
  'bg-[#D97706]',
  'bg-[#EC4899]',
  'bg-[#0D9488]',
  'bg-[#16A34A]',
  'bg-[#EAB308]',
  'bg-[#0891B2]',
];

export function getAvatarColor(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export function getCategoryConfig(categoryId) {
  return CATEGORY_MAP[categoryId] || attendanceCategoryConfig;
}

export function rankLeaderboardEntries(entries = [], categoryId = 'attendance') {
  const cfg = getCategoryConfig(categoryId);
  const sorted = [...entries].sort((a, b) => {
    const primary = cfg.metricValue(b) - cfg.metricValue(a);
    if (primary !== 0) return primary;
    const secondary = cfg.secondaryValue(b) - cfg.secondaryValue(a);
    if (secondary !== 0) return secondary;
    return String(a.studentCode || a.studentId || a.fullName || '').localeCompare(
      String(b.studentCode || b.studentId || b.fullName || ''),
    );
  });
  return sorted.map((row, idx) => ({
    ...row,
    rank: idx + 1,
  }));
}

export function filterLeaderboardEntries(entries = [], query = '') {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return entries;
  return entries.filter((row) => {
    const hay = [row.fullName, row.batchCode, row.collegeName, row.studentCode]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

function escapeCsvCell(val) {
  const str = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatCellForCsv(row, colKey) {
  switch (colKey) {
    case 'rank':
      return row.rank;
    case 'learner':
      return row.fullName;
    case 'batch':
      return row.batchCode;
    case 'attendancePct':
      return row.attendancePct !== null && row.attendancePct !== undefined ? `${row.attendancePct}%` : '';
    case 'totalSessions':
      return row.totalSessions ?? '';
    case 'sessionsAttended':
      return row.sessionsAttended ?? '';
    case 'sandboxLogins30d':
      return row.sandboxLogins30d ?? 0;
    case 'totalSandboxLogins':
      return row.totalSandboxLogins ?? 0;
    case 'lastSandboxLoginAt':
      return row.lastSandboxLoginAt || '';
    case 'trailheadPoints':
      return row.trailheadPoints ?? '';
    case 'trailheadRank':
      return row.trailheadRank || '';
    case 'badgesCount':
      return row.badgesCount ?? '';
    case 'superbadgesCount':
      return row.superbadgesCount ?? '';
    default:
      return row[colKey] ?? '';
  }
}

export function buildLeaderboardCsv({ entries = [], category = 'attendance' }) {
  if (!Array.isArray(entries) || entries.length === 0) return '';
  const cfg = getCategoryConfig(category);
  const cols = cfg.columns;
  const headers = [...cols.map((c) => c.label), 'Campus / College'];

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...entries.map((row) =>
      [...cols.map((c) => formatCellForCsv(row, c.key)), row.collegeName || '']
        .map(escapeCsvCell)
        .join(','),
    ),
  ];
  return lines.join('\r\n');
}
