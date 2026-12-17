import React from 'react';
import { Trophy } from 'lucide-react';
import { getCategoryConfig } from '../../services/leaderboard/studentRankingService.js';

export default function StudentRankingBanner({
  currentStudent,
  totalRanked = 0,
  category = 'attendance',
  scope = 'batch',
}) {
  const cfg = getCategoryConfig(category);
  const metricText = currentStudent ? cfg.formatMetric(currentStudent) : '—';
  const scopeNoun = scope === 'college' ? 'in your college' : 'in your batch';

  return (
    <div className="w-full rounded-[12px] bg-[#EAF2FF] border border-[#D4E6FF] px-4 py-3 flex items-center gap-2.5 text-[13px] text-[#1E3A5F]">
      <Trophy size={16} className="text-[#1A6FE0] shrink-0" aria-hidden="true" />
      {currentStudent ? (
        <span>
          You are ranked <strong className="font-extrabold text-[#1B2124]">#{currentStudent.rank}</strong>{' '}
          of {totalRanked} on {cfg.bannerLabel} ({metricText}).
        </span>
      ) : (
        <span>
          {totalRanked > 0
            ? `No active ranking recorded for your account yet among ${totalRanked} learners ${scopeNoun}.`
            : `No learners available ${scopeNoun} yet.`}
        </span>
      )}
    </div>
  );
}
