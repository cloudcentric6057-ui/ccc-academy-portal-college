import React from 'react';
import { CalendarX2 } from 'lucide-react';
import SessionResourceButtons from './SessionResourceButtons.jsx';
import SessionStatusBadge from './SessionStatusBadge.jsx';

function formatMonthTitle(monthUpper = '') {
  if (!monthUpper) return '';
  return monthUpper.charAt(0).toUpperCase() + monthUpper.slice(1).toLowerCase();
}

export default function SessionSpotlightCard({
  variant = 'next',
  session,
  onOpenResources,
}) {
  const isNext = variant === 'next';
  const heading = isNext ? 'Next session' : 'Last session';
  const statusLabel = isNext ? 'Upcoming' : session?.attendanceStatus || 'Not marked';

  const dateBadgeCls = isNext
    ? 'bg-[#E7F1FF] text-[#1A6FE0]'
    : 'bg-[#F1F5F9] text-[#52616A]';

  const scheduleParts = session
    ? [
        `${session.dayOfWeek}, ${session.dayNumber} ${formatMonthTitle(session.monthLabel)}`,
        session.timeRange,
        isNext && session.mode ? session.mode : null,
        session.trainerName ? `Trainer ${session.trainerName}` : null,
      ].filter(Boolean)
    : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-5 sm:p-6 min-w-0 flex flex-col">
      <h2 className="text-[15.5px] font-bold tracking-[-0.01em] text-[#1B2124] mb-4">
        {heading}
      </h2>

      {session ? (
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className={`w-12 h-12 rounded-[10px] flex flex-col items-center justify-center shrink-0 ${dateBadgeCls}`}
          >
            <span className="text-[15px] font-extrabold leading-none">{session.dayNumber}</span>
            <span className="text-[10px] font-bold uppercase mt-1 leading-none">
              {session.monthLabel}
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14.5px] font-bold text-[#1B2124] leading-snug">
                {session.title}
              </span>
              <SessionStatusBadge status={statusLabel} />
            </div>

            <div className="text-[12.5px] text-[#4D595E] mt-0.5 truncate">
              {session.moduleName}
            </div>

            <div className="text-[12px] text-[#7A8B93] mt-1 leading-relaxed">
              {scheduleParts.join(' · ')}
            </div>

            <div className="mt-3">
              <SessionResourceButtons session={session} onOpenResources={onOpenResources} />
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-[12px] border border-dashed border-[#D9E3EA] bg-[#F8FAFC] px-4 py-6 text-center text-[13px] text-[#5C6B73] flex flex-col items-center gap-2">
          <CalendarX2 size={20} className="text-[#8A9AA3]" />
          <span>
            {isNext ? 'No upcoming sessions scheduled right now.' : 'No completed sessions recorded yet.'}
          </span>
        </div>
      )}
    </section>
  );
}
