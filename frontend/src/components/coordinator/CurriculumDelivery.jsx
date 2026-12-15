import React from 'react';

export default function CurriculumDelivery({ items = [] }) {
  const rows = Array.isArray(items) ? items : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="mb-5">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Curriculum delivery
        </h2>
        <p className="text-[12.5px] text-[#5C6B73] mt-0.5">9-module Salesforce track</p>
      </div>

      {rows.length === 0 ? (
        <div className="flex-1 min-h-[200px] rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] flex items-center justify-center text-[13px] text-[#5C6B73]">
          No curriculum delivery records found yet.
        </div>
      ) : (
        <div className="space-y-4">
          {rows.map((m) => {
            const pct = Math.max(0, Math.min(100, Number(m.pct) || 0));
            const barColor =
              m.status === 'COMPLETED' || pct >= 100
                ? 'bg-[#0B9B5E]'
                : m.status === 'IN_PROGRESS' || pct > 0
                  ? 'bg-[#F97316]'
                  : 'bg-[#CBD5E1]';
            return (
              <div key={m.code}>
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-[#1B2124] truncate">{m.label}</span>
                  <span className="text-[12px] font-semibold text-[#4D595E] tabular-nums shrink-0">
                    {pct}% ({m.completed}/{m.total})
                  </span>
                </div>
                <div className="w-full h-[7px] rounded-full bg-[#EBF2F5] overflow-hidden mt-1.5">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                    style={{ width: `${pct > 0 ? Math.max(4, pct) : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
