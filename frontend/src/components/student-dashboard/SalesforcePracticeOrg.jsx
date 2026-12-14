import React from 'react';
import { Link } from 'react-router-dom';

const DEFAULT_PRACTICE_OBJECTS = [
  { label: 'Leads', apiName: 'Lead', count: 39, color: '#1A8CFF' },
  { label: 'Accounts', apiName: 'Account', count: 14, color: '#7C3AED' },
  { label: 'Contacts', apiName: 'Contact', count: 30, color: '#0D9488' },
  { label: 'Opportunities', apiName: 'Opportunity', count: 15, color: '#10B981' },
  { label: 'Cases', apiName: 'Case', count: 13, color: '#F97316' },
  { label: 'Campaigns', apiName: 'Campaign', count: 3, color: '#EC4899' },
  { label: 'Placement Drive', apiName: 'Placement_Drive__c', showApiName: true, count: 6, color: '#D97706' },
  { label: 'Alumni Contact', apiName: 'Alumni_Contact__c', showApiName: true, count: 11, color: '#CA8A04' },
  { label: 'Training Feedback', apiName: 'Training_Feedback__c', showApiName: true, count: 21, color: '#B45309' },
];

export default function SalesforcePracticeOrg({
  items = DEFAULT_PRACTICE_OBJECTS,
  lastSyncedLabel = 'Last synced 10 min ago',
}) {
  const rows = Array.isArray(items) && items.length > 0 ? items : DEFAULT_PRACTICE_OBJECTS;
  const maxCount = Math.max(40, ...rows.map((r) => Number(r.count) || 0));

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
            My Salesforce practice org
          </h2>
          <p className="text-[12.5px] text-[#5C6B73] mt-0.5">{lastSyncedLabel}</p>
        </div>
        <Link
          to="/student/records"
          className="text-[12.5px] font-semibold text-[#1A6FE0] hover:underline shrink-0"
        >
          Open data
        </Link>
      </div>

      <div className="space-y-4">
        {rows.map((item) => {
          const pct = Math.max(4, Math.min(100, Math.round(((Number(item.count) || 0) / maxCount) * 100)));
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
                  {item.count}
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
    </section>
  );
}
