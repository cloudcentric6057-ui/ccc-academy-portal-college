import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, ChevronLeft, ChevronRight } from 'lucide-react';
import EmptyState from '../common/EmptyState.jsx';
import { btnClass } from '../../utils/uiClasses.js';

const PAGE_SIZE = 10;

function formatBadgeSubline(earnedLabel) {
  const raw = String(earnedLabel || '').trim();
  if (!raw) return 'Earned date unavailable';
  if (/^(earned|verified)\b/i.test(raw)) return raw;
  return `Earned ${raw}`;
}

export default function RecentTrailheadBadges({ trailhead, onRetry }) {
  const username = trailhead?.username;
  const badges = Array.isArray(trailhead?.recentBadges) ? trailhead.recentBadges : [];
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [username, badges.length]);

  const totalItems = badges.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const visibleBadges = badges.slice(startIdx, startIdx + PAGE_SIZE);
  const pages = Array.from({ length: totalPages }, (_, idx) => idx + 1);

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 min-w-0">
      <div className="mb-4 flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
            Recent Trailhead badges
          </h2>
          <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
            {username ? `@${username}` : 'Trailblazer profile not linked yet'}
          </p>
        </div>
        {username ? (
          <a
            href={`https://www.salesforce.com/trailblazer/${encodeURIComponent(username)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[12.5px] font-semibold text-[#1A6FE0] hover:underline"
          >
            View Trailblazer profile
          </a>
        ) : null}
      </div>

      {!trailhead?.configured ? (
        <div className="py-4 text-center">
          <EmptyState
            icon="award"
            title="Trailblazer username not configured"
            msg="Save your Trailblazer username in My Profile to sync your live Trailhead points and earned badges."
          />
          <Link to="/profile" className={btnClass('primary', { sm: true })}>
            Link Trailblazer username
          </Link>
        </div>
      ) : trailhead.status === 'UNAVAILABLE' && badges.length === 0 ? (
        <div className="py-4 text-center">
          <EmptyState
            icon="alert"
            title="Trailhead profile unavailable"
            msg={trailhead.error || `Could not retrieve public Trailhead badges for @${username} right now.`}
          />
          {onRetry ? (
            <button type="button" onClick={onRetry} className={btnClass('secondary', { sm: true })}>
              Retry
            </button>
          ) : null}
        </div>
      ) : badges.length === 0 ? (
        <EmptyState
          icon="award"
          title="No Trailhead badges earned yet"
          msg={`No earned badges were found yet on @${username}. Complete a module on Trailhead and refresh!`}
        />
      ) : (
        <>
          <div className="divide-y divide-[#EDF2F5]">
            {visibleBadges.map((badge, idx) => (
              <div
                key={badge.id || `${badge.name}-${startIdx + idx}`}
                className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4 flex-wrap sm:flex-nowrap"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-[10px] bg-[#FEF3C7] text-[#B45309] flex items-center justify-center shrink-0">
                    {badge.iconUrl ? (
                      <img
                        src={badge.iconUrl}
                        alt=""
                        className="w-6 h-6 object-contain"
                        loading="lazy"
                      />
                    ) : (
                      <Award size={18} strokeWidth={2} aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-bold text-[#1B2124] truncate">
                      {badge.name}
                    </div>
                    <div className="text-[12px] text-[#5C6B73] mt-0.5">
                      {formatBadgeSubline(badge.earnedLabel)}
                    </div>
                  </div>
                </div>

                <div className="text-[13.5px] font-bold text-[#1B2124] tabular-nums shrink-0">
                  {typeof badge.points === 'number' ? `+${badge.points}` : 'Earned'}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-4 mt-3 border-t border-[#EDF2F5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-[12.5px] text-[#5C6B73] tabular-nums">
              Showing {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, totalItems)} of {totalItems} badges
            </div>

            {totalPages > 1 ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  aria-label="Previous badges page"
                  className="w-8 h-8 rounded-[8px] border border-[#E7EEF2] bg-white hover:bg-[#F8FAFC] text-[#4D595E] flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={15} />
                </button>

                {pages.map((p) => {
                  const active = p === safePage;
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPage(p)}
                      aria-current={active ? 'page' : undefined}
                      className={`w-8 h-8 rounded-[8px] text-[12.5px] font-bold flex items-center justify-center cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1A6FE0] text-white shadow-xs'
                          : 'bg-white border border-[#E7EEF2] text-[#4D595E] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  aria-label="Next badges page"
                  className="w-8 h-8 rounded-[8px] border border-[#E7EEF2] bg-white hover:bg-[#F8FAFC] text-[#4D595E] flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
