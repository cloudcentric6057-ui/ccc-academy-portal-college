import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight, Download, Search, Trophy, X } from 'lucide-react';

const AVATAR_COLORS = [
  'bg-[#EC4899]',
  'bg-[#1E88E5]',
  'bg-[#D97706]',
  'bg-[#0D9488]',
  'bg-[#4F46E5]',
  'bg-[#7C3AED]',
  'bg-[#0891B2]',
  'bg-[#16A34A]',
  'bg-[#059669]',
  'bg-[#CA8A04]',
];

function getAvatarBg(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function RankCircle({ rank }) {
  const cls =
    rank === 1
      ? 'bg-[#FEF3C7] text-[#B45309]'
      : rank === 2
        ? 'bg-[#E2E8F0] text-[#475569]'
        : rank === 3
          ? 'bg-[#FFEDD5] text-[#C2410C]'
          : 'bg-[#F1F5F9] text-[#5C6B73]';

  return (
    <span
      className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-[11.5px] font-bold tabular-nums ${cls}`}
    >
      {rank}
    </span>
  );
}

function TrailheadRankBadge({ rank, fallbackLabel = 'Not Linked' }) {
  const label = rank || fallbackLabel;
  const lower = label.toLowerCase();

  let cls = 'bg-[#F1F5F9] text-[#475569]';
  if (lower.includes('explorer') || lower.includes('expeditioner')) {
    cls = 'bg-[#F3EEFE] text-[#7C3AED]';
  } else if (lower.includes('hiker')) {
    cls = 'bg-[#EBF4FF] text-[#4F46E5]';
  } else if (lower.includes('ranger') || lower.includes('all star')) {
    cls = 'bg-[#E7F8F0] text-[#059669]';
  } else if (lower.includes('mountaineer') || lower.includes('adventurer')) {
    cls = 'bg-[#E6F7FA] text-[#0891B2]';
  }

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-[7px] text-[11.5px] font-semibold ${cls}`}>
      {label}
    </span>
  );
}

export default function LeaderboardTable({
  items = [],
  pagination,
  search = '',
  loading = false,
  exporting = false,
  unavailableLabel = '--',
  rankFallbackLabel,
  onSearchChange,
  onPageChange,
  onExportCsv,
  onSelectLearner,
}) {
  const {
    total = 0,
    page = 1,
    pages = 1,
    startIndex = 0,
    endIndex = 0,
  } = pagination || {};

  const pageNumbers = useMemo(() => {
    if (pages <= 7) {
      return Array.from({ length: pages }, (_, i) => i + 1);
    }
    const list = [1];
    const start = Math.max(2, page - 1);
    const end = Math.min(pages - 1, page + 1);
    if (start > 2) list.push('ellipsis-left');
    for (let p = start; p <= end; p += 1) list.push(p);
    if (end < pages - 1) list.push('ellipsis-right');
    list.push(pages);
    return list;
  }, [page, pages]);

  return (
    <div className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 border-b border-[#EEF3F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:flex-1 sm:max-w-[270px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C9BA5] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Find a learner..."
            aria-label="Search learners by name or email"
            className="w-full h-[38px] pl-9 pr-8 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] placeholder:text-[#8C9BA5] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors"
          />
          {search ? (
            <button
              type="button"
              onClick={() => onSearchChange?.('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C9BA5] hover:text-[#1B2124] cursor-pointer"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onExportCsv}
          disabled={exporting}
          className="inline-flex items-center justify-center gap-2 h-[38px] px-3.5 rounded-[10px] bg-white border border-[#DCE5EB] hover:bg-[#F4F8FA] text-[#1B2124] text-[13px] font-semibold transition-colors disabled:opacity-60 cursor-pointer shrink-0"
        >
          <Download size={14} className="text-[#4D595E]" />
          <span>{exporting ? 'Exporting…' : 'Export CSV'}</span>
        </button>
      </div>

      {/* Table */}
      <div className="w-full overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[820px]">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E7EEF2] text-[12px] font-semibold text-[#5C6B73]">
              <th scope="col" className="py-3 px-4 w-[68px]">Rank</th>
              <th scope="col" className="py-3 px-3">Learner</th>
              <th scope="col" className="py-3 px-3">Batch</th>
              <th scope="col" className="py-3 px-3">Trailhead rank</th>
              <th scope="col" className="py-3 px-3 text-right">Points</th>
              <th scope="col" className="py-3 px-3 text-right">Badges</th>
              <th scope="col" className="py-3 px-3 text-right">Attendance</th>
              <th scope="col" className="py-3 px-4 text-right">Sandbox logins (30d)</th>
            </tr>
          </thead>

          <tbody className={loading ? 'opacity-60 transition-opacity' : ''}>
            {items.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-14 px-6 text-center">
                  <div className="mx-auto w-11 h-11 rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mb-3">
                    <Trophy size={20} />
                  </div>
                  <div className="text-[14px] font-bold text-[#1B2124]">
                    No learners found
                  </div>
                  <p className="text-[12.5px] text-[#6B7A86] mt-1">
                    {search
                      ? 'Try searching with a different student name or email address.'
                      : 'No student records are available in the selected batch yet.'}
                  </p>
                </td>
              </tr>
            ) : (
              items.map((row) => {
                const avatarBg = getAvatarBg(row.fullName || row.studentId);
                return (
                  <tr
                    key={row.studentId}
                    onClick={() => onSelectLearner?.(row)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectLearner?.(row);
                      }
                    }}
                    className="border-b border-[#EEF3F6] last:border-b-0 hover:bg-[#F8FBFE] transition-colors cursor-pointer focus:outline-none focus:bg-[#F0F7FF]"
                  >
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <RankCircle rank={row.rank} />
                    </td>

                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div
                          className={`w-8 h-8 rounded-full ${avatarBg} text-white text-[11.5px] font-bold flex items-center justify-center shrink-0`}
                          aria-hidden="true"
                        >
                          {row.initials || 'ST'}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold text-[#1B2124] leading-tight truncate">
                            {row.fullName}
                          </div>
                          <div className="text-[11.5px] text-[#6B7A86] leading-tight mt-0.5 truncate">
                            {row.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap text-[12.5px] font-medium text-[#4D595E]">
                      {row.batchCode}
                    </td>

                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <TrailheadRankBadge
                        rank={row.trailheadRank}
                        fallbackLabel={rankFallbackLabel || (unavailableLabel === 'N/A' ? 'N/A' : 'Not Linked')}
                      />
                    </td>

                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
                      {row.trailheadPoints !== null && row.trailheadPoints !== undefined
                        ? Number(row.trailheadPoints).toLocaleString()
                        : unavailableLabel}
                    </td>

                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
                      {row.badgesCount !== null && row.badgesCount !== undefined
                        ? Number(row.badgesCount)
                        : unavailableLabel}
                    </td>

                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
                      {row.attendancePct === null || row.attendancePct === undefined
                        ? unavailableLabel
                        : `${Number(row.attendancePct)}%`}
                    </td>

                    <td className="py-3.5 px-4 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
                      {row.salesforceVerified === false || row.sandboxLogins30d === null || row.sandboxLogins30d === undefined
                        ? unavailableLabel
                        : Number(row.sandboxLogins30d)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="px-4 py-3.5 border-t border-[#EEF3F6] flex flex-col sm:flex-row items-center justify-between gap-3 bg-white">
        <div className="text-[12.5px] text-[#5C6B73]">
          Showing {startIndex}–{endIndex} of {total}
        </div>

        <nav aria-label="Leaderboard pagination" className="flex items-center gap-1 flex-wrap justify-center">
          <button
            type="button"
            onClick={() => onPageChange?.(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <ChevronLeft size={15} />
          </button>

          {pageNumbers.map((item) => {
            if (typeof item !== 'number') {
              return (
                <span
                  key={item}
                  className="w-8 h-8 flex items-center justify-center text-[12.5px] text-[#8C9BA5] select-none"
                >
                  …
                </span>
              );
            }

            const isCurrent = item === page;
            return (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange?.(item)}
                aria-current={isCurrent ? 'page' : undefined}
                className={`w-8 h-8 rounded-[8px] text-[12.5px] font-semibold flex items-center justify-center transition-colors cursor-pointer tabular-nums ${
                  isCurrent
                    ? 'bg-[#1E88E5] text-white shadow-[0_1px_2px_rgba(30,136,229,0.28)]'
                    : 'text-[#4D595E] hover:bg-[#F4F8FA]'
                }`}
              >
                {item}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onPageChange?.(page + 1)}
            disabled={page >= pages}
            aria-label="Next page"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
          >
            <ChevronRight size={15} />
          </button>
        </nav>
      </div>
    </div>
  );
}
