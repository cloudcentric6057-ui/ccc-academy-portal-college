import React from 'react';
import { Link } from 'react-router-dom';
import { INITIAL_RECORDS_BY_OBJECT } from './salesforceDataConfig.js';

export default function RecordsByObject({ items = INITIAL_RECORDS_BY_OBJECT }) {
  const rows = Array.isArray(items) && items.length > 0 ? items : INITIAL_RECORDS_BY_OBJECT;
  const maxCount = Math.max(1, ...rows.map((r) => Number(r.count) || 0));

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex-1 min-w-0">
      <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124] mb-4">
        Records by object
      </h2>

      <div className="space-y-4">
        {rows.map((obj) => {
          const count = Number(obj.count) || 0;
          const widthPct = count === 0 ? 0 : Math.max(5, Math.min(100, Math.round((count / maxCount) * 100)));
          const to = obj.apiName
            ? `/student/records?object=${encodeURIComponent(obj.apiName)}`
            : '/student/records';

          return (
            <Link key={obj.label} to={to} className="block group !no-underline">
              <div className="flex items-center justify-between gap-2 text-[13.5px]">
                <span className="font-bold text-[#1B2124] group-hover:text-[#1A6FE0] transition-colors">
                  {obj.label}
                </span>
                <span className="font-semibold text-[#4D595E] tabular-nums">{count}</span>
              </div>

              <div className="w-full h-[7px] rounded-full bg-[#EBF2F5] overflow-hidden mt-1.5">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${widthPct}%`, backgroundColor: obj.color }}
                />
              </div>

              {obj.showApiName && obj.apiName ? (
                <div className="text-[11px] font-mono text-[#5C6B73] mt-1">{obj.apiName}</div>
              ) : null}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
