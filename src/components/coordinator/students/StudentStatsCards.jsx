import React from 'react';
import { Activity, Award, Calendar, Download, Users } from 'lucide-react';

export default function StudentStatsCards({ statistics }) {
  const stats = statistics || {
    totalStudents: 0,
    activeStudents: 0,
    weeklyActive: 0,
    weeklyActivePct: 0,
    avgAttendancePct: 0,
    totalSessionsDelivered: 0,
    certificateDownloaded: 0,
    certificateDownloadedPct: 0,
    salesforceCertified: 0,
    salesforceCertifiedPct: 0,
  };

  const cards = [
    {
      key: 'totalStudents',
      label: 'Total students',
      value: Number(stats.totalStudents || 0).toLocaleString(),
      subtext: `${stats.activeStudents || 0} active`,
      icon: Users,
      iconBg: 'bg-[#EBF4FF]',
      iconColor: 'text-[#1A6FE0]',
    },
    {
      key: 'weeklyActive',
      label: 'Weekly active',
      value: Number(stats.weeklyActive || 0).toLocaleString(),
      subtext: `${stats.weeklyActivePct || 0}% of active students`,
      icon: Activity,
      iconBg: 'bg-[#E7F8F0]',
      iconColor: 'text-[#059669]',
    },
    {
      key: 'avgAttendance',
      label: 'Avg attendance',
      value: `${stats.avgAttendancePct || 0}%`,
      subtext: `${stats.totalSessionsDelivered || 0} sessions delivered`,
      icon: Calendar,
      iconBg: 'bg-[#FEF6E7]',
      iconColor: 'text-[#D97706]',
    },
    {
      key: 'certificateDownloaded',
      label: 'Certificate Downloaded',
      value: Number(stats.certificateDownloaded || 0).toLocaleString(),
      subtext: `${stats.certificateDownloadedPct || 0}% of students`,
      icon: Download,
      iconBg: 'bg-[#E6F7FA]',
      iconColor: 'text-[#0891B2]',
    },
    {
      key: 'salesforceCertified',
      label: 'Salesforce Certified',
      value: Number(stats.salesforceCertified || 0).toLocaleString(),
      subtext: `${stats.salesforceCertifiedPct || 0}% of students`,
      icon: Award,
      iconBg: 'bg-[#F3EEFE]',
      iconColor: 'text-[#7C3AED]',
    },
  ];

  return (
    <section
      aria-label="Student Statistics"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4"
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
              <div className="text-[12px] font-medium text-[#5C6B73] leading-snug">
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
