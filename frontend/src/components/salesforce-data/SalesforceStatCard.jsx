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
    <div className="bg-white rounded-[14px] border border-[#E7EEF2] shadow-[var(--shadow-card)] px-4 py-4 flex items-start gap-3.5 min-w-0">
      <div className={`w-11 h-11 rounded-[11px] flex items-center justify-center shrink-0 ${iconBg} ${iconColor}`}>
        <IconComp size={20} strokeWidth={2} aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-medium text-[#5C6B73] leading-snug">{label}</div>
        <div className="text-[22px] font-extrabold text-[#1B2124] leading-[1.2] tracking-[-0.01em] tabular-nums mt-0.5">
          {count}
        </div>
        {subLabel ? (
          <div className="text-[11.5px] font-medium text-[#5C6B73] mt-0.5">{subLabel}</div>
        ) : null}
      </div>
    </div>
  );
}
