import React from 'react';
import { Link } from 'react-router-dom';

function StatusBadge({ status }) {
  if (status === 'Live now') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E1F5EC] text-[#0B7A50] text-[11.5px] font-bold shrink-0">
        <span className="w-1.5 h-1.5 rounded-full bg-[#0B9B5E]" aria-hidden="true" />
        <span>Live now</span>
      </span>
    );
  }
  if (status === 'Completed') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF2F5] text-[#4D595E] text-[11.5px] font-bold shrink-0">
        <span>Completed</span>
      </span>
    );
  }
  if (status === 'Cancelled') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FDEAEA] text-[#B4232A] text-[11.5px] font-bold shrink-0">
        <span>Cancelled</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E7F1FF] text-[#1A6FE0] text-[11.5px] font-bold shrink-0">
      <span className="w-1.5 h-1.5 rounded-full bg-[#1E82FF]" aria-hidden="true" />
      <span>Upcoming</span>
    </span>
  );
}

export default function UpcomingSessions({ items = [] }) {
  const rows = Array.isArray(items) ? items : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Upcoming sessions
        </h2>
        <Link
          to="/coordinator/sessions"
          className="text-[12.5px] font-semibold text-[#1A6FE0] hover:underline shrink-0 !no-underline"
        >
          All sessions
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="flex-1 min-h-[200px] rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] flex items-center justify-center text-[13px] text-[#5C6B73]">
          No upcoming sessions scheduled across your college batches.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.map((s) => (
            <div
              key={s.id}
              className="rounded-[12px] bg-[#F8FAFC] border border-[#EDF2F5] px-3.5 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-[10px] bg-[#E8F2FF] text-[#1A6FE0] flex flex-col items-center justify-center shrink-0">
                  <span className="text-[14px] font-extrabold leading-none">{s.dayNumber}</span>
                  <span className="text-[10px] font-bold uppercase mt-0.5 leading-none">
                    {s.monthLabel}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-[#1B2124] truncate">
                    {s.title}
                  </div>
                  <div className="text-[12px] text-[#5C6B73] truncate mt-0.5">
                    {s.moduleCode} · {s.dayOfWeek} {s.timeRange} · {s.trainerName} · {s.batchCode}
                  </div>
                </div>
              </div>
              <StatusBadge status={s.status} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
