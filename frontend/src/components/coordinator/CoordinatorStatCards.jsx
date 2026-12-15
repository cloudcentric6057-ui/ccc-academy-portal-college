import React from 'react';
import { Activity, Calendar, TrendingUp, Users } from 'lucide-react';

export default function CoordinatorStatCards({ totals = {} }) {
  const cards = [
    {
      label: 'Total students',
      value: Number(totals.totalStudents ?? 0).toLocaleString(),
      sub: (
        <span>
          {totals.activeStudents ?? 0} active · {totals.syncedToSalesforce ?? 0} synced to Salesforce
        </span>
      ),
      icon: Users,
      iconBg: 'bg-[#E7F1FF]',
      iconColor: 'text-[#1E82FF]',
    },
    {
      label: 'Weekly active',
      value: Number(totals.weeklyActiveStudents ?? 0).toLocaleString(),
      sub: (
        <span>
          <span className="text-[#0B9B5E] font-bold">{totals.weeklyActivePct ?? 0}%</span> of active students
        </span>
      ),
      icon: Activity,
      iconBg: 'bg-[#E1F5EC]',
      iconColor: 'text-[#0B9B5E]',
    },
    {
      label: 'Monthly active',
      value: Number(totals.monthlyActiveStudents ?? 0).toLocaleString(),
      sub: (
        <span>
          <span className="text-[#0B9B5E] font-bold">{totals.monthlyActivePct ?? 0}%</span> of active students
        </span>
      ),
      icon: TrendingUp,
      iconBg: 'bg-[#E6F7F7]',
      iconColor: 'text-[#0D9488]',
    },
    {
      label: 'Avg attendance',
      value: `${totals.avgAttendancePct ?? 0}%`,
      sub: (
        <span>
          {totals.sessionsAttended ?? 0}/{totals.sessionsDelivered ?? 0} sessions delivered
        </span>
      ),
      icon: Calendar,
      iconBg: 'bg-[#FFF3DB]',
      iconColor: 'text-[#C87D00]',
    },
  ];

  return (
    <section aria-label="College Key Metrics">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map((c) => {
          const IconComp = c.icon;
          return (
            <div
              key={c.label}
              className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-5 flex items-start gap-4 min-w-0"
            >
              <div
                className={`w-11 h-11 rounded-[12px] ${c.iconBg} ${c.iconColor} flex items-center justify-center shrink-0`}
                aria-hidden="true"
              >
                <IconComp size={20} strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <div className="text-[12.5px] font-medium text-[#5C6B73]">{c.label}</div>
                <div className="text-[24px] font-extrabold text-[#1B2124] leading-tight mt-0.5 tabular-nums">
                  {c.value}
                </div>
                <div className="text-[11.5px] text-[#5C6B73] mt-1 leading-snug">{c.sub}</div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
