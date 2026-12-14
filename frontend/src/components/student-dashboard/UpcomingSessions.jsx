import React from 'react';
import Badge from '../common/Badge.jsx';

const DEFAULT_SESSIONS = [
  {
    id: '29',
    day: '9',
    month: 'DEC',
    title: '#29 · Connecting & shaping data',
    meta: 'M6 · Wed 7:00 AM–9:00 AM · Karthik Raman',
    status: 'Upcoming',
  },
  {
    id: '30',
    day: '10',
    month: 'DEC',
    title: '#30 · Calculated fields',
    meta: 'M6 · Thu 7:00 AM–9:00 AM · Karthik Raman',
    status: 'Upcoming',
  },
  {
    id: '31',
    day: '11',
    month: 'DEC',
    title: '#31 · Dashboard design',
    meta: 'M6 · Fri 7:00 AM–9:00 AM · Karthik Raman',
    status: 'Upcoming',
  },
  {
    id: '46',
    day: '12',
    month: 'DEC',
    title: '#46 · Doubt-clearing & Q&A session',
    meta: 'M5 · Sat 7:00 AM–9:00 AM · Karthik Raman',
    status: 'Upcoming',
  },
];

export default function UpcomingSessions({
  sessions = DEFAULT_SESSIONS,
  onViewAllSessions,
}) {
  const rows = Array.isArray(sessions) && sessions.length > 0 ? sessions : DEFAULT_SESSIONS;

  return (
    <section
      id="upcoming-sessions"
      className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Upcoming sessions
        </h2>
        <button
          type="button"
          onClick={onViewAllSessions}
          className="text-[12.5px] font-semibold text-[#1A6FE0] hover:underline bg-transparent border-0 p-0 shrink-0 cursor-pointer"
        >
          All sessions
        </button>
      </div>

      <div className="space-y-3">
        {rows.map((session) => (
          <div
            key={session.id}
            className="rounded-[12px] bg-[#F8FAFC] border border-[#EDF2F5] px-3.5 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-[10px] bg-[#E8F2FF] text-[#1A6FE0] flex flex-col items-center justify-center shrink-0">
                <span className="text-[14px] font-extrabold leading-none">{session.day}</span>
                <span className="text-[10px] font-bold uppercase mt-0.5 leading-none">{session.month}</span>
              </div>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold text-[#1B2124] truncate">
                  {session.title}
                </div>
                <div className="text-[12px] text-[#5C6B73] truncate mt-0.5">
                  {session.meta}
                </div>
              </div>
            </div>
            <Badge tone="blue">{session.status || 'Upcoming'}</Badge>
          </div>
        ))}
      </div>
    </section>
  );
}
