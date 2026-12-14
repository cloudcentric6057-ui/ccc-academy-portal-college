import React, { useState } from 'react';
import EmptyState from '../common/EmptyState.jsx';

function cellColorClass(count) {
  if (!count || count <= 0) return 'bg-[#EDF2F5]';
  if (count === 1) return 'bg-[#93C5FD]';
  if (count === 2) return 'bg-[#3B82F6]';
  return 'bg-[#1D4ED8]';
}

export default function SandboxLoginHeatmap({ days = [] }) {
  const [hoveredDay, setHoveredDay] = useState(null);
  const totalCount = Array.isArray(days) ? days.reduce((s, d) => s + (Number(d.count) || 0), 0) : 0;

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col justify-between min-w-0 h-full">
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
              Sandbox login heatmap
            </h2>
            <p className="text-[12.5px] text-[#5C6B73] mt-0.5">Last 90 days</p>
          </div>
          {hoveredDay ? (
            <span className="text-[12px] font-semibold text-[#1A6FE0] bg-[#E8F2FF] px-2.5 py-1 rounded-[8px]">
              {hoveredDay.label}: {hoveredDay.count} login{hoveredDay.count === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>

        {!Array.isArray(days) || days.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="No heatmap data"
            msg="Daily login history for the last 90 days is currently unavailable."
          />
        ) : (
          <div className="overflow-x-auto pb-1">
            <div
              className="grid grid-flow-col grid-rows-7 gap-1.5 w-fit"
              role="grid"
              aria-label="90-day Sandbox login heatmap"
            >
              {days.map((day) => {
                const label = `${day.label}: ${day.count} Sandbox login${day.count === 1 ? '' : 's'}`;
                return (
                  <button
                    key={day.date}
                    type="button"
                    title={label}
                    aria-label={label}
                    onMouseEnter={() => setHoveredDay(day)}
                    onMouseLeave={() => setHoveredDay(null)}
                    onFocus={() => setHoveredDay(day)}
                    onBlur={() => setHoveredDay(null)}
                    className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-[4px] border-0 p-0 transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-[#1A6FE0] ${cellColorClass(
                      day.count,
                    )}`}
                  />
                );
              })}
            </div>
            {totalCount === 0 ? (
              <p className="text-[12px] text-[#5C6B73] mt-3">
                No successful Sandbox logins recorded in the last 90 days.
              </p>
            ) : null}
          </div>
        )}
      </div>

      <div className="flex items-center gap-4 mt-5 text-[12px] text-[#5C6B73]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[3px] bg-[#EDF2F5] inline-block" aria-hidden="true" />
          None
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[3px] bg-[#93C5FD] inline-block" aria-hidden="true" />
          Some
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-[3px] bg-[#1D4ED8] inline-block" aria-hidden="true" />
          Many
        </span>
      </div>
    </section>
  );
}
