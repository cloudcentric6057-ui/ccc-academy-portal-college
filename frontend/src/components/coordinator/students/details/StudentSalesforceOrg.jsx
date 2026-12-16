import React from 'react';
import { ExternalLink, ShieldAlert } from 'lucide-react';
import { VerificationBadge } from '../../../common/Badge.jsx';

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
  verified = true,
  onOpenData,
}) {
  const isVerified = verified && salesforceRecords?.verified !== false;
  const items = isVerified ? salesforceRecords?.items || [] : [];
  const org = salesforceRecords?.practiceOrg || {};
  const maxCount = Math.max(40, ...items.map((r) => Number(r.count) || 0));
  const lastSyncedLabel = isVerified && salesforceRecords?.lastSyncedAt
    ? `Last synced ${formatRelativeSync(salesforceRecords.lastSyncedAt)}`
    : isVerified
      ? 'Not synced yet'
      : 'Verification pending';

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-5 sm:p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[15.5px] font-bold text-[#1B2124]">
            My Salesforce practice org
          </h2>
          <p className="text-[12px] text-[#6B7A86] mt-0.5">{lastSyncedLabel}</p>
        </div>

        {isVerified && org.instanceUrl ? (
          <a
            href={org.instanceUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#1E88E5] hover:underline shrink-0"
          >
            <span>Open data</span>
            <ExternalLink size={12} />
          </a>
        ) : isVerified ? (
          <button
            type="button"
            onClick={onOpenData}
            className="text-[12.5px] font-semibold text-[#1E88E5] hover:underline shrink-0 cursor-pointer"
          >
            Open data
          </button>
        ) : null}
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
          <VerificationBadge
            status={
              salesforceRecords?.verificationStatus ||
              org.status ||
              (isVerified && salesforceRecords?.connected ? 'VERIFIED' : 'PENDING_VERIFICATION')
            }
            label={salesforceRecords?.verificationLabel}
          />
        </div>
      </div>

      {/* Object Progress Bars */}
      {!isVerified ? (
        <div className="flex-1 min-h-[160px] flex flex-col items-center justify-center text-center bg-[#F8FAFC] rounded-[12px] border border-dashed border-[#DCE5EB] p-5">
          <ShieldAlert size={20} className="text-[#64748B] mb-2" />
          <div className="text-[13px] font-bold text-[#1B2124]">
            Practice org records locked
          </div>
          <p className="text-[12px] text-[#6B7A86] mt-1 max-w-[320px]">
            {salesforceRecords?.verificationMessage ||
              'Student has not verified their Salesforce Sandbox account yet.'}
          </p>
        </div>
      ) : (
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
      )}
    </section>
  );
}
