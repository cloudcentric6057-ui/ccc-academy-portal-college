import React from 'react';
import { Award, ExternalLink, Link2, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatTrailheadMetric } from '../../services/trailhead/trailheadIntegrationService.js';
import TrailheadSyncButton from './TrailheadSyncButton.jsx';

export default function TrailheadOverview({
  data,
  syncing = false,
  onSync,
  onOpenImport,
}) {
  const connected = Boolean(data?.connected && data?.profile);
  const profile = data?.profile;
  const student = data?.student;
  const rankProgress = data?.rankProgress;
  const latestSyncLog = Array.isArray(data?.syncLogs) ? data.syncLogs[0] : null;

  return null;

  /*
  if (!connected) {
    return (
      <section className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-[14px] bg-[#EAF2FF] text-[#1A6FE0] flex items-center justify-center shrink-0">
            <Award size={24} />
          </div>
          <div>
            <h2 className="text-[17px] font-extrabold text-[#1B2124]">
              Connect Your Salesforce Trailhead Profile
            </h2>
            <p className="text-[13px] text-[#687780] mt-1 max-w-2xl">
              Link your personal Trailblazer username (for example <code className="font-mono">rkashyap83</code>) in My Profile to sync points, badges, rank progress, certifications, and skills.
            </p>
          </div>
        </div>
        <Link
          to="/profile"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#1A6FE0] hover:bg-[#155BB8] text-white text-[13px] font-semibold shrink-0 no-underline"
        >
          <Link2 size={15} />
          <span>Connect in My Profile</span>
        </Link>
      </section>
    );
  }

  const initials =
    String(student?.fullName || profile.trailblazerUsername || 'TB')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('') || 'TB';

  return (
    <section className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          {profile.profileImageUrl ? (
            <img
              src={profile.profileImageUrl}
              alt={`${student?.fullName || profile.trailblazerUsername} Trailblazer avatar`}
              className="w-16 h-16 rounded-full object-cover border-2 border-[#CFE2FF] shrink-0"
            />
          ) : (
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#1A6FE0] to-[#0D4FA8] text-white text-[20px] font-extrabold flex items-center justify-center shrink-0 shadow-sm">
              {initials}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[19px] font-extrabold text-[#1B2124] truncate">
                {student?.fullName || profile.trailblazerUsername}
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EDE9FE] text-[#6D28D9] text-[11.5px] font-bold">
                <Trophy size={12} />
                {profile.currentRank || 'Rank Not Available'}
              </span>
              {profile.agentblazerStatus ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E7F8EE] text-[#15803D] text-[11.5px] font-bold">
                  <Sparkles size={12} />
                  Agentblazer · {profile.agentblazerStatus}
                </span>
              ) : null}
            </div>

            <div className="text-[13px] text-[#687780] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-semibold text-[#1B2124]">@{profile.trailblazerUsername}</span>
              <span>·</span>
              <a
                href={profile.profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#1A6FE0] hover:underline truncate max-w-[320px]"
              >
                {profile.profileUrl}
              </a>
            </div>

            {data?.syncMessage ? (
              <div className="mt-2 text-[12px] text-[#5C6B73] flex items-center gap-1.5">
                <ShieldCheck size={13.5} className="text-[#1A6FE0] shrink-0" />
                <span>{data.syncMessage}</span>
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end gap-2.5 shrink-0">
          <a
            href={profile.profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-[#CFE2FF] bg-[#EAF2FF] hover:bg-[#DCEBFF] text-[#1A6FE0] text-[12.5px] font-bold no-underline transition-colors"
          >
            <span>View Trailhead Profile</span>
            <ExternalLink size={13.5} />
          </a>

          <TrailheadSyncButton
            syncing={syncing}
            syncStatus={data?.syncStatus}
            lastSyncedAt={profile.lastSyncedAt}
            onSync={onSync}
            onOpenImport={onOpenImport}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-5 pt-5 border-t border-[#EDF2F5]">
        <div>
          <div className="text-[11.5px] text-[#687780] font-medium">Total Points</div>
          <div className="text-[17px] font-extrabold text-[#1B2124] tabular-nums mt-0.5">
            {formatTrailheadMetric(profile.totalPoints)}
          </div>
        </div>
        <div>
          <div className="text-[11.5px] text-[#687780] font-medium">Total Badges</div>
          <div className="text-[17px] font-extrabold text-[#1B2124] tabular-nums mt-0.5">
            {formatTrailheadMetric(profile.totalBadges)}
          </div>
        </div>
        <div>
          <div className="text-[11.5px] text-[#687780] font-medium">Trails Completed</div>
          <div className="text-[17px] font-extrabold text-[#1B2124] tabular-nums mt-0.5">
            {formatTrailheadMetric(profile.totalTrailsCompleted)}
          </div>
        </div>
        <div>
          <div className="text-[11.5px] text-[#687780] font-medium">Superbadges</div>
          <div className="text-[17px] font-extrabold text-[#1B2124] tabular-nums mt-0.5">
            {formatTrailheadMetric(profile.totalSuperbadges)}
          </div>
        </div>
        <div>
          <div className="text-[11.5px] text-[#687780] font-medium">Next Rank</div>
          <div className="text-[15px] font-bold text-[#1A6FE0] mt-0.5">
            {rankProgress?.nextRank || (rankProgress?.currentRank ? 'Top Tier' : 'Not Available')}
          </div>
        </div>
        <div>
          <div className="text-[11.5px] text-[#687780] font-medium">Points to Next Rank</div>
          <div className="text-[17px] font-extrabold text-[#1B2124] tabular-nums mt-0.5">
            {rankProgress?.pointsToNextRank !== null && rankProgress?.pointsToNextRank !== undefined
              ? Number(rankProgress.pointsToNextRank).toLocaleString()
              : 'Not Available'}
          </div>
        </div>
      </div>

      {latestSyncLog && (latestSyncLog.pointsDelta > 0 || latestSyncLog.newBadgesCount > 0 || latestSyncLog.newCertsCount > 0) ? (
        <div className="mt-4 rounded-[10px] bg-[#E7F8EE] border border-[#BBF7D0] px-3.5 py-2 text-[12px] font-semibold text-[#15803D]">
          Latest sync changes:{' '}
          {latestSyncLog.pointsDelta > 0 ? `+${latestSyncLog.pointsDelta.toLocaleString()} points · ` : ''}
          {latestSyncLog.newBadgesCount > 0 ? `+${latestSyncLog.newBadgesCount} newly earned badges · ` : ''}
          {latestSyncLog.newCertsCount > 0 ? `+${latestSyncLog.newCertsCount} certifications` : ''}
        </div>
      ) : null}
    </section>
  );
  */
}
