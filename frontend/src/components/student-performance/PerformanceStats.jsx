import React from 'react';
import { Activity, Clock, Calendar, Zap, Trophy } from 'lucide-react';
import PerformanceStatCard from './PerformanceStatCard.jsx';

export default function PerformanceStats({ sandboxLogins, batchComparison, verified = true }) {
  const showVal = (val, suffix = '') => {
    if (!verified || val === null || val === undefined) return '--';
    return `${val}${suffix}`;
  };

  const cards = [
    {
      label: 'Total Sandbox logins',
      value: showVal(sandboxLogins?.total),
      icon: Activity,
      iconBg: 'bg-[#E8F2FF]',
      iconColor: 'text-[#1A6FE0]',
    },
    {
      label: 'Last 7 days',
      value: showVal(sandboxLogins?.last7Days),
      icon: Clock,
      iconBg: 'bg-[#DFF5F7]',
      iconColor: 'text-[#0D9488]',
    },
    {
      label: 'Last 30 days',
      value: showVal(sandboxLogins?.last30Days),
      icon: Calendar,
      iconBg: 'bg-[#EFEAFF]',
      iconColor: 'text-[#6D4AFF]',
    },
    {
      label: 'Current streak',
      value: showVal(sandboxLogins?.currentStreakDays, 'd'),
      icon: Zap,
      iconBg: 'bg-[#FFF3D6]',
      iconColor: 'text-[#C87D00]',
    },
    {
      label: 'Batch rank',
      value: verified && batchComparison?.batchRank != null ? `#${batchComparison.batchRank}` : '--',
      icon: Trophy,
      iconBg: 'bg-[#FDEAEA]',
      iconColor: 'text-[#D63B43]',
    },
  ];

  return (
    <section aria-label="Performance Statistics">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-4">
        {cards.map((card) => (
          <PerformanceStatCard key={card.label} {...card} />
        ))}
      </div>
    </section>
  );
}
