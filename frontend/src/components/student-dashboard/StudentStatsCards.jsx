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
  batchCode = '',
  verified = false,
  trailheadProfile = null,
  rankProgress = null,
}) {
  const hasSyncedPoints =
    trailheadProfile && trailheadProfile.totalPoints !== null && trailheadProfile.totalPoints !== undefined;
  const hasSyncedBadges =
    trailheadProfile && trailheadProfile.totalBadges !== null && trailheadProfile.totalBadges !== undefined;

  const pointsValue = hasSyncedPoints
    ? Number(trailheadProfile.totalPoints).toLocaleString()
    : '--';
  const rankSub = rankProgress?.currentRank
    ? `${rankProgress.currentRank} rank`
    : trailheadProfile?.currentRank
      ? `${trailheadProfile.currentRank} rank`
      : 'Trailhead profile unavailable';

  const badgesValue = hasSyncedBadges
    ? Number(trailheadProfile.totalBadges).toLocaleString()
    : '--';
  const trailsSub =
    trailheadProfile &&
    trailheadProfile.totalTrailsCompleted !== null &&
    trailheadProfile.totalTrailsCompleted !== undefined
      ? `${trailheadProfile.totalTrailsCompleted} trails · ${trailheadProfile.totalSuperbadges ?? 0} superbadges`
      : 'Link Trailblazer in My Profile';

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
            value: '--',
            sub: verified ? 'No logins recorded' : 'Verify Sandbox to unlock',
            icon: Activity,
            iconBg: 'bg-[#E6F0FE]',
            iconColor: 'text-[#1A6FE0]',
          },
          {
            label: 'Attendance',
            value: '--',
            sub: 'No sessions recorded yet',
            icon: CalendarCheck,
            iconBg: 'bg-[#E1F5EC]',
            iconColor: 'text-[#0B7A50]',
          },
          {
            label: 'Batch rank',
            value: '--',
            sub: batchCode ? `in ${batchCode}` : 'Not ranked yet',
            icon: Trophy,
            iconBg: 'bg-[#FDEAEA]',
            iconColor: 'text-[#D63B43]',
          },
          {
            label: 'Salesforce records',
            value: '--',
            sub: verified ? 'No records synced' : 'Verify Sandbox to unlock',
            icon: Database,
            iconBg: 'bg-[#DFF5F7]',
            iconColor: 'text-[#0C6F7B]',
          },
          {
            label: 'Avg quiz score',
            value: '--',
            sub: 'No quizzes assessed yet',
            icon: Target,
            iconBg: 'bg-[#E8F1FF]',
            iconColor: 'text-[#2563EB]',
          },
          {
            label: 'Sandbox login streak',
            value: '--',
            sub: verified ? 'No streak recorded' : 'Verify Sandbox to unlock',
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
