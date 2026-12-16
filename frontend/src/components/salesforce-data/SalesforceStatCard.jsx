import React from 'react';
import { TrendingUp, Briefcase, Users, Target, Mail, Layers } from 'lucide-react';

const ICON_MAP = {
  TrendingUp,
  Briefcase,
  Users,
  Target,
  Mail,
  Layers,
};

export default function SalesforceStatCard({
  label,
  count,
  subLabel,
  icon = 'TrendingUp',
  iconBg = 'bg-[#E8F2FF]',
  iconColor = 'text-[#1A6FE0]',
}) {
  const IconComp = typeof icon === 'string' ? ICON_MAP[icon] || TrendingUp : icon;

  return (
    <div className="bg-white rounded-[14px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-3 xl:px-2.5 xl:py-3.5 2xl:px-4 2xl:py-4 flex items-start gap-2.5 xl:gap-2 2xl:gap-3.5 min-w-0 overflow-hidden">
      <div className={`w-9 h-9 xl:w-8 xl:h-8 2xl:w-11 2xl:h-11 rounded-[10px] 2xl:rounded-[11px] flex items-center justify-center shrink-0 ${iconBg} ${iconColor}`}>
        <IconComp size={17} strokeWidth={2} aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] 2xl:text-[12px] font-medium text-[#5C6B73] leading-snug break-words">
          {label}
        </div>
        <div className="text-[20px] 2xl:text-[22px] font-extrabold text-[#1B2124] leading-[1.2] tracking-[-0.01em] tabular-nums mt-0.5">
          {count}
        </div>
        {subLabel ? (
          <div className="text-[11px] 2xl:text-[11.5px] font-medium text-[#5C6B73] mt-0.5">{subLabel}</div>
        ) : null}
      </div>
    </div>
  );
}
