import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ExternalLink, Search, X } from 'lucide-react';
import Modal from '../common/Modal.jsx';

const CATEGORY_OPTIONS = [
  { id: 'ALL', label: 'All' },
  { id: 'MODULES', label: 'Modules' },
  { id: 'PROJECTS', label: 'Projects' },
  { id: 'SUPERBADGES', label: 'Superbadges' },
  { id: 'EVENT_COMMUNITY', label: 'Event & Community' },
  { id: 'PEER_ASSESSMENT', label: 'Peer Assessment' },
];

const CATEGORY_LABELS = {
  MODULES: 'Modules',
  PROJECTS: 'Projects',
  SUPERBADGES: 'Superbadges',
  EVENT_COMMUNITY: 'Event & Community',
  PEER_ASSESSMENT: 'Peer Assessment',
};

function formatEarnedDate(raw) {
  if (!raw) return 'Date unavailable';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export default function TrailheadBadges({ badges = [] }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [sortBy, setSortBy] = useState('recent');
  const [showAll, setShowAll] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = badges.filter((b) => {
      const catMatch = category === 'ALL' || (b.badgeCategory || 'MODULES') === category;
      const textMatch =
        !q ||
        String(b.badgeName || '').toLowerCase().includes(q) ||
        String(b.badgeDescription || '').toLowerCase().includes(q);
      return catMatch && textMatch;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'points') {
        return (b.pointsAwarded ?? -1) - (a.pointsAwarded ?? -1);
      }
      const ta = a.earnedAt ? new Date(a.earnedAt).getTime() : 0;
      const tb = b.earnedAt ? new Date(b.earnedAt).getTime() : 0;
      return tb - ta;
    });
  }, [badges, search, category, sortBy]);

  const visible = showAll ? filtered : filtered.slice(0, 6);

  return (
    <section className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[16px] font-bold text-[#1B2124]">Trailhead Badges</h3>
          <p className="text-[12.5px] text-[#687780] mt-0.5">
            Search, filter by category, or select a badge to inspect full details
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7A8B93] pointer-events-none"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search badges..."
              className="w-full pl-8 pr-7 py-1.5 text-[12.5px] rounded-[9px] border border-[#DCE5EB] bg-white text-[#1B2124] focus:outline-none focus:border-[#1A6FE0]"
            />
            {search ? (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear badge search"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7A8B93] hover:text-[#1B2124]"
              >
                <X size={13} />
              </button>
            ) : null}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort badges"
            className="px-2.5 py-1.5 text-[12.5px] rounded-[9px] border border-[#DCE5EB] bg-white text-[#1B2124] font-medium"
          >
            <option value="recent">Recently earned</option>
            <option value="points">Points awarded</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 rounded-[11px] bg-[#EAF2F5] w-fit max-w-full mb-4">
        {CATEGORY_OPTIONS.map((opt) => {
          const active = category === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setCategory(opt.id)}
              className={`px-3 py-1 rounded-[8px] text-[12px] cursor-pointer transition-all ${
                active
                  ? 'bg-white text-[#1B2124] font-bold shadow-xs'
                  : 'text-[#4D595E] hover:text-[#1B2124] font-semibold bg-transparent'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] p-8 text-center text-[13px] text-[#687780]">
          {badges.length === 0
            ? 'No synced Trailhead badges available yet. Use Sync Trailhead Data or Import Verified Data.'
            : 'No badges match the current search or category filter.'}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {visible.map((badge) => (
              <button
                key={badge.id || badge.badgeName}
                type="button"
                onClick={() => setSelectedBadge(badge)}
                className="text-left rounded-[14px] border border-[#E8EEF1] bg-[#FAFCFD] hover:bg-white hover:border-[#CFE2FF] hover:shadow-sm p-4 transition-all cursor-pointer flex items-start gap-3"
              >
                {badge.badgeImageUrl ? (
                  <img
                    src={badge.badgeImageUrl}
                    alt={badge.badgeName}
                    className="w-11 h-11 rounded-[10px] object-contain bg-white border border-[#EDF2F5] shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 rounded-[10px] bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
                    <Award size={20} />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-[13.5px] font-bold text-[#1B2124] leading-snug line-clamp-2">
                      {badge.badgeName}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="px-2 py-0.5 rounded-full bg-[#EDE9FE] text-[#6D28D9] text-[10.5px] font-bold">
                      {CATEGORY_LABELS[badge.badgeCategory] || badge.badgeCategory}
                    </span>
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#E7F8EE] text-[#15803D] text-[10.5px] font-bold">
                      <CheckCircle2 size={10} /> Completed
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2 text-[11.5px] text-[#687780]">
                    <span>{formatEarnedDate(badge.earnedAt)}</span>
                    <span className="font-bold text-[#1A6FE0] tabular-nums">
                      {badge.pointsAwarded !== null && badge.pointsAwarded !== undefined
                        ? `+${Number(badge.pointsAwarded).toLocaleString()} pts`
                        : 'Points N/A'}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {filtered.length > 6 ? (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="text-[12.5px] font-bold text-[#1A6FE0] hover:underline bg-transparent border-0 cursor-pointer"
              >
                {showAll ? 'Show fewer badges' : `View all ${filtered.length} badges`}
              </button>
            </div>
          ) : null}
        </>
      )}

      {selectedBadge ? (
        <Modal
          title={selectedBadge.badgeName}
          closeLabel="Close"
          onClose={() => setSelectedBadge(null)}
        >
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="px-2.5 py-0.5 rounded-full bg-[#EDE9FE] text-[#6D28D9] text-[11.5px] font-bold">
                {CATEGORY_LABELS[selectedBadge.badgeCategory] || selectedBadge.badgeCategory}
              </span>
              <span className="text-[12px] text-[#687780]">
                Earned {formatEarnedDate(selectedBadge.earnedAt)}
              </span>
              {selectedBadge.pointsAwarded !== null && selectedBadge.pointsAwarded !== undefined ? (
                <span className="text-[12.5px] font-bold text-[#1A6FE0] tabular-nums">
                  +{Number(selectedBadge.pointsAwarded).toLocaleString()} pts
                </span>
              ) : null}
            </div>
            <p className="text-[13.5px] text-[#4D595E] leading-relaxed">
              {selectedBadge.badgeDescription || 'Verified Salesforce Trailhead learning credential.'}
            </p>
            {selectedBadge.sourceUrl ? (
              <a
                href={selectedBadge.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#1A6FE0] hover:underline"
              >
                <span>Open on Trailhead</span>
                <ExternalLink size={13} />
              </a>
            ) : null}
          </div>
        </Modal>
      ) : null}
    </section>
  );
}
