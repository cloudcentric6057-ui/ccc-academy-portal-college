import React from 'react';
import { clamp, num } from '../../utils/format.js';
import ProgressBar from '../common/ProgressBar.jsx';

export default function HorizontalBars({ items, max, fmt = (v) => num(v), color = '#3385f0' }) {
  const mx = max || Math.max(1, ...items.map((i) => i.value));

  return (
    <ul className="list-none m-0 p-0 grid gap-3.5">
      {items.map((i, idx) => {
        const pct = clamp((i.value / (i.max || mx)) * 100, 0, 100);
        return (
          <li key={i.key ?? `${i.label ?? 'bar'}-${idx}`}>
            <div className="flex justify-between gap-2.5 mb-1.5 font-semibold text-[13px]">
              <span>{i.label}</span>
              <span className="text-[#4d595e] tabular-nums">{i.text ?? fmt(i.value)}</span>
            </div>
            <ProgressBar pct={pct} color={i.color || color} />
            {i.sub ? <div className="text-[11px] text-[#4d595e] mt-1">{i.sub}</div> : null}
          </li>
        );
      })}
    </ul>
  );
}
