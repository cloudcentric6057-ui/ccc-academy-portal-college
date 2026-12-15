import React from 'react';
import { Link } from 'react-router-dom';
import { FileText, RefreshCw, Users } from 'lucide-react';

export default function DashboardHeader({
  coordinatorName = 'Coordinator',
  collegeName = 'Your College',
  batchCount = 0,
  refreshing = false,
  onRefresh,
}) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="min-w-0">
        <h1
          id="page-title"
          tabIndex={-1}
          className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight focus:outline-none"
        >
          Welcome, {coordinatorName}
        </h1>
        <p className="text-[13px] text-[#5C6B73] mt-1">
          {collegeName} · {batchCount} {batchCount === 1 ? 'batch' : 'batches'} in the Salesforce programme
        </p>
      </div>

      <div className="flex items-center gap-2.5 flex-wrap shrink-0">
        {onRefresh ? (
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing}
            aria-label="Refresh Coordinator Dashboard"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] bg-white border border-[#DCE5EB] text-[#4D595E] hover:bg-[#F4F8FA] text-[13px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        ) : null}

        <Link
          to="/coordinator/reports"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-white border border-[#DCE5EB] text-[#1B2124] hover:bg-[#F4F8FA] text-[13px] font-semibold transition-colors !no-underline"
        >
          <FileText size={15} className="text-[#5C6B73]" />
          <span>Reports</span>
        </Link>

        <Link
          to="/coordinator/students"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1A8CFF] hover:bg-[#1578E6] text-white text-[13px] font-semibold shadow-[0_4px_12px_rgba(26,140,255,0.25)] transition-colors !no-underline"
        >
          <Users size={15} />
          <span>Manage students</span>
        </Link>
      </div>
    </header>
  );
}
