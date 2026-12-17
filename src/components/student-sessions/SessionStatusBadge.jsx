import React from 'react';

const STATUS_STYLES = {
  Upcoming: {
    wrap: 'bg-[#E7F1FF] text-[#1A6FE0]',
    dot: 'bg-[#1A6FE0]',
  },
  Present: {
    wrap: 'bg-[#E7F8EE] text-[#15803D]',
    dot: 'bg-[#16A34A]',
  },
  Completed: {
    wrap: 'bg-[#E7F8EE] text-[#15803D]',
    dot: 'bg-[#16A34A]',
  },
  Absent: {
    wrap: 'bg-[#FEE2E2] text-[#B91C1C]',
    dot: 'bg-[#DC2626]',
  },
  Late: {
    wrap: 'bg-[#FEF3C7] text-[#B45309]',
    dot: 'bg-[#D97706]',
  },
  'Not marked': {
    wrap: 'bg-[#EEF2F6] text-[#5C6B73]',
    dot: 'bg-[#7A8B93]',
  },
};

export default function SessionStatusBadge({ status = 'Upcoming' }) {
  const tone = STATUS_STYLES[status] || STATUS_STYLES['Not marked'];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${tone.wrap}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${tone.dot}`} />
      <span>{status}</span>
    </span>
  );
}
