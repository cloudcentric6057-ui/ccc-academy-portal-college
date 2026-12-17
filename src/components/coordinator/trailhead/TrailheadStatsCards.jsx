import React from 'react';
import { Award, Layers, Star, Zap } from 'lucide-react';

export default function TrailheadStatsCards({ summary }) {
  const s = summary || {
    totalPoints: 0,
    avgPoints: 0,
    totalBadges: 0,
    totalTrailsCompleted: 0,
    totalSuperbadges: 0,
    linkedProfilesCount: 0,
    totalStudentsCount: 0,
  };

  const cards = [
    {
      key: 'totalPoints',
      label: 'Total points',
      value: Number(s.totalPoints || 0).toLocaleString(),
      subtext: `${Number(s.avgPoints || 0).toLocaleString()} avg per student`,
      icon: Award,
      iconBg: 'bg-[#F3EEFE]',
      iconColor: 'text-[#7C3AED]',
    },
    {
      key: 'badgesEarned',
      label: 'Badges earned',
      value: Number(s.totalBadges || 0).toLocaleString(),
      subtext: `${s.linkedProfilesCount || 0} linked profiles`,
      icon: Star,
      iconBg: 'bg-[#FEF6E7]',
      iconColor: 'text-[#D97706]',
    },
    {
      key: 'trailsCompleted',
      label: 'Trails completed',
      value: Number(s.totalTrailsCompleted || 0).toLocaleString(),
      subtext: `Across ${s.totalStudentsCount || 0} students`,
      icon: Layers,
      iconBg: 'bg-[#E6F7FA]',
      iconColor: 'text-[#0891B2]',
    },
    {
      key: 'superbadges',
      label: 'Superbadges',
      value: Number(s.totalSuperbadges || 0).toLocaleString(),
      subtext: 'Verified credentials',
      icon: Zap,
      iconBg: 'bg-[#E7F8F0]',
      iconColor: 'text-[#059669]',
    },
  ];

  return (
    <section
      aria-label="Trailhead Summary Cards"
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
