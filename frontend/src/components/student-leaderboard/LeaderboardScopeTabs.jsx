import React from 'react';

const SCOPES = [
  { id: 'batch', label: 'My batch' },
  { id: 'college', label: 'My college' },
];

export default function LeaderboardScopeTabs({ activeScope, onChange, disabled = false }) {
  return (
    <div
      className="inline-flex items-center gap-1 p-1 rounded-[12px] bg-[#EAF2F5] shrink-0"
      role="tablist"
      aria-label="Leaderboard scope"
    >
      {SCOPES.map((s) => {
        const active = activeScope === s.id;
        return (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={active}
            disabled={disabled}
            onClick={() => onChange?.(s.id)}
            className={`px-3.5 py-1.5 rounded-[9px] text-[12.5px] transition-all cursor-pointer disabled:opacity-60 ${
              active
                ? 'bg-white text-[#1B2124] font-bold shadow-[0_1px_3px_rgba(16,24,40,0.08)]'
                : 'text-[#4D595E] hover:text-[#1B2124] font-semibold bg-transparent'
            }`}
          >
            {s.label}
          </button>
        );
      })}
    </div>
  );
}
