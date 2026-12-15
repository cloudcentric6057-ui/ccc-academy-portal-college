import React from 'react';
import { Calendar, Loader2 } from 'lucide-react';

function AttendanceBadge({ status }) {
  if (status === 'Present') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#E7F8F0] text-[#059669]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
        Present
      </span>
    );
  }
  if (status === 'Absent') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#FEF2F2] text-[#DC2626]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" aria-hidden="true" />
        Absent
      </span>
    );
  }
  if (status === 'Late') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#FEF6E7] text-[#D97706]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" aria-hidden="true" />
        Late
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#EEF2F5] text-[#5C6B73]">
      <span className="w-1.5 h-1.5 rounded-full bg-[#8C9BA5]" aria-hidden="true" />
      {status || 'Excused'}
    </span>
  );
}

export default function StudentRecentAttendance({
  attendance,
  loadingAll = false,
  onToggleViewAll,
}) {
  const records = attendance?.records || [];
  const totalRecords = attendance?.totalRecords ?? records.length;
  const showingAll = Boolean(attendance?.showingAll);

  return (
    <section
      aria-label="Recent attendance"
      className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] overflow-hidden"
    >
      <div className="px-5 sm:px-6 py-4 flex items-center justify-between gap-3">
        <h2 className="text-[15.5px] font-bold text-[#1B2124]">
          Recent attendance
        </h2>

        {totalRecords > 8 ? (
          <button
            type="button"
            disabled={loadingAll}
            onClick={() => onToggleViewAll?.(!showingAll)}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1E88E5] hover:underline disabled:opacity-60 cursor-pointer"
          >
            {loadingAll ? <Loader2 size={13} className="animate-spin" /> : null}
            <span>{showingAll ? 'Show Latest 8' : `View All Attendance (${totalRecords})`}</span>
          </button>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left min-w-[680px]">
          <thead>
            <tr className="bg-[#F4F8FA] border-y border-[#EDF2F5]">
              <th className="py-2.5 px-6 text-[11.5px] font-bold text-[#5C6B73]">Date</th>
              <th className="py-2.5 px-4 text-[11.5px] font-bold text-[#5C6B73]">Session</th>
              <th className="py-2.5 px-4 text-[11.5px] font-bold text-[#5C6B73]">Trainer</th>
              <th className="py-2.5 px-6 text-right text-[11.5px] font-bold text-[#5C6B73]">
                Attendance
              </th>
            </tr>
          </thead>

          <tbody>
            {records.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-12 px-6 text-center">
                  <div className="mx-auto w-10 h-10 rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mb-2">
                    <Calendar size={18} />
                  </div>
                  <div className="text-[13.5px] font-bold text-[#1B2124]">
                    No attendance records available
                  </div>
                  <p className="text-[12px] text-[#6B7A86] mt-0.5">
                    Attendance records will appear once sessions are conducted and marked.
                  </p>
                </td>
              </tr>
            ) : (
              records.map((row) => (
                <tr
                  key={`${row.sessionNumber}-${row.scheduledDate}`}
                  className="border-b border-[#EEF3F6] last:border-b-0 hover:bg-[#FAFBFD] transition-colors"
                >
                  <td className="py-3.5 px-6 text-[12.5px] text-[#4D595E] whitespace-nowrap">
                    {row.dateLabel || row.scheduledDate}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="text-[13px] font-bold text-[#1B2124] leading-snug">
                      #{row.sessionNumber} · {row.title}
                    </div>
                    <div className="text-[11px] text-[#6B7A86] mt-0.5">
                      {row.moduleCode}
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[12.5px] text-[#4D595E] whitespace-nowrap">
                    {row.trainerName}
                  </td>
                  <td className="py-3.5 px-6 text-right whitespace-nowrap">
                    <AttendanceBadge status={row.attendance} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
