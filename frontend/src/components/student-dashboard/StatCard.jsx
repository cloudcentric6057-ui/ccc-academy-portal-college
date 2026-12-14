import React from 'react';

export default function StatCard({
  icon: IconComp,
  iconBg = 'bg-[#E6F0FE]',
  iconColor = 'text-[#1A6FE0]',
  label,
  value,
  sub,
  subClassName = 'text-[#5C6B73]',
}) {
  return (
    <div className="bg-white rounded-[14px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-4 flex items-center gap-3.5 min-w-0">
      <div className={`w-11 h-11 rounded-[11px] flex items-center justify-center shrink-0 ${iconBg} ${iconColor}`}>
        {IconComp ? <IconComp size={20} strokeWidth={2} aria-hidden="true" /> : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-medium text-[#5C6B73] truncate">{label}</div>
        <div className="text-[22px] font-extrabold text-[#1B2124] leading-[1.2] tracking-[-0.01em] tabular-nums mt-0.5">
          {value}
        </div>
        {sub ? (
          <div className={`text-[11.5px] font-medium mt-0.5 truncate ${subClassName}`}>
            {sub}
          </div>
        ) : null}
      </div>
    </div>
  );
}
