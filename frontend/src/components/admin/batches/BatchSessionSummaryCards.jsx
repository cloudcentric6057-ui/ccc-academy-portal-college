import React from 'react';
import { Calendar, Check, Clock, Users } from 'lucide-react';

export default function BatchSessionSummaryCards({ summary }) {
  const s = summary || {
    todayCount: 0,
    next7DaysCount: 0,
    totalSessions: 0,
    completedSessions: 0,
    deliveredPct: 0,
    avgAttendancePct: 0,
  };

  const cards = [
    {
      key: 'today',
      label: 'Today',
      value: Number(s.todayCount || 0).toLocaleString(),
      subtext: 'sessions scheduled',
      icon: Clock,
      iconBg: 'bg-[#E7F8F0]',
      iconColor: 'text-[#059669]',
    },
    {
      key: 'next7Days',
      label: 'Next 7 days',
      value: Number(s.next7DaysCount || 0).toLocaleString(),
      subtext: 'upcoming sessions',
      icon: Calendar,
      iconBg: 'bg-[#EBF4FF]',
      iconColor: 'text-[#1E88E5]',
    },
    {
      key: 'delivered',
      label: 'Delivered',
      value: Number(s.completedSessions || 0).toLocaleString(),
      subtext: `of ${Number(s.totalSessions || 0).toLocaleString()} planned (${s.deliveredPct || 0}%)`,
      icon: Check,
      iconBg: 'bg-[#F3EEFE]',
      iconColor: 'text-[#7C3AED]',
    },
    {
      key: 'avgAttendance',
      label: 'Avg attendance',
      value: `${s.avgAttendancePct || 0}%`,
      subtext: 'across completed sessions',
      icon: Users,
      iconBg: 'bg-[#FEF6E7]',
      iconColor: 'text-[#D97706]',
    },
  ];

  return (
    <section
      aria-label="Batches Session Summary"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.key}
            className="bg-white rounded-[16px] border border-[#E7EEF2] px-4 py-4 shadow-[0_1px_3px_rgba(16,24,40,0.03)] flex items-start gap-3.5"
          >
            <div
              className={`w-10 h-10 rounded-[12px] ${card.iconBg} ${card.iconColor} flex items-center justify-center shrink-0 mt-0.5`}
              aria-hidden="true"
            >
              <Icon size={18} strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-medium text-[#5C6B73]">
                {card.label}
              </div>
              <div className="text-[24px] font-extrabold text-[#1B2124] leading-tight mt-0.5 tabular-nums">
                {card.value}
              </div>
              <div className="text-[11.5px] text-[#6B7A86] mt-0.5 leading-snug">
                {card.subtext}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
