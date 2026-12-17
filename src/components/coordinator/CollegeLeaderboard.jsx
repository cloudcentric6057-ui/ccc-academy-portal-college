import React from 'react';
import { Link } from 'react-router-dom';

const AVATAR_BG = [
  'bg-[#F59E0B]',
  'bg-[#EC4899]',
  'bg-[#2563EB]',
  'bg-[#F97316]',
  'bg-[#0EA5E9]',
];

function rankPillClass(rank) {
  if (rank === 1) return 'bg-[#FEF3C7] text-[#B45309]';
  if (rank === 2) return 'bg-[#EBF2F5] text-[#4D595E]';
  if (rank === 3) return 'bg-[#FFEDD5] text-[#C2410C]';
  return 'bg-[#F4F8FA] text-[#5C6B73]';
}

export default function CollegeLeaderboard({ items = [] }) {
  const rows = Array.isArray(items) ? items : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
            Leaderboard
          </h2>
          <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
            Top 5 by Trailhead points
          </p>
        </div>
        <Link
          to="/coordinator/leaderboard"
          className="text-[12.5px] font-semibold text-[#1A6FE0] hover:underline shrink-0 !no-underline"
        >
          View all
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="flex-1 min-h-[200px] rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] flex items-center justify-center text-[13px] text-[#5C6B73]">
          No Trailhead points recorded yet for college learners.
        </div>
      ) : (
        <div className="space-y-2.5">
          {rows.map((row, idx) => (
            <div
              key={row.id || `${row.rank}-${row.fullName}`}
              className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-[12px] hover:bg-[#FAFCFD] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-7 h-7 rounded-full inline-flex items-center justify-center text-[12px] font-extrabold shrink-0 ${rankPillClass(
                    row.rank,
                  )}`}
                >
                  {row.rank}
                </span>
                <span
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center text-white text-[12px] font-bold shrink-0 ${
                    AVATAR_BG[idx % AVATAR_BG.length]
                  }`}
                  aria-hidden="true"
                >
                  {row.initials}
                </span>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-[#1B2124] truncate">
                    {row.fullName}
                  </div>
                  <div className="text-[11.5px] text-[#5C6B73] truncate">
                    {row.batchCode} · {row.trailheadRank}
                  </div>
                </div>
              </div>
              <div className="text-[14px] font-extrabold text-[#1B2124] tabular-nums shrink-0 text-right">
                {Number(row.totalPoints ?? 0).toLocaleString()}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
