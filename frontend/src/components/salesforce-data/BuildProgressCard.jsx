import React from 'react';

export default function BuildProgressCard({ title, module, completed = 0, total = 1 }) {
  const safeTotal = Math.max(1, Number(total) || 1);
  const safeCompleted = Math.max(0, Number(completed) || 0);
  const pct = Math.min(100, Math.round((safeCompleted / safeTotal) * 10000) / 100);
  const isComplete = pct >= 100;

  return (
    <div className="bg-[#F0F5F9] rounded-[14px] px-5 py-4 flex flex-col justify-between min-h-[120px] min-w-0">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[13.5px] font-bold text-[#1B2124] leading-[1.35]">{title}</h3>
        <span className="text-[12px] font-semibold text-[#5C6B73] shrink-0">{module}</span>
      </div>

      <div className="mt-3 flex items-baseline gap-1">
        <span className="text-[22px] font-extrabold text-[#1B2124] leading-none tabular-nums">
          {safeCompleted}
        </span>
        <span className="text-[13.5px] font-medium text-[#5C6B73] tabular-nums">
          / {safeTotal}
        </span>
      </div>

      <div
        className="mt-3.5 w-full h-[7px] rounded-full bg-[#DCE6EE] overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${title} progress`}
      >
        <div
          className={`h-full rounded-full transition-all duration-300 ${
            isComplete ? 'bg-[#12A36B]' : 'bg-[#1A8CFF]'
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
