import React from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../common/EmptyState.jsx';

export default function SalesforcePracticeOrg({
  items = [],
  verified = false,
  lastSyncedLabel = 'Not synced yet',
}) {
  const rows = verified && Array.isArray(items) ? items : [];
  const maxCount = Math.max(1, ...rows.map((r) => Number(r.count) || 0));

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
            My Salesforce practice org
          </h2>
          <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
            {verified ? lastSyncedLabel : 'Connect and verify Salesforce Sandbox to view live record counts'}
          </p>
        </div>
        {verified ? (
          <Link
            to="/student/records"
            className="text-[12.5px] font-semibold text-[#1A6FE0] hover:underline shrink-0"
          >
            Open data
          </Link>
        ) : null}
      </div>

      {!verified ? (
        <div className="flex-1 grid place-items-center py-6">
          <EmptyState
            icon="lock"
            title="Practice org data locked"
            msg="Verify your Salesforce Sandbox identity to display live Leads, Accounts, Contacts, Opportunities, Cases, and custom object counts."
          />
        </div>
      ) : rows.length === 0 ? (
        <div className="flex-1 grid place-items-center py-6">
          <EmptyState
            icon="database"
            title="No practice org counts synced"
            msg="Use Refresh data in My Salesforce Data to sync record counts from your connected Sandbox."
          />
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((item) => {
            const count = Number(item.count) || 0;
            const pct = count === 0 ? 0 : Math.max(4, Math.min(100, Math.round((count / maxCount) * 100)));
            const dest = item.apiName
              ? `/student/records?object=${encodeURIComponent(item.apiName)}`
              : '/student/records';
            return (
              <Link
                key={item.label}
                to={dest}
                className="block group !no-underline"
              >
                <div className="flex items-center justify-between gap-2 text-[13.5px]">
                  <span className="font-bold text-[#1B2124] group-hover:text-[#1A6FE0] transition-colors">
                    {item.label}
                  </span>
                  <span className="font-semibold text-[#4D595E] tabular-nums">
                    {count}
                  </span>
                </div>
                <div className="w-full h-[7px] rounded-full bg-[#EBF2F5] overflow-hidden mt-1.5">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ width: `${pct}%`, backgroundColor: item.color }}
                  />
                </div>
                {item.showApiName && item.apiName ? (
                  <div className="text-[11px] font-mono text-[#5C6B73] mt-1">
                    {item.apiName}
                  </div>
                ) : null}
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}
