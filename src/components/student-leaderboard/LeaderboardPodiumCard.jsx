import React from 'react';
import { Medal } from 'lucide-react';
import {
  getAvatarColor,
  getCategoryConfig,
} from '../../services/leaderboard/studentRankingService.js';

const PLACE_META = {
  1: {
    label: '1ST',
    medalColor: 'text-[#D97706]',
    cardBg: 'bg-gradient-to-b from-[#EDF5FF] to-[#F7FAFF] border-[#CFE2FF] md:py-7',
    orderCls: 'order-1 md:order-2',
  },
  2: {
    label: '2ND',
    medalColor: 'text-[#64748B]',
    cardBg: 'bg-white border-[#E8EEF1] md:py-5',
    orderCls: 'order-2 md:order-1',
  },
  3: {
    label: '3RD',
    medalColor: 'text-[#B45309]',
    cardBg: 'bg-white border-[#E8EEF1] md:py-5',
    orderCls: 'order-3 md:order-3',
  },
};

export default function LeaderboardPodiumCard({
  entry,
  position = 1,
  category = 'attendance',
  scope = 'batch',
}) {
  if (!entry) return null;
  const meta = PLACE_META[position] || PLACE_META[3];
  const cfg = getCategoryConfig(category);
  const avatarBg = getAvatarColor(entry.fullName || entry.studentCode);
  const subLabel = scope === 'college' ? `${entry.batchCode} · ${entry.collegeName}` : entry.batchCode;

  return (
    <div
      className={`rounded-[16px] border shadow-[var(--shadow-card)] px-5 py-5 flex flex-col items-center text-center min-w-0 transition-shadow ${
        meta.cardBg
      } ${meta.orderCls} ${entry.isCurrentUser ? 'ring-2 ring-[#2996FF]/40' : ''}`}
    >
      <div className="inline-flex items-center gap-1 text-[11px] font-extrabold tracking-wider text-[#687780] mb-3">
        <Medal size={14} className={meta.medalColor} aria-hidden="true" />
        <span>{meta.label}</span>
      </div>

      <div
        className={`w-14 h-14 rounded-full flex items-center justify-center text-white text-[18px] font-extrabold shrink-0 shadow-sm ${avatarBg}`}
        aria-hidden="true"
      >
        {entry.initials}
      </div>

      <div className="mt-3 text-[14.5px] font-bold text-[#1B2124] truncate max-w-full flex items-center gap-1.5 justify-center">
        <span className="truncate">{entry.fullName}</span>
        {entry.isCurrentUser ? (
          <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded-full bg-[#E7F1FF] text-[#1A6FE0] shrink-0">
            You
          </span>
        ) : null}
      </div>

      <div className="text-[12px] text-[#687780] mt-0.5 truncate max-w-full">{subLabel}</div>

      <div className="mt-2.5 text-[22px] font-extrabold text-[#1A6FE0] tabular-nums leading-tight">
        {cfg.formatMetric(entry)}
      </div>
    </div>
  );
}
