import React from 'react';
import { clamp } from '../../utils/format.js';

export default function ProgressRing({ pct, size = 120, color = '#3385f0', label = '', stroke = 9 }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = clamp(pct, 0, 100);

  return (
    <div className="relative inline-block" style={{ width: `${size}px`, height: `${size}px` }}>
      <svg width={size} height={size} role="img" aria-label={`${label} ${p}%`}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#ebf2f5" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${(c * p) / 100} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <strong className="text-[22px] font-extrabold leading-[1.1]">{p}%</strong>
        <span className="text-[11px] text-[#4d595e] font-semibold">{label}</span>
      </div>
    </div>
  );
}
