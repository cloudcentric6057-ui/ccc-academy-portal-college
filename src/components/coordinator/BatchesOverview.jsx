import React from 'react';
import { Link } from 'react-router-dom';

export default function BatchesOverview({ items = [] }) {
  const rows = Array.isArray(items) ? items : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] overflow-hidden flex flex-col min-w-0 h-full">
      <div className="px-6 pt-5 pb-3">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">Batches</h2>
      </div>

      {rows.length === 0 ? (
        <div className="p-6">
          <div className="rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] p-6 text-center text-[13px] text-[#5C6B73]">
            No batches assigned to your college yet.
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-[#EEF4F7] border-y border-[#E7EEF2]">
                <th className="text-left text-[11.5px] font-bold text-[#4D595E] px-5 py-2.5">
                  Batch
                </th>
                <th className="text-right text-[11.5px] font-bold text-[#4D595E] px-3 py-2.5">
                  Students
                </th>
                <th className="text-left text-[11.5px] font-bold text-[#4D595E] px-3 py-2.5 min-w-[140px]">
                  Progress
                </th>
                <th className="text-right text-[11.5px] font-bold text-[#4D595E] px-3 py-2.5 whitespace-nowrap">
                  Weekly active
                </th>
                <th className="text-right text-[11.5px] font-bold text-[#4D595E] px-5 py-2.5">
                  Attendance
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr
                  key={b.id}
                  className="border-b border-[#EDF2F5] last:border-b-0 hover:bg-[#FAFBFD] transition-colors"
                >
                  <td className="px-5 py-3.5 align-top">
                    <Link
                      to={`/coordinator/sessions?batch=${encodeURIComponent(b.id)}`}
                      className="text-[13.5px] font-bold text-[#1A6FE0] hover:underline leading-snug block !no-underline hover:!underline"
                    >
                      {b.code || b.name}
                    </Link>
                    <div className="text-[11.5px] text-[#5C6B73] mt-0.5 leading-snug">
                      {b.schedule} · {b.trainerName}
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right align-middle text-[13.5px] font-semibold text-[#1B2124] tabular-nums">
                    {b.studentsCount}
                  </td>
                  <td className="px-3 py-3.5 align-middle">
                    <div className="w-full max-w-[140px] h-[6px] rounded-full bg-[#EBF2F5] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#1E82FF]"
                        style={{ width: `${Math.max(0, Math.min(100, b.progressPct ?? 0))}%` }}
                      />
                    </div>
                    <div className="text-[11px] text-[#5C6B73] mt-1 tabular-nums">
                      {b.completedSessions}/{b.totalSessions} sessions
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-right align-middle text-[13px] font-semibold text-[#1B2124] tabular-nums">
                    {b.weeklyActivePct}%
                  </td>
                  <td className="px-5 py-3.5 text-right align-middle text-[13px] font-semibold text-[#1B2124] tabular-nums">
                    {b.attendancePct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
