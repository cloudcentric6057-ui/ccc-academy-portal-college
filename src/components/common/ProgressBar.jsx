import React from 'react';
import { clamp } from '../../utils/format.js';

export default function ProgressBar({ pct, color }) {
  const safePct = clamp(pct, 0, 100);
  return (
    <div
      className="h-2 bg-[#ebf2f5] rounded-[50px] overflow-hidden"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span
        className="block h-full rounded-[50px] bg-[#3385f0] transition-[width] duration-250"
        style={{ width: `${safePct}%`, ...(color ? { background: color } : {}) }}
      />
    </div>
  );
}
