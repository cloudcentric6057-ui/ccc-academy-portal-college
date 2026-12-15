import React from 'react';
import { ExternalLink } from 'lucide-react';

function formatRelativeSync(iso) {
  if (!iso) return 'Not synced yet';
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin === 1) return '1 min ago';
  if (diffMin < 60) return `${diffMin} min ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs} hr${hrs === 1 ? '' : 's'} ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

export default function StudentSalesforceOrg({
  salesforceRecords,
  onOpenData,
}) {
  const items = salesforceRecords?.items || [];
  const org = salesforceRecords?.practiceOrg || {};
  const maxCount = Math.max(40, ...items.map((r) => Number(r.count) || 0));
  const lastSyncedLabel = salesforceRecords?.lastSyncedAt
    ? `Last synced ${formatRelativeSync(salesforceRecords.lastSyncedAt)}`
    : 'Not synced yet';

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-5 sm:p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[15.5px] font-bold text-[#1B2124]">
            My Salesforce practice org
          </h2>
          <p className="text-[12px] text-[#6B7A86] mt-0.5">{lastSyncedLabel}</p>
        </div>

        {org.instanceUrl ? (
          <a
            href={org.instanceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#1E88E5] hover:underline shrink-0"
          >
            <span>Open data</span>
            <ExternalLink size={12} />
          </a>
        ) : (
          <button
            type="button"
            onClick={onOpenData}
            className="text-[12.5px] font-semibold text-[#1E88E5] hover:underline shrink-0 cursor-pointer"
          >
            Open data
          </button>
        )}
      </div>

      {/* Practice Org Summary Bar */}
      <div className="mb-4 p-3 rounded-[12px] bg-[#F8FAFC] border border-[#E7EEF2] grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px]">
        <div className="truncate">
          <span className="text-[#6B7A86]">Org: </span>
          <span className="font-semibold text-[#1B2124]">{org.orgName || 'Not assigned'}</span>
        </div>
        <div className="truncate">
          <span className="text-[#6B7A86]">Org ID: </span>
          <span className="font-mono font-semibold text-[#1B2124]">{org.orgId || '—'}</span>
        </div>
        <div className="truncate">
          <span className="text-[#6B7A86]">User: </span>
          <span className="font-semibold text-[#1B2124]">{org.salesforceUsername || '—'}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate">
            <span className="text-[#6B7A86]">SF User ID: </span>
            <span className="font-mono font-semibold text-[#1B2124]">
              {org.salesforceUserId || '—'}
            </span>
          </span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0 ${
              salesforceRecords?.connected
                ? 'bg-[#E7F8F0] text-[#059669]'
                : 'bg-[#EEF2F5] text-[#5C6B73]'
            }`}
          >
            {salesforceRecords?.connected ? 'Connected' : 'Pending'}
          </span>
        </div>
      </div>

      {/* Object Progress Bars */}
      <div className="space-y-3.5">
        {items.map((item) => {
          const count = Number(item.count || 0);
          const widthPct =
            count === 0 ? 0 : Math.max(4, Math.min(100, Math.round((count / maxCount) * 100)));

          return (
            <div key={item.apiName || item.label}>
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="font-bold text-[#1B2124]">{item.label}</span>
                <span className="font-semibold text-[#4D595E] tabular-nums">{count}</span>
              </div>
              <div className="w-full h-[6.5px] rounded-full bg-[#EBF2F5] overflow-hidden mt-1.5">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${widthPct}%`, backgroundColor: item.color || '#1E88E5' }}
                />
              </div>
              {item.showApiName && item.apiName ? (
                <div className="text-[11px] font-mono text-[#6B7A86] mt-1">
                  {item.apiName}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
