import React from 'react';
import { Search, X } from 'lucide-react';

export default function LeaderboardSearch({ value, onChange }) {
  return (
    <div className="relative w-full sm:w-72">
      <Search
        size={15}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7A8B93] pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder="Find a learner..."
        aria-label="Find a learner"
        className="w-full pl-9 pr-8 py-2 text-[13px] rounded-[10px] border border-[#DCE5EB] bg-white text-[#1B2124] placeholder:text-[#7A8B93] focus:outline-none focus:border-[#1A6FE0] focus:ring-2 focus:ring-[#1A6FE0]/15"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange?.('')}
          aria-label="Clear learner search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7A8B93] hover:text-[#1B2124] cursor-pointer"
        >
          <X size={14} />
        </button>
      ) : null}
    </div>
  );
}
