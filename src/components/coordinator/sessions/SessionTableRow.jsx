import React from 'react';
import { Eye, SquarePen } from 'lucide-react';

function SessionStatusBadge({ status }) {
  if (status === 'COMPLETED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#E7F8F0] text-[#059669]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
        Completed
      </span>
    );
  }
  if (status === 'LIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#D1FAE5] text-[#047857]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" aria-hidden="true" />
        Live now
      </span>
    );
  }
  if (status === 'CANCELLED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#FEF2F2] text-[#DC2626]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" aria-hidden="true" />
        Cancelled
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#EBF4FF] text-[#1E88E5]">
      <span className="w-1.5 h-1.5 rounded-full bg-[#1E88E5]" aria-hidden="true" />
      Upcoming
    </span>
  );
}

export default function SessionTableRow({
  session,
  onView,
  onEdit,
}) {
  return (
    <tr
      onClick={() => onView?.(session)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onView?.(session);
        }
      }}
      className="border-b border-[#EEF3F6] last:border-b-0 hover:bg-[#F8FBFE] transition-colors cursor-pointer focus:outline-none focus:bg-[#F0F7FF]"
    >
      {/* Date & time */}
      <td className="py-3.5 px-4 whitespace-nowrap">
        <div className="text-[13px] font-bold text-[#1B2124] leading-tight">
          {session.dateLabel || session.scheduledDate}
        </div>
        <div className="text-[11.5px] text-[#6B7A86] leading-tight mt-0.5">
          {session.timeRange || '7:00 AM – 9:00 AM'}
        </div>
      </td>

      {/* Batch */}
      <td className="py-3.5 px-3 whitespace-nowrap text-[13px] font-medium text-[#1B2124]">
        {session.batchCode}
      </td>

      {/* Session */}
      <td className="py-3.5 px-3">
        <div className="text-[13px] font-semibold text-[#1B2124] leading-tight">
          #{session.sessionNumber} · {session.title}
        </div>
        <div className="text-[11.5px] text-[#6B7A86] leading-tight mt-0.5">
          {session.moduleLabel}
        </div>
      </td>

      {/* Trainer */}
      <td className="py-3.5 px-3 whitespace-nowrap text-[13px] text-[#4D595E]">
        {session.trainerName}
      </td>

      {/* Status */}
      <td className="py-3.5 px-3 whitespace-nowrap">
        <SessionStatusBadge status={session.status} />
      </td>

      {/* Attendance */}
      <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-semibold text-[#1B2124] tabular-nums">
        {session.attendancePct !== null && session.attendancePct !== undefined
          ? `${session.attendancePct}%`
          : '—'}
      </td>

      {/* Actions */}
      <td
        className="py-3.5 px-4 text-right whitespace-nowrap"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="inline-flex items-center justify-end gap-1">
          <button
            type="button"
            title="View session details"
            aria-label={`View session #${session.sessionNumber} ${session.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onView?.(session);
            }}
            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#5C6B73] hover:bg-[#EEF3F6] hover:text-[#1B2124] transition-colors cursor-pointer"
          >
            <Eye size={15} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            title="Edit session"
            aria-label={`Edit session #${session.sessionNumber} ${session.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onEdit?.(session);
            }}
            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#5C6B73] hover:bg-[#EEF3F6] hover:text-[#1E88E5] transition-colors cursor-pointer"
          >
            <SquarePen size={14} strokeWidth={1.8} />
          </button>
        </div>
      </td>
    </tr>
  );
}
