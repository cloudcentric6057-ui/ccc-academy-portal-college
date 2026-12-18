import React, { useMemo } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Search,
  X,
} from 'lucide-react';
import SearchableSelect from '../../common/SearchableSelect.jsx';

const AVATAR_COLORS = [
  'bg-[#0D9488]',
  'bg-[#EA580C]',
  'bg-[#1E88E5]',
  'bg-[#0891B2]',
  'bg-[#059669]',
  'bg-[#B45309]',
  'bg-[#CA8A04]',
  'bg-[#16A34A]',
  'bg-[#4F46E5]',
  'bg-[#7C3AED]',
];

function getAvatarBg(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function RankBadge({ rank, fallbackLabel = 'Unlinked' }) {
  if (!rank) {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 rounded-[7px] text-[11.5px] font-medium bg-[#F1F5F9] text-[#64748B]">
        {fallbackLabel}
      </span>
    );
  }
  const lower = rank.toLowerCase();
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
      {rank}
    </span>
  );
}

const COLUMNS = [
  { key: 'name', label: 'Student', align: 'left', sortable: true },
  { key: 'trailblazer', label: 'Trailblazer', align: 'left', sortable: false },
  { key: 'rank', label: 'Rank', align: 'left', sortable: true },
  { key: 'points', label: 'Points', align: 'right', sortable: true },
  { key: 'badges', label: 'Badges', align: 'right', sortable: true },
  { key: 'trails', label: 'Trails', align: 'right', sortable: true },
  { key: 'superbadges', label: 'Superbadges', align: 'right', sortable: true },
  { key: 'sevenDayGain', label: '7-day gain', align: 'right', sortable: true },
];

function SortIcon({ active, order }) {
  if (!active) {
    return (
      <ArrowUpDown
        size={12}
        className="text-[#94A3B8] opacity-0 group-hover:opacity-100 transition-opacity"
      />
    );
  }
  return order === 'desc' ? (
    <ArrowDown size={12} className="text-[#1E88E5]" />
  ) : (
    <ArrowUp size={12} className="text-[#1E88E5]" />
  );
}

export default function TrailheadProfilesTable({
  items = [],
  pagination,
  search = '',
  rankFilter = 'all',
  availableRanks = [],
  sortBy = 'name',
  sortOrder = 'asc',
  loading = false,
  exporting = false,
  unavailableLabel = '—',
  unlinkedLabel = 'Unavailable',
  onSearchChange,
  onRankFilterChange,
  onSort,
  onPageChange,
  onExportCsv,
  onSelectStudent,
}) {
  const {
    total = 0,
    page = 1,
    pages = 1,
    startIndex = 0,
    endIndex = 0,
  } = pagination || {};

  const rankOptions = useMemo(
    () => [
      { value: 'all', label: 'All ranks' },
      ...availableRanks.map((r) => ({ value: r, label: r })),
    ],
    [availableRanks],
  );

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
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] overflow-hidden">
      {/* Section Heading */}
      <div className="px-5 sm:px-6 pt-5 pb-3">
        <h2 className="text-[15.5px] font-bold text-[#1B2124]">
          Student Trailhead profiles
        </h2>
        <p className="text-[12px] text-[#6B7A86] mt-0.5">
          Synced from Salesforce / Trailblazer.me
        </p>
      </div>

      {/* Filter Toolbar */}
      <div className="px-4 sm:px-6 pb-4 border-b border-[#EEF3F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative w-full sm:flex-1 sm:min-w-[210px] sm:max-w-[270px]">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C9BA5] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Search student or username..."
              aria-label="Search student or Trailblazer username"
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

          <div className="w-full sm:w-[155px]">
            <SearchableSelect
              aria-label="Filter by Trailhead rank"
              value={rankFilter}
              onChange={(valOrEvent) => {
                const next =
                  typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
                onRankFilterChange?.(next || 'all');
              }}
              options={rankOptions}
              placeholder="All ranks"
              className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
            />
          </div>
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
        <table className="w-full border-collapse text-left min-w-[880px]">
          <thead>
            <tr className="bg-[#F8FAFC] border-b border-[#E7EEF2]">
              {COLUMNS.map((col, idx) => {
                const isActive = sortBy === col.key;
                const isRight = col.align === 'right';
                const padX = idx === 0 || idx === COLUMNS.length - 1 ? 'px-5' : 'px-3';

                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`py-3 ${padX} text-[12px] font-semibold text-[#5C6B73] whitespace-nowrap select-none ${
                      isRight ? 'text-right' : 'text-left'
                    }`}
                  >
                    {col.sortable ? (
                      <button
                        type="button"
                        onClick={() => onSort?.(col.key)}
                        className={`group inline-flex items-center gap-1 hover:text-[#1B2124] transition-colors cursor-pointer ${
                          isRight ? 'flex-row-reverse' : ''
                        } ${isActive ? 'text-[#1B2124] font-bold' : ''}`}
                      >
                        <span>{col.label}</span>
                        <SortIcon active={isActive} order={sortOrder} />
                      </button>
                    ) : (
                      <span>{col.label}</span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className={loading ? 'opacity-60 transition-opacity' : ''}>
            {items.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="py-14 px-6 text-center">
                  <div className="mx-auto w-11 h-11 rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mb-3">
                    <Award size={20} />
                  </div>
                  <div className="text-[14px] font-bold text-[#1B2124]">
                    No Trailhead profiles found
                  </div>
                  <p className="text-[12.5px] text-[#6B7A86] mt-1">
                    {search || rankFilter !== 'all'
                      ? 'Try adjusting your student name, Trailblazer username, or rank filter.'
                      : 'Students with Trailblazer usernames will appear here once synced.'}
                  </p>
                </td>
              </tr>
            ) : (
              items.map((row) => {
                const avatarBg = getAvatarBg(row.fullName || row.id);
                return (
                  <tr
                    key={row.id}
                    onClick={() => onSelectStudent?.(row)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectStudent?.(row);
                      }
                    }}
                    className="border-b border-[#EEF3F6] last:border-b-0 hover:bg-[#F8FBFE] transition-colors cursor-pointer focus:outline-none focus:bg-[#F0F7FF]"
                  >
                    {/* Student */}
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3 min-w-[190px]">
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
                            {row.batchCode}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Trailblazer */}
                    <td
                      className="py-3.5 px-3 whitespace-nowrap text-[12.5px]"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {row.trailblazerUsername ? (
                        <a
                          href={row.profileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#1E88E5] font-medium hover:underline"
                        >
                          <span>@{row.trailblazerUsername}</span>
                          <ExternalLink size={11} className="opacity-70" />
                        </a>
                      ) : (
                        <span className="text-[#8C9BA5]">{unlinkedLabel}</span>
                      )}
                    </td>

                    {/* Rank */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <RankBadge rank={row.rank} fallbackLabel={unavailableLabel === 'N/A' ? 'N/A' : 'Unlinked'} />
                    </td>

                    {/* Points */}
                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-bold text-[#1B2124] tabular-nums">
                      {row.totalPoints !== null && row.totalPoints !== undefined
                        ? Number(row.totalPoints).toLocaleString()
                        : unavailableLabel}
                    </td>

                    {/* Badges */}
                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] text-[#1B2124] tabular-nums">
                      {row.totalBadges !== null && row.totalBadges !== undefined
                        ? row.totalBadges
                        : unavailableLabel}
                    </td>

                    {/* Trails */}
                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] text-[#1B2124] tabular-nums">
                      {row.totalTrailsCompleted !== null && row.totalTrailsCompleted !== undefined
                        ? row.totalTrailsCompleted
                        : unavailableLabel}
                    </td>

                    {/* Superbadges */}
                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] text-[#1B2124] tabular-nums">
                      {row.totalSuperbadges !== null && row.totalSuperbadges !== undefined
                        ? row.totalSuperbadges
                        : unavailableLabel}
                    </td>

                    {/* 7-day gain */}
                    <td className="py-3.5 px-5 text-right whitespace-nowrap text-[13px] font-semibold tabular-nums">
                      {row.sevenDayGain === null || row.sevenDayGain === undefined ? (
                        <span className="text-[#8C9BA5]">{unavailableLabel}</span>
                      ) : row.sevenDayGain > 0 ? (
                        <span className="text-[#059669]">+{row.sevenDayGain.toLocaleString()}</span>
                      ) : (
                        <span className="text-[#5C6B73]">0</span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="px-5 py-3.5 border-t border-[#EEF3F6] flex flex-col sm:flex-row items-center justify-between gap-3 bg-white">
        <div className="text-[12.5px] text-[#5C6B73]">
          Showing {startIndex}–{endIndex} of {total}
        </div>

        <nav aria-label="Trailhead profiles pagination" className="flex items-center gap-1 flex-wrap justify-center">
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
    </section>
  );
}
