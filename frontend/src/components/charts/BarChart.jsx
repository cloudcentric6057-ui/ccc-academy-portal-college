import React from 'react';
import { niceMax, axisLabel } from './Legend.jsx';
import { num } from '../../utils/format.js';

export default function BarChart({ items, height = 240, color = '#3385f0', fmt = num, max, unit = '', width = 680 }) {
  const W = width;
  const H = height;
  const pl = 44;
  const pr = 10;
  const pt = 14;
  const pb = 34;
  const mx = max || niceMax(Math.max(1, ...items.map((i) => i.value)));
  const bw = items.length ? (W - pl - pr) / items.length : W - pl - pr;
  const y = (v) => pt + (H - pt - pb) * (1 - v / mx);
  const step = Math.ceil(items.length / (W < 500 ? 6 : 12)) || 1;

  return (
    <svg className="w-full h-auto block" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Bar chart">
      {[0, 1, 2, 3, 4].map((t) => {
        const v = (mx * t) / 4;
        const yy = y(v);
        return (
          <g key={t}>
            <line x1={pl} x2={W - pr} y1={yy} y2={yy} stroke="#e6edf1" strokeWidth="1" />
            <text x={pl - 8} y={yy + 4} textAnchor="end" className="fill-[#5d6c73] text-[11px] font-sans">
              {axisLabel(v)}
            </text>
          </g>
        );
      })}
      {items.map((it, i) => {
        const w = Math.min(34, bw * 0.62);
        const xx = pl + i * bw + (bw - w) / 2;
        const yy = y(it.value);
        return (
          <g key={i}>
            <rect
              x={xx}
              y={yy}
              width={w}
              height={Math.max(0, H - pb - yy)}
              rx="5"
              fill={it.color || color}
            >
              <title>{`${it.label}: ${fmt(it.value)}${unit}`}</title>
            </rect>
            {i % step === 0 ? (
              <text x={xx + w / 2} y={H - 12} textAnchor="middle" className="fill-[#5d6c73] text-[11px] font-sans">
                {it.label}
              </text>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
