import React from 'react';
import { sum, num } from '../../utils/format.js';

export default function DonutChart({ items, size = 168, center }) {
  const total = sum(items.map((i) => i.value)) || 1;
  let off = 25;

  const segments = items.map((it) => {
    const p = (it.value / total) * 100;
    const currentOff = off;
    off -= p;
    return { ...it, p, off: currentOff };
  });

  return (
    <div className="relative w-fit mx-auto">
      <svg width={size} height={size} viewBox="0 0 42 42" role="img" aria-label="Distribution chart">
        <circle cx="21" cy="21" r="15.9155" fill="none" stroke="#ebf2f5" strokeWidth="5" />
        {segments.map((it, idx) =>
          it.p > 0 ? (
            <circle
              key={it.key ?? `${it.label ?? 'segment'}-${idx}`}
              cx="21"
              cy="21"
              r="15.9155"
              fill="none"
              stroke={it.color}
              strokeWidth="5"
              strokeDasharray={`${Math.max(0, it.p - 0.6)} ${100 - Math.max(0, it.p - 0.6)}`}
              strokeDashoffset={it.off}
            >
              <title>{`${it.label}: ${num(it.value)} (${Math.round(it.p)}%)`}</title>
            </circle>
          ) : null
        )}
      </svg>
      {center ? (
        <div className="absolute inset-0 grid place-content-center text-center">
          <strong className="text-[24px] font-extrabold leading-[1.1]">{center.value}</strong>
          <span className="text-[11px] text-[#4d595e] font-semibold">{center.label}</span>
        </div>
      ) : null}
    </div>
  );
}
