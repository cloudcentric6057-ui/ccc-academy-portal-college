import React from 'react';
import { Activity, Clock, Calendar, Zap, Trophy } from 'lucide-react';
import PerformanceStatCard from './PerformanceStatCard.jsx';

export default function PerformanceStats({ sandboxLogins, batchComparison }) {
  const cards = [
    {
      label: 'Total Sandbox logins',
      value: sandboxLogins?.total ?? 0,
      icon: Activity,
      iconBg: 'bg-[#E8F2FF]',
      iconColor: 'text-[#1A6FE0]',
    },
    {
      label: 'Last 7 days',
      value: sandboxLogins?.last7Days ?? 0,
      icon: Clock,
      iconBg: 'bg-[#DFF5F7]',
      iconColor: 'text-[#0D9488]',
    },
    {
      label: 'Last 30 days',
      value: sandboxLogins?.last30Days ?? 0,
      icon: Calendar,
      iconBg: 'bg-[#EFEAFF]',
      iconColor: 'text-[#6D4AFF]',
    },
    {
      label: 'Current streak',
      value: `${sandboxLogins?.currentStreakDays ?? 0}d`,
      icon: Zap,
      iconBg: 'bg-[#FFF3D6]',
      iconColor: 'text-[#C87D00]',
    },
    {
      label: 'Batch rank',
      value: batchComparison?.batchRank != null ? `#${batchComparison.batchRank}` : '—',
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
