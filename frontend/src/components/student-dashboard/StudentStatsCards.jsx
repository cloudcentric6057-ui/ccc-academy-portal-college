import React from 'react';
import {
  Award,
  Star,
  Activity,
  CalendarCheck,
  Trophy,
  Database,
  Target,
  Zap,
} from 'lucide-react';
import StatCard from './StatCard.jsx';

export default function StudentStatsCards({
  stats = [],
  batchCode = 'SRM-CHN-B1',
  trailheadProfile = null,
  rankProgress = null,
}) {
  const hasSyncedPoints =
    trailheadProfile && trailheadProfile.totalPoints !== null && trailheadProfile.totalPoints !== undefined;
  const hasSyncedBadges =
    trailheadProfile && trailheadProfile.totalBadges !== null && trailheadProfile.totalBadges !== undefined;

  const pointsValue = hasSyncedPoints
    ? Number(trailheadProfile.totalPoints).toLocaleString()
    : '2,315';
  const rankSub = rankProgress?.currentRank
    ? `${rankProgress.currentRank} rank`
    : trailheadProfile?.currentRank
    ? `${trailheadProfile.currentRank} rank`
    : 'Hiker rank';

  const badgesValue = hasSyncedBadges
    ? Number(trailheadProfile.totalBadges).toLocaleString()
    : '20';
  const trailsSub =
    trailheadProfile && trailheadProfile.totalTrailsCompleted !== null && trailheadProfile.totalTrailsCompleted !== undefined
      ? `${trailheadProfile.totalTrailsCompleted} trails · ${trailheadProfile.totalSuperbadges ?? 0} superbadges`
      : '2 trails · 0 superbadges';

  const items =
    stats.length > 0
      ? stats
      : [
          {
            label: 'Trailhead points',
            value: pointsValue,
            sub: rankSub,
            icon: Award,
            iconBg: 'bg-[#EFEAFF]',
            iconColor: 'text-[#6D4AFF]',
          },
          {
            label: 'Badges earned',
            value: badgesValue,
            sub: trailsSub,
            icon: Star,
            iconBg: 'bg-[#FFF4DB]',
            iconColor: 'text-[#C87D00]',
          },
          {
            label: 'Sandbox logins (30 days)',
            value: '17',
            sub: '26 total',
            icon: Activity,
            iconBg: 'bg-[#E6F0FE]',
            iconColor: 'text-[#1A6FE0]',
          },
          {
            label: 'Attendance',
            value: '81%',
            sub: 'Meets 80%+ for certificate',
            subClassName: 'text-[#0B7A50] font-semibold',
            icon: CalendarCheck,
            iconBg: 'bg-[#E1F5EC]',
            iconColor: 'text-[#0B7A50]',
          },
          {
            label: 'Batch rank',
            value: '#33',
            sub: `of 42 in ${batchCode}`,
            icon: Trophy,
            iconBg: 'bg-[#FDEAEA]',
            iconColor: 'text-[#D63B43]',
          },
          {
            label: 'Salesforce records',
            value: '152',
            sub: '39 leads created',
            icon: Database,
            iconBg: 'bg-[#DFF5F7]',
            iconColor: 'text-[#0C6F7B]',
          },
          {
            label: 'Avg quiz score',
            value: '77%',
            sub: '4 modules assessed',
            icon: Target,
            iconBg: 'bg-[#E8F1FF]',
            iconColor: 'text-[#2563EB]',
          },
          {
            label: 'Sandbox login streak',
            value: '1 days',
            sub: 'Last Sandbox login yesterday',
            icon: Zap,
            iconBg: 'bg-[#FEF3C7]',
            iconColor: 'text-[#B45309]',
          },
        ];

  return (
    <section aria-label="Student Statistics">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {items.map((item) => (
          <StatCard key={item.label} {...item} />
        ))}
      </div>
    </section>
  );
}
