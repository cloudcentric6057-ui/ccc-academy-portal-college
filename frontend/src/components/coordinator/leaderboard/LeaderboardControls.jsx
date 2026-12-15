import React, { useMemo } from 'react';
import SearchableSelect from '../../common/SearchableSelect.jsx';

const CATEGORIES = [
  { id: 'attendance', label: 'Attendance %' },
  { id: 'logins', label: 'Sandbox logins (30d)' },
  { id: 'points', label: 'Trailhead points' },
  { id: 'badges', label: 'Badges' },
];

export default function LeaderboardControls({
  category = 'attendance',
  batchId = 'all',
  batches = [],
  onCategoryChange,
  onBatchChange,
}) {
  const batchOptions = useMemo(
    () => [
      { value: 'all', label: 'All batches' },
      ...batches.map((b) => ({
        value: b.id,
        label: b.code || b.name,
      })),
    ],
    [batches],
  );

  return (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      {/* Category Tabs */}
      <div
        role="tablist"
        aria-label="Leaderboard ranking categories"
        className="bg-[#EBF1F6] p-1 rounded-[12px] inline-flex flex-wrap items-center gap-1 self-start"
      >
        {CATEGORIES.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onCategoryChange?.(tab.id)}
              className={`px-4 py-1.5 rounded-[9px] text-[13px] transition-all cursor-pointer ${
                active
                  ? 'bg-white text-[#1B2124] font-semibold shadow-[0_1px_2px_rgba(16,24,40,0.06)]'
                  : 'text-[#5C6B73] hover:text-[#1B2124] font-medium'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Batch Filter Dropdown */}
      <div className="w-full sm:w-[190px] shrink-0">
        <SearchableSelect
          aria-label="Filter leaderboard by batch"
          value={batchId}
          onChange={(valOrEvent) => {
            const next =
              typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
            onBatchChange?.(next || 'all');
          }}
          options={batchOptions}
          placeholder="All batches"
          searchPlaceholder="Search batch..."
          className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] font-medium text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
        />
      </div>
    </div>
  );
}
