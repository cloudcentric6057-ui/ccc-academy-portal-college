import React from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';

export default function SalesforceDataHeader({
  instanceUrl = '',
  refreshing = false,
  onOpenPracticeOrg,
  onRefreshData,
}) {
  return (
    <header className="flex items-start sm:items-center justify-between gap-4 flex-wrap">
      <div>
        <h1
          id="page-title"
          tabIndex={-1}
          className="text-[26px] sm:text-[28px] font-extrabold tracking-[-0.02em] leading-[1.2] text-[#1B2124] focus:outline-none"
        >
          My Salesforce data
        </h1>
        <p className="text-[13.5px] sm:text-[14px] text-[#5C6B73] mt-1">
          Everything you have built in your Trailhead-aligned practice org
        </p>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <button
          type="button"
          onClick={onOpenPracticeOrg}
          title={instanceUrl ? `Open ${instanceUrl}` : 'Open connected Salesforce practice org'}
          className="bg-white border border-[#D4DFE5] hover:bg-[#F4F8FA] text-[#1B2124] font-bold text-[13.5px] px-4 py-2.5 rounded-[10px] inline-flex items-center gap-2 shadow-[0_1px_2px_rgba(27,33,36,0.04)] transition-colors"
        >
          <ExternalLink size={16} aria-hidden="true" />
          <span>Open practice org</span>
        </button>

        <button
          type="button"
          disabled={refreshing}
          onClick={onRefreshData}
          className="bg-[#1A6FE0] hover:bg-[#1259B8] text-white font-bold text-[13.5px] px-4 py-2.5 rounded-[10px] inline-flex items-center gap-2 shadow-[0_4px_12px_rgba(26,111,224,0.28)] transition-colors border-0 disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} aria-hidden="true" />
          <span>{refreshing ? 'Refreshing...' : 'Refresh data'}</span>
        </button>
      </div>
    </header>
  );
}
