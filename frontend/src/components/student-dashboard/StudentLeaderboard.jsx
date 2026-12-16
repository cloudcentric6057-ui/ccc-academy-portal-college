import React from 'react';
import EmptyState from '../common/EmptyState.jsx';

function rankBadgeClass(rank) {
  if (rank === 1) return 'bg-[#FEF3C7] text-[#B45309]';
  if (rank === 2) return 'bg-[#EBF2F5] text-[#4D595E]';
  if (rank === 3) return 'bg-[#FFEDD5] text-[#C2410C]';
  return 'bg-[#F4F8FA] text-[#5C6B73]';
}

export default function StudentLeaderboard({
  entries = [],
  batchCode = '',
  onViewAll,
  showViewAll = true,
}) {
  const rows = Array.isArray(entries) ? entries : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
            Leaderboard
          </h2>
          <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
            {batchCode ? `${batchCode} · Trailhead points` : 'Batch · Trailhead points'}
          </p>
        </div>
        {showViewAll && onViewAll ? (
          <button
            type="button"
            onClick={onViewAll}
            className="text-[12.5px] font-semibold text-[#1A6FE0] hover:underline bg-transparent border-0 p-0 shrink-0 cursor-pointer"
          >
            View all
          </button>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <div className="flex-1 grid place-items-center py-6">
          <EmptyState
            icon="trophy"
            title="No Trailhead rankings yet"
            msg="Connect your Trailblazer username in My Profile to appear on the batch Trailhead points leaderboard."
          />
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => (
            <div
              key={`${row.rank}-${row.name}`}
              className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-[12px] transition-colors ${
                row.isCurrentUser
                  ? 'bg-[#EFF6FF] border border-[#D4E6FF]'
                  : 'hover:bg-[#FAFCFD]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-[12px] font-extrabold shrink-0 ${rankBadgeClass(
                    row.rank,
                  )}`}
                >
                  {row.rank}
                </span>
                <span
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center text-white text-[12px] font-bold shrink-0 ${
                    row.avatarBg || 'bg-[#1A6FE0]'
                  }`}
                  aria-hidden="true"
                >
                  {row.initials}
                </span>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-[#1B2124] truncate">
                    {row.name}
                  </div>
                  <div className="text-[11.5px] text-[#5C6B73] truncate">{row.sub}</div>
                </div>
              </div>
              <div className="text-[14px] font-extrabold text-[#1B2124] tabular-nums shrink-0 text-right">
                {row.points !== null && row.points !== undefined
                  ? Number(row.points).toLocaleString()
                  : '--'}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
