import React from 'react';

const DEFAULT_LEADERBOARD = [
  { rank: 1, initials: 'SC', name: 'Sneha Chatterjee', sub: 'SRM-CHN-B1 · Explorer', points: 3860, avatarBg: 'bg-[#F59E0B]' },
  { rank: 2, initials: 'SR', name: 'Siddharth Reddy', sub: 'SRM-CHN-B1 · Explorer', points: 3605, avatarBg: 'bg-[#2563EB]' },
  { rank: 3, initials: 'SM', name: 'Saanvi Menon', sub: 'SRM-CHN-B1 · Explorer', points: 3540, avatarBg: 'bg-[#6366F1]' },
  { rank: 32, initials: 'TJ', name: 'Tanvi Joshi', sub: 'SRM-CHN-B1 · Hiker', points: 2375, avatarBg: 'bg-[#0D9488]' },
  { rank: 33, initials: 'AS', name: 'Aarav Sharma', sub: 'SRM-CHN-B1 · Hiker', points: 2315, avatarBg: 'bg-[#0891B2]', isCurrentUser: true },
];

function rankBadgeClass(rank) {
  if (rank === 1) return 'bg-[#FEF3C7] text-[#B45309]';
  if (rank === 2) return 'bg-[#EBF2F5] text-[#4D595E]';
  if (rank === 3) return 'bg-[#FFEDD5] text-[#C2410C]';
  return 'bg-[#F4F8FA] text-[#5C6B73]';
}

export default function StudentLeaderboard({
  entries = DEFAULT_LEADERBOARD,
  batchCode = 'SRM-CHN-B1',
  onViewAll,
  showViewAll = true,
}) {
  const rows = Array.isArray(entries) && entries.length > 0 ? entries : DEFAULT_LEADERBOARD;

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
            Leaderboard
          </h2>
          <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
            {batchCode} · Trailhead points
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
              {Number(row.points).toLocaleString()}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
