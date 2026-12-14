import React from 'react';
import { getAvatarColor } from '../../services/leaderboard/studentRankingService.js';

function rankBadgeClass(rank) {
  if (rank === 1) return 'bg-[#FEF3C7] text-[#B45309]';
  if (rank === 2) return 'bg-[#EBF2F5] text-[#4D595E]';
  if (rank === 3) return 'bg-[#FFEDD5] text-[#C2410C]';
  return 'bg-[#F4F8FA] text-[#5C6B73]';
}

function formatDateShort(raw) {
  if (!raw) return 'Never';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function renderCell(row, colKey) {
  switch (colKey) {
    case 'rank':
      return (
        <span
          className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-[12px] font-extrabold ${rankBadgeClass(
            row.rank,
          )}`}
        >
          {row.rank}
        </span>
      );
    case 'learner': {
      const avatarBg = getAvatarColor(row.fullName || row.studentCode);
      return (
        <div className="flex items-center gap-3 min-w-[180px]">
          <span
            className={`w-9 h-9 rounded-full inline-flex items-center justify-center text-white text-[12px] font-bold shrink-0 ${avatarBg}`}
            aria-hidden="true"
          >
            {row.initials}
          </span>
          <div className="min-w-0">
            <div className="text-[13.5px] font-bold text-[#1B2124] leading-snug flex items-center gap-1.5 flex-wrap">
              <span>{row.fullName}</span>
              {row.isCurrentUser ? (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#E7F1FF] text-[#1A6FE0]">
                  You
                </span>
              ) : null}
            </div>
            <div className="text-[11.5px] text-[#687780] leading-snug break-words">
              {row.collegeName}
            </div>
          </div>
        </div>
      );
    }
    case 'batch':
      return <span className="text-[13px] font-medium text-[#4D595E] whitespace-nowrap">{row.batchCode}</span>;
    case 'trailheadRank':
      return row.trailheadRank ? (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#EDE9FE] text-[#6D28D9]">
          {row.trailheadRank}
        </span>
      ) : (
        <span className="text-[12.5px] text-[#8A9AA3]">—</span>
      );
    case 'trailheadPoints':
      return (
        <span className="font-semibold text-[#1B2124] tabular-nums">
          {row.trailheadPoints !== null && row.trailheadPoints !== undefined
            ? Number(row.trailheadPoints).toLocaleString()
            : '—'}
        </span>
      );
    case 'badgesCount':
      return (
        <span className="font-semibold text-[#1B2124] tabular-nums">
          {row.badgesCount !== null && row.badgesCount !== undefined
            ? Number(row.badgesCount).toLocaleString()
            : '—'}
        </span>
      );
    case 'superbadgesCount':
      return (
        <span className="font-semibold text-[#1B2124] tabular-nums">
          {row.superbadgesCount !== null && row.superbadgesCount !== undefined
            ? Number(row.superbadgesCount).toLocaleString()
            : '—'}
        </span>
      );
    case 'attendancePct':
      return (
        <span className="font-semibold text-[#1B2124] tabular-nums">
          {row.attendancePct !== null && row.attendancePct !== undefined
            ? `${row.attendancePct}%`
            : '—'}
        </span>
      );
    case 'totalSessions':
      return (
        <span className="text-[#4D595E] tabular-nums">
          {row.totalSessions !== null && row.totalSessions !== undefined ? row.totalSessions : '—'}
        </span>
      );
    case 'sessionsAttended':
      return (
        <span className="text-[#4D595E] tabular-nums">
          {row.sessionsAttended !== null && row.sessionsAttended !== undefined
            ? row.sessionsAttended
            : '—'}
        </span>
      );
    case 'sandboxLogins30d':
      return <span className="font-semibold text-[#1B2124] tabular-nums">{row.sandboxLogins30d ?? 0}</span>;
    case 'totalSandboxLogins':
      return <span className="text-[#4D595E] tabular-nums">{row.totalSandboxLogins ?? 0}</span>;
    case 'lastSandboxLoginAt':
      return <span className="text-[#4D595E] whitespace-nowrap">{formatDateShort(row.lastSandboxLoginAt)}</span>;
    default:
      return row[colKey] ?? '—';
  }
}

export default function LeaderboardTableRow({ row, columns = [] }) {
  return (
    <tr
      className={`transition-colors ${
        row.isCurrentUser ? 'bg-[#EFF6FF] hover:bg-[#E7F1FF]' : 'hover:bg-[#FAFCFD]'
      }`}
    >
      {columns.map((col) => {
        const alignCls =
          col.align === 'right'
            ? 'text-right'
            : col.align === 'center'
            ? 'text-center'
            : 'text-left';
        return (
          <td key={col.key} className={`py-3 px-3.5 text-[13px] align-middle ${alignCls}`}>
            {renderCell(row, col.key)}
          </td>
        );
      })}
    </tr>
  );
}
