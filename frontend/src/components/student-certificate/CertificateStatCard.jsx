import React from 'react';

export default function CertificateStatCard({
  icon: IconComp,
  iconBg = 'bg-[#E8F2FF]',
  iconColor = 'text-[#1A6FE0]',
  label,
  value,
  subtext,
  subtextTone = 'default',
}) {
  const subCls =
    subtextTone === 'success'
      ? 'text-[#15803D] font-semibold'
      : subtextTone === 'warning'
      ? 'text-[#B45309] font-semibold'
      : 'text-[#687780]';

  return (
    <div className="bg-white rounded-[14px] border border-[#E8EEF1] shadow-[var(--shadow-card)] px-4 py-4 flex items-center gap-3.5 min-w-0">
      <div className={`w-10 h-10 rounded-[11px] flex items-center justify-center shrink-0 ${iconBg} ${iconColor}`}>
        {IconComp ? <IconComp size={19} strokeWidth={2} aria-hidden="true" /> : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-medium text-[#687780] leading-snug truncate">{label}</div>
        <div className="text-[22px] font-extrabold text-[#1B2124] leading-[1.2] tracking-[-0.01em] tabular-nums mt-0.5 truncate">
          {value}
        </div>
        {subtext ? (
          <div className={`text-[11.5px] leading-snug mt-0.5 truncate ${subCls}`}>{subtext}</div>
        ) : null}
      </div>
    </div>
  );
}
