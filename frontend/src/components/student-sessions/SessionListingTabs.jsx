import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import SessionResourceButtons from './SessionResourceButtons.jsx';
import SessionStatusBadge from './SessionStatusBadge.jsx';

const PAGE_SIZE = 10;

function getPageItems(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  const items = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) items.push('ellipsis-start');
  for (let p = start; p <= end; p += 1) items.push(p);
  if (end < totalPages - 1) items.push('ellipsis-end');
  items.push(totalPages);
  return items;
}

function PaginationBar({ page, totalItems, itemLabel, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const endIdx = Math.min(startIdx + PAGE_SIZE, totalItems);
  const pageItems = getPageItems(safePage, totalPages);

  return (
    <div className="pt-4 mt-3 border-t border-[#EDF2F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="text-[12.5px] text-[#5C6B73] tabular-nums">
        Showing {startIdx + 1}–{endIdx} of {totalItems} {itemLabel}
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => onPageChange(Math.max(1, safePage - 1))}
            disabled={safePage <= 1}
            aria-label={`Previous ${itemLabel} page`}
            className="w-8 h-8 rounded-[8px] border border-[#E7EEF2] bg-white hover:bg-[#F8FAFC] text-[#4D595E] flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={15} />
          </button>

          {pageItems.map((item) => {
            if (typeof item === 'string') {
              return (
                <span key={item} className="px-1 text-[12px] text-[#7A8B93] select-none">
                  …
                </span>
              );
            }
            const active = item === safePage;
            return (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                aria-current={active ? 'page' : undefined}
                className={`w-8 h-8 rounded-[8px] text-[12.5px] font-bold flex items-center justify-center cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#1A6FE0] text-white shadow-xs'
                    : 'bg-white border border-[#E7EEF2] text-[#4D595E] hover:bg-[#F8FAFC]'
                }`}
              >
                {item}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
            disabled={safePage >= totalPages}
            aria-label={`Next ${itemLabel} page`}
            className="w-8 h-8 rounded-[8px] border border-[#E7EEF2] bg-white hover:bg-[#F8FAFC] text-[#4D595E] flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronRight size={15} />
          </button>
        </div>
      ) : null}
    </div>
  );
}

function SessionRow({ session, variant = 'upcoming', onOpenResources }) {
  const isUpcoming = variant === 'upcoming';
  const badgeToneCls = isUpcoming ? 'bg-[#E7F1FF] text-[#1A6FE0]' : 'bg-[#F1F5F9] text-[#52616A]';
  const statusLabel = isUpcoming ? 'Upcoming' : session.attendanceStatus || 'Completed';

  return (
    <div className="py-4 first:pt-2 last:pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-3.5 min-w-0">
        <div
          className={`w-11 h-11 rounded-[10px] flex flex-col items-center justify-center shrink-0 mt-0.5 ${badgeToneCls}`}
        >
          <span className="text-[14px] font-extrabold leading-none">{session.dayNumber}</span>
          <span className="text-[9.5px] font-bold uppercase mt-1 leading-none">
            {session.monthLabel}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-bold text-[#1B2124] leading-snug">
            #{session.sessionNumber} · {session.title}
          </div>
          <div className="text-[12px] text-[#5C6B73] mt-0.5">
            {session.moduleCode} · {session.dayOfWeek} {session.timeRange} · {session.trainerName}
          </div>
          <div className="mt-2.5">
            <SessionResourceButtons session={session} onOpenResources={onOpenResources} />
          </div>
        </div>
      </div>

      <div className="sm:pl-4 self-start sm:self-center">
        <SessionStatusBadge status={statusLabel} />
      </div>
    </div>
  );
}

function formatFullDateFallback(row) {
  if (row.fullDateLabel) return row.fullDateLabel;
  if (row.dayOfWeek && row.dayNumber && row.monthLabel) {
    const mon = row.monthLabel.charAt(0).toUpperCase() + row.monthLabel.slice(1).toLowerCase();
    return `${row.dayOfWeek}, ${row.dayNumber} ${mon}`;
  }
  return `${row.dayNumber || ''} ${row.monthLabel || ''}`.trim();
}

export default function SessionListingTabs({
  upcoming = [],
  completed = [],
  attendanceHistory = [],
  curriculum = [],
  onOpenResources,
}) {
  const [activeTab, setActiveTab] = useState('upcoming');
  const [page, setPage] = useState(1);

  const tabs = [
    { id: 'upcoming', label: `Upcoming (${upcoming.length})` },
    { id: 'completed', label: `Completed (${completed.length})` },
    { id: 'attendance', label: `Attendance history (${attendanceHistory.length})` },
    { id: 'curriculum', label: 'Curriculum' },
  ];

  useEffect(() => {
    setPage(1);
  }, [activeTab, upcoming.length, completed.length, attendanceHistory.length, curriculum.length]);

  const paginate = (items) => {
    const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages);
    const startIdx = (safePage - 1) * PAGE_SIZE;
    return items.slice(startIdx, startIdx + PAGE_SIZE);
  };

  const visibleUpcoming = paginate(upcoming);
  const visibleCompleted = paginate(completed);
  const visibleAttendance = paginate(attendanceHistory);
  const visibleCurriculum = paginate(curriculum);

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-5 sm:p-6 min-w-0">
      <div className="flex flex-wrap items-center gap-1 p-1 rounded-[12px] bg-[#EBF2F5] w-fit max-w-full mb-5">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-[9px] text-[12.5px] transition-all cursor-pointer ${
                active
                  ? 'bg-white text-[#1B2124] font-bold shadow-[0_1px_3px_rgba(16,24,40,0.08)]'
                  : 'text-[#4D595E] hover:text-[#1B2124] font-semibold bg-transparent'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'upcoming' ? (
        <div>
          {visibleUpcoming.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#5C6B73]">
              No upcoming sessions scheduled for this batch.
            </div>
          ) : (
            <div className="divide-y divide-[#EDF2F5]">
              {visibleUpcoming.map((session) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  variant="upcoming"
                  onOpenResources={onOpenResources}
                />
              ))}
            </div>
          )}

          {upcoming.length > 0 ? (
            <PaginationBar
              page={page}
              totalItems={upcoming.length}
              itemLabel="upcoming sessions"
              onPageChange={setPage}
            />
          ) : null}
        </div>
      ) : null}

      {activeTab === 'completed' ? (
        <div>
          {completed.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#5C6B73]">
              No completed sessions recorded yet.
            </div>
          ) : (
            <>
              <div className="divide-y divide-[#EDF2F5]">
                {visibleCompleted.map((session) => (
                  <SessionRow
                    key={session.id}
                    session={session}
                    variant="completed"
                    onOpenResources={onOpenResources}
                  />
                ))}
              </div>
              <PaginationBar
                page={page}
                totalItems={completed.length}
                itemLabel="completed sessions"
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      ) : null}

      {activeTab === 'attendance' ? (
        <div>
          {attendanceHistory.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#5C6B73]">
              No attendance records have been marked yet.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto -mx-2 px-2">
                <table className="w-full text-left border-collapse min-w-[560px]">
                  <thead>
                    <tr className="bg-[#F4F7FA] text-[12px] font-semibold text-[#5C6B73]">
                      <th className="py-2.5 px-4 rounded-l-[8px]">Date</th>
                      <th className="py-2.5 px-4">Session</th>
                      <th className="py-2.5 px-4">Trainer</th>
                      <th className="py-2.5 px-4 text-right rounded-r-[8px]">Attendance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF2F5] text-[13px]">
                    {visibleAttendance.map((row) => (
                      <tr key={row.id} className="hover:bg-[#FAFCFD] transition-colors">
                        <td className="py-3.5 px-4 whitespace-nowrap text-[#4D595E] font-medium align-middle">
                          {formatFullDateFallback(row)}
                        </td>
                        <td className="py-3.5 px-4 align-middle">
                          <div className="font-bold text-[#1B2124] leading-snug">
                            #{row.sessionNumber} · {row.title}
                          </div>
                          <div className="text-[11.5px] text-[#7A8B93] mt-0.5">{row.moduleCode}</div>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-[#4D595E] align-middle">
                          {row.trainerName}
                        </td>
                        <td className="py-3.5 px-4 text-right align-middle">
                          <SessionStatusBadge status={row.attendanceStatus} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar
                page={page}
                totalItems={attendanceHistory.length}
                itemLabel="attendance records"
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      ) : null}

      {activeTab === 'curriculum' ? (
        <div>
          {curriculum.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#5C6B73]">
              Curriculum modules are not configured yet.
            </div>
          ) : (
            <>
              <div className="pt-1">
                {visibleCurriculum.map((mod, idx) => {
                  const isLast = idx === visibleCurriculum.length - 1;
                const pct =
                  mod.totalSessions > 0
                    ? Math.round((mod.completedSessions / mod.totalSessions) * 100)
                    : 0;
                const state =
                  mod.state ||
                  (mod.totalSessions > 0 && mod.completedSessions >= mod.totalSessions
                    ? 'completed'
                    : mod.completedSessions > 0
                    ? 'active'
                    : 'upcoming');

                const dotCls =
                  state === 'completed'
                    ? 'bg-[#16A34A] border-[#16A34A]'
                    : state === 'active'
                    ? 'bg-white border-2 border-[#1A6FE0]'
                    : 'bg-white border-2 border-[#CBD5E1]';

                const barFillCls =
                  state === 'completed'
                    ? 'bg-[#16A34A]'
                    : state === 'active'
                    ? 'bg-[#1A6FE0]'
                    : 'bg-transparent';

                const hoursLabel = `${mod.hours ?? mod.totalSessions * 2} hrs`;
                const attendedText =
                  mod.markedCount > 0 ? ` · attended ${mod.attendedCount}/${mod.markedCount}` : '';

                return (
                  <div key={mod.moduleCode} className="relative flex gap-4">
                    {/* Left timeline node + connector line */}
                    <div className="flex flex-col items-center shrink-0 pt-1.5">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 z-10 ${dotCls}`} />
                      {!isLast ? (
                        <span className="w-[1.5px] flex-1 bg-[#E2E8F0] mt-1.5" aria-hidden="true" />
                      ) : null}
                    </div>

                    {/* Right module details & full-width progress bar */}
                    <div className={`flex-1 min-w-0 ${isLast ? 'pb-1' : 'pb-6'}`}>
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-4">
                        <h3 className="text-[14px] font-bold text-[#1B2124] leading-snug">
                          {mod.moduleName}
                        </h3>
                        <div className="text-[12px] text-[#5C6B73] font-medium whitespace-nowrap shrink-0 tabular-nums">
                          {mod.completedSessions}/{mod.totalSessions} sessions · {hoursLabel}
                          {attendedText}
                        </div>
                      </div>

                      {mod.subtitle ? (
                        <p className="text-[12px] text-[#5C6B73] mt-0.5 leading-snug">
                          {mod.subtitle}
                        </p>
                      ) : null}

                      <div className="w-full h-2 rounded-full bg-[#EBF0F4] overflow-hidden mt-2.5">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${barFillCls}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
              {curriculum.length > PAGE_SIZE ? (
                <PaginationBar
                  page={page}
                  totalItems={curriculum.length}
                  itemLabel="modules"
                  onPageChange={setPage}
                />
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
