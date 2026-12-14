import React from 'react';
import { BadgeCheck, BookOpen, Compass, Star } from 'lucide-react';
import { formatTrailheadMetric } from '../../services/trailhead/trailheadIntegrationService.js';

export default function TrailheadStatsCards({
  profile,
  rankProgress,
  superbadges = [],
  certifications = [],
}) {
  const latestSuperbadge = superbadges?.[0];

  const cards = [
    {
      label: 'Trailblazer Rank',
      value: rankProgress?.currentRank || 'Not Available',
      sub:
        rankProgress?.nextRank && rankProgress?.pointsToNextRank !== null
          ? `${rankProgress.pointsToNextRank.toLocaleString()} pts to ${rankProgress.nextRank}`
          : 'Rank threshold tracking',
      icon: Compass,
      bg: 'bg-[#EDE9FE]',
      color: 'text-[#7C3AED]',
    },
    {
      label: 'Superbadges',
      value: formatTrailheadMetric(profile?.totalSuperbadges),
      sub: latestSuperbadge ? `Latest: ${latestSuperbadge.badgeName}` : 'Hands-on credentials',
      icon: Star,
      bg: 'bg-[#E8F2FF]',
      color: 'text-[#1A6FE0]',
    },
    {
      label: 'Certifications',
      value: formatTrailheadMetric(
        profile?.certificationCount ?? (certifications.length > 0 ? certifications.length : null),
      ),
      sub:
        certifications.length > 0
          ? certifications
              .slice(0, 2)
              .map((c) => c.certificationName)
              .join(' · ')
          : 'Verified credentials',
      icon: BadgeCheck,
      bg: 'bg-[#E7F8EE]',
      color: 'text-[#16A34A]',
    },
    {
      label: 'Trails Completed',
      value: formatTrailheadMetric(profile?.totalTrailsCompleted),
      sub:
        rankProgress?.progressPct !== null && rankProgress?.progressPct !== undefined
          ? `${rankProgress.progressPct}% toward next tier`
          : 'Guided learning paths',
      icon: BookOpen,
      bg: 'bg-[#E0F2FE]',
      color: 'text-[#0284C7]',
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((c) => {
        const IconComp = c.icon;
        return (
          <div
            key={c.label}
            className="bg-white rounded-[14px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-4 flex items-center gap-3.5 min-w-0"
          >
            <div className={`w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0 ${c.bg} ${c.color}`}>
              <IconComp size={20} strokeWidth={2} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-[#687780] truncate">{c.label}</div>
              <div className="text-[20px] font-extrabold text-[#1B2124] leading-tight truncate tabular-nums mt-0.5">
                {c.value}
              </div>
              <div className="text-[11.5px] text-[#687780] truncate mt-0.5">{c.sub}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
