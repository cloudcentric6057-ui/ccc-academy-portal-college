import React from 'react';
import { Shield, TrendingUp } from 'lucide-react';
import { formatTrailheadMetric } from '../../services/trailhead/trailheadIntegrationService.js';

export default function TrailblazerRankCard({ profile, rankProgress }) {
  const currentRank = rankProgress?.currentRank || 'Not Available';
  const nextRank = rankProgress?.nextRank;
  const pct = rankProgress?.progressPct;
  const pts = profile?.totalPoints;
  const toNext = rankProgress?.pointsToNextRank;

  return null;

  /*
  return (
    <section className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[16px] font-bold text-[#1B2124]">Trailblazer Rank & Progress</h3>
          <p className="text-[12.5px] text-[#687780] mt-0.5">
            Calculated from official Salesforce Trailblazer point and badge thresholds
          </p>
        </div>
        <div className="w-11 h-11 rounded-[12px] bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center shrink-0">
          <Shield size={22} />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-[12px] bg-[#F8FAFC] border border-[#EDF2F5] p-3.5">
          <div className="text-[11.5px] text-[#687780] font-medium">Current Rank</div>
          <div className="text-[17px] font-extrabold text-[#1B2124] mt-0.5">{currentRank}</div>
          <div className="text-[12px] text-[#1A6FE0] font-semibold mt-0.5 tabular-nums">
            {formatTrailheadMetric(pts, ' pts')}
          </div>
        </div>

        <div className="rounded-[12px] bg-[#F8FAFC] border border-[#EDF2F5] p-3.5">
          <div className="text-[11.5px] text-[#687780] font-medium">Next Rank</div>
          <div className="text-[17px] font-extrabold text-[#1B2124] mt-0.5">
            {nextRank || (rankProgress?.currentRank ? 'Maximum Tier Reached' : 'Not Available')}
          </div>
          <div className="text-[12px] text-[#687780] mt-0.5 tabular-nums">
            {rankProgress?.nextTierMinPoints !== null && rankProgress?.nextTierMinPoints !== undefined
              ? `${Number(rankProgress.nextTierMinPoints).toLocaleString()} pts threshold`
              : 'Threshold pending data'}
          </div>
        </div>

        <div className="rounded-[12px] bg-[#EAF2FF] border border-[#CFE2FF] p-3.5">
          <div className="text-[11.5px] text-[#1E3A5F] font-medium flex items-center gap-1">
            <TrendingUp size={12.5} />
            <span>Points Required</span>
          </div>
          <div className="text-[17px] font-extrabold text-[#1A6FE0] mt-0.5 tabular-nums">
            {toNext !== null && toNext !== undefined
              ? Number(toNext).toLocaleString()
              : 'Not Available'}
          </div>
          <div className="text-[12px] text-[#1E3A5F] mt-0.5">
            {pct !== null && pct !== undefined ? `${pct}% of current tier complete` : 'Sync points to calculate'}
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[12px] font-semibold text-[#687780] mb-1.5">
          <span>{currentRank}</span>
          <span>{pct !== null && pct !== undefined ? `${pct}%` : 'Not Available'}</span>
          <span>{nextRank || 'Top Tier'}</span>
        </div>
        <div className="w-full h-2.5 rounded-full bg-[#EBF2F5] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#2996FF] to-[#1A6FE0] transition-all duration-300"
            style={{ width: `${typeof pct === 'number' ? pct : 0}%` }}
          />
        </div>
      </div>
    </section>
  );
  */
}
