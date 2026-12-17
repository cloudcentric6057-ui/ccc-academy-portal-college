import React from 'react';
import { Link } from 'react-router-dom';

const AVATAR_TONES = ['bg-[#F97316]', 'bg-[#EC4899]', 'bg-[#6366F1]', 'bg-[#0D9488]'];

export default function StudentsNeedingAttention({ items = [] }) {
  const rows = Array.isArray(items) ? items : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
            Students needs attention
          </h2>
          <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
            No Sandbox login for 14+ days or attendance below 60%
          </p>
        </div>
        <span className="min-w-[26px] h-6 px-2 rounded-full bg-[#FDEAEA] text-[#D63B43] text-[12px] font-extrabold inline-flex items-center justify-center shrink-0 tabular-nums">
          {rows.length}
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="flex-1 min-h-[160px] rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] flex items-center justify-center text-[13px] text-[#5C6B73]">
          All students in your college are currently active and meeting attendance targets.
        </div>
      ) : (
        <div className="space-y-3">
          {rows.slice(0, 6).map((st, idx) => (
            <div
              key={st.id}
              className="rounded-[12px] bg-[#F8FAFC] border border-[#EDF2F5] px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-full inline-flex items-center justify-center text-white text-[12px] font-bold shrink-0 ${
                    AVATAR_TONES[idx % AVATAR_TONES.length]
                  }`}
                  aria-hidden="true"
                >
                  {st.initials}
                </span>
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-[#1B2124] truncate">
                    {st.fullName}
                  </div>
                  <div className="text-[12px] text-[#5C6B73] truncate mt-0.5">
                    {st.batchCode} · {st.reason}
                  </div>
                </div>
              </div>

              <Link
                to={`/coordinator/students/${st.id}`}
                className="px-3 py-1.5 rounded-[8px] bg-white border border-[#DCE5EB] hover:bg-[#F4F8FA] text-[#1B2124] text-[12px] font-bold shrink-0 !no-underline"
              >
                View
              </Link>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
