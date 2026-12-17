import React from 'react';
import { Medal } from 'lucide-react';

function PodiumCard({
  entry,
  place,
  showCollege = false,
  onSelect,
}) {
  if (!entry) return null;

  const isFirst = place === 1;
  const isSecond = place === 2;

  const badgeLabel = isFirst ? '1ST' : isSecond ? '2ND' : '3RD';
  const medalColor = isFirst
    ? 'text-[#D97706]'
    : isSecond
      ? 'text-[#64748B]'
      : 'text-[#C2410C]';

  const avatarBg = isFirst
    ? 'bg-[#B6822A]'
    : isSecond
      ? 'bg-[#2D7FF9]'
      : 'bg-[#E8832A]';

  return (
    <button
      type="button"
      onClick={() => onSelect?.(entry)}
      className={`w-full flex flex-col items-center justify-center text-center rounded-[16px] transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#1E88E5]/25 ${
        isFirst
          ? 'bg-gradient-to-b from-[#EAF2FF] via-[#F4F8FF] to-[#FAFCFF] border border-[#CFE1FE] px-6 py-8 md:min-h-[214px] shadow-[0_8px_24px_rgba(30,136,229,0.08)] hover:border-[#93C5FD]'
          : 'bg-white border border-[#E7EEF2] px-6 py-6 md:min-h-[190px] shadow-[0_1px_3px_rgba(16,24,40,0.03)] hover:border-[#CBD5E1]'
      }`}
    >
      <div className="inline-flex items-center justify-center gap-1 text-[11px] font-bold tracking-[0.06em] uppercase text-[#5C6B73]">
        <Medal size={13} className={medalColor} aria-hidden="true" />
        <span>{badgeLabel}</span>
      </div>

      <div
        className={`mx-auto mt-3 w-14 h-14 rounded-full ${avatarBg} text-white text-[18px] font-extrabold flex items-center justify-center shadow-sm shrink-0`}
        aria-hidden="true"
      >
        {entry.initials || 'ST'}
      </div>

      <div
        className={`mt-3 w-full font-bold text-[#1B2124] truncate ${
          isFirst ? 'text-[15px]' : 'text-[14.5px]'
        }`}
      >
        {entry.fullName}
      </div>
      <div className="w-full text-[12px] text-[#6B7A86] mt-0.5 truncate" title={entry.collegeName || entry.batchCode}>
        {showCollege && entry.collegeCode
          ? `${entry.batchCode} · ${entry.collegeCode}`
          : entry.batchCode}
      </div>

      <div
        className={`mt-2.5 font-extrabold text-[#1E88E5] tabular-nums leading-tight ${
          isFirst ? 'text-[24px]' : 'text-[22px]'
        }`}
      >
        {entry.scoreLabel}
      </div>
    </button>
  );
}

export default function LeaderboardPodium({ topThree = [], showCollege = false, onSelectLearner }) {
  if (!Array.isArray(topThree) || topThree.length === 0) {
    return null;
  }

  const first = topThree[0] || null;
  const second = topThree[1] || null;
  const third = topThree[2] || null;

  return (
    <section
      aria-label="Top three performers"
      className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end"
    >
      <div className="order-2 md:order-1 w-full min-w-0">
        <PodiumCard entry={second} place={2} showCollege={showCollege} onSelect={onSelectLearner} />
      </div>
      <div className="order-1 md:order-2 w-full min-w-0">
        <PodiumCard entry={first} place={1} showCollege={showCollege} onSelect={onSelectLearner} />
      </div>
      <div className="order-3 md:order-3 w-full min-w-0">
        <PodiumCard entry={third} place={3} showCollege={showCollege} onSelect={onSelectLearner} />
      </div>
    </section>
  );
}
