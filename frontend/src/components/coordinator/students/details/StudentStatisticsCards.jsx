import React from 'react';
import { Activity, Award, Calendar, Database, Star, Target } from 'lucide-react';

export default function StudentStatisticsCards({ statistics, verified = true }) {
  const s = statistics || {};
  const isVerified = verified && s.salesforceVerified !== false;

  const cards = [
    {
      key: 'trailheadPoints',
      label: 'Trailhead points',
      value: s.trailheadPoints !== null && s.trailheadPoints !== undefined
        ? Number(s.trailheadPoints).toLocaleString()
        : '--',
      subtext: s.trailheadRank || 'Not linked',
      icon: Award,
      iconBg: 'bg-[#F3EEFE]',
      iconColor: 'text-[#7C3AED]',
    },
    {
      key: 'badges',
      label: 'Badges',
      value: s.totalBadges !== null && s.totalBadges !== undefined
        ? Number(s.totalBadges).toLocaleString()
        : '--',
      subtext: `${s.totalTrailsCompleted || 0} trails · ${s.totalSuperbadges || 0} superbadges`,
      icon: Star,
      iconBg: 'bg-[#FEF6E7]',
      iconColor: 'text-[#D97706]',
    },
    {
      key: 'sandboxLogins30d',
      label: 'Sandbox logins (30d)',
      value: isVerified && s.sandboxLogins30d !== null && s.sandboxLogins30d !== undefined
        ? Number(s.sandboxLogins30d).toLocaleString()
        : '--',
      subtext: isVerified
        ? `${s.sandboxLoginsTotal || 0} total · last Sandbox login ${s.lastSandboxLoginRelative || 'Never'}`
        : 'Not Available (Unverified)',
      icon: Activity,
      iconBg: 'bg-[#EBF4FF]',
      iconColor: 'text-[#1E88E5]',
    },
    {
      key: 'attendance',
      label: 'Attendance',
      value: `${s.attendancePct ?? 0}%`,
      subtext: `${s.presentCount ?? 0} present · ${s.lateCount ?? 0} late · ${s.absentCount ?? 0} absent`,
      icon: Calendar,
      iconBg: 'bg-[#E7F8F0]',
      iconColor: 'text-[#059669]',
    },
    {
      key: 'avgQuizScore',
      label: 'Avg quiz score',
      value: s.avgQuizScorePct !== null && s.avgQuizScorePct !== undefined ? `${s.avgQuizScorePct}%` : '--',
      subtext: `${s.assessedModulesCount ?? 0} modules assessed`,
      icon: Target,
      iconBg: 'bg-[#E6F7FA]',
      iconColor: 'text-[#0891B2]',
    },
    {
      key: 'salesforceRecords',
      label: 'Salesforce records',
      value: isVerified && s.salesforceRecordsTotal !== null && s.salesforceRecordsTotal !== undefined
        ? Number(s.salesforceRecordsTotal).toLocaleString()
        : '--',
      subtext: isVerified ? `${s.leadsCount ?? 0} leads` : 'Not Available (Unverified)',
      icon: Database,
      iconBg: 'bg-[#FEECEC]',
      iconColor: 'text-[#DC2626]',
    },
  ];

  return (
    <section
      aria-label="Student Performance Statistics"
      className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.key}
            className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-4 flex flex-col justify-between"
          >
            <div
              className={`w-9 h-9 rounded-[10px] ${card.iconBg} ${card.iconColor} flex items-center justify-center mb-3`}
              aria-hidden="true"
            >
              <Icon size={17} strokeWidth={2} />
            </div>

            <div>
              <div className="text-[11.5px] font-medium text-[#5C6B73]">
                {card.label}
              </div>
              <div className="text-[22px] font-extrabold text-[#1B2124] leading-tight mt-0.5 tabular-nums">
                {card.value}
              </div>
              <div className="text-[11px] text-[#6B7A86] mt-1 leading-snug">
                {card.subtext}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
