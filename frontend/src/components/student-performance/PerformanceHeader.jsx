import React from 'react';
import { RefreshCw } from 'lucide-react';

export default function PerformanceHeader({ refreshing = false, onRefresh }) {
  return (
    <header className="flex items-start sm:items-center justify-between gap-4 flex-wrap">
      <div>
        <h1
          id="page-title"
          tabIndex={-1}
          className="text-[26px] sm:text-[28px] font-extrabold tracking-[-0.02em] leading-[1.2] text-[#1B2124] focus:outline-none"
        >
          My performance
        </h1>
        <p className="text-[13.5px] sm:text-[14px] text-[#5C6B73] mt-1">
          Salesforce Sandbox logins, Trailhead progress, quizzes and attendance in one view
        </p>
      </div>

      {onRefresh ? (
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="bg-white border border-[#D4DFE5] hover:bg-[#F4F8FA] text-[#1B2124] font-semibold text-[13px] px-3.5 py-2 rounded-[10px] inline-flex items-center gap-2 transition-colors disabled:opacity-60"
        >
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      ) : null}
    </header>
  );
}
