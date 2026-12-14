import React from 'react';
import { LEADERBOARD_CATEGORIES } from '../../services/leaderboard/studentRankingService.js';

export default function LeaderboardCategoryTabs({ activeCategory, onChange, disabled = false }) {
  return (
    <div
      className="inline-flex flex-wrap items-center gap-1 p-1 rounded-[12px] bg-[#EAF2F5] max-w-full"
      role="tablist"
      aria-label="Performance category"
    >
      {LEADERBOARD_CATEGORIES.map((cat) => {
        const active = activeCategory === cat.id;
        return (
          <button
            key={cat.id}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={disabled}
            onClick={() => onChange?.(cat.id)}
            className={`px-3.5 py-1.5 rounded-[9px] text-[12.5px] transition-all cursor-pointer disabled:opacity-60 ${
              active
                ? 'bg-white text-[#1B2124] font-bold shadow-[0_1px_3px_rgba(16,24,40,0.08)]'
                : 'text-[#4D595E] hover:text-[#1B2124] font-semibold bg-transparent'
            }`}
          >
            {cat.label}
          </button>
        );
      })}
    </div>
  );
}
