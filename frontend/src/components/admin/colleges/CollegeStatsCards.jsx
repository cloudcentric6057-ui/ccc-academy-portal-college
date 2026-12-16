import React from 'react';
import { Briefcase, Building2, Layers, Users } from 'lucide-react';

export default function CollegeStatsCards({ statistics }) {
  const stats = statistics || {
    totalColleges: 0,
    totalBatches: 0,
    totalStudents: 0,
    totalManagers: 0,
  };

  const cards = [
    {
      key: 'colleges',
      label: 'Colleges',
      value: Number(stats.totalColleges || 0).toLocaleString(),
      icon: Building2,
      iconBg: 'bg-[#EBF4FF]',
      iconColor: 'text-[#1A6FE0]',
    },
    {
      key: 'batches',
      label: 'Batches',
      value: Number(stats.totalBatches || 0).toLocaleString(),
      icon: Layers,
      iconBg: 'bg-[#F3EEFE]',
      iconColor: 'text-[#7C3AED]',
    },
    {
      key: 'students',
      label: 'Students',
      value: Number(stats.totalStudents || 0).toLocaleString(),
      icon: Users,
      iconBg: 'bg-[#E7F8F0]',
      iconColor: 'text-[#059669]',
    },
    {
      key: 'managers',
      label: 'College managers',
      value: Number(stats.totalManagers || 0).toLocaleString(),
      icon: Briefcase,
      iconBg: 'bg-[#FEF6E7]',
      iconColor: 'text-[#D97706]',
    },
  ];

  return (
    <section
      aria-label="College Statistics"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.key}
            className="bg-white rounded-[16px] border border-[#E7EEF2] px-4 py-4 shadow-[0_1px_3px_rgba(16,24,40,0.03)] flex items-center gap-3.5"
          >
            <div
              className={`w-10 h-10 rounded-[12px] ${card.iconBg} ${card.iconColor} flex items-center justify-center shrink-0`}
              aria-hidden="true"
            >
              <Icon size={18} strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-medium text-[#5C6B73] leading-snug">
                {card.label}
              </div>
              <div className="text-[24px] font-extrabold text-[#1B2124] leading-tight mt-0.5 tabular-nums">
                {card.value}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
