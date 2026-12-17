import React from 'react';
import { parseDate, addDays, fmtDate } from '../../utils/date.js';

const HM_COLORS = ['bg-[#eef3f6]', 'bg-[#cfe1fc]', 'bg-[#9cc2f8]', 'bg-[#5f9df3]', 'bg-[#1a6fe0]'];

export default function LoginHeatmap({ values, startIso }) {
  const first = parseDate(startIso);
  const lead = (first.getDay() + 6) % 7;
  const cells = Array(lead).fill(null).concat(values);
  const cols = Math.ceil(cells.length / 7);
  const mx = Math.max(1, ...values);

  return (
    <div className="flex gap-1 overflow-x-auto pb-1" role="img" aria-label="Salesforce Sandbox login activity heatmap">
      {Array.from({ length: cols }, (_, c) => (
        <div key={c} className="grid gap-1 grid-rows-[repeat(7,16px)]">
          {Array.from({ length: 7 }, (_, r) => {
            const idx = c * 7 + r;
            const v = cells[idx];
            if (v === undefined || v === null) {
              return <span key={r} className="w-4 h-4 rounded-[4px] bg-transparent" />;
            }
            const lvl = v === 0 ? 0 : Math.min(4, Math.ceil((v / mx) * 4));
            const dateLabel = fmtDate(addDays(startIso, idx - lead));
            return (
              <span
                key={r}
                className={`w-4 h-4 rounded-[4px] ${HM_COLORS[lvl]}`}
                title={`${dateLabel}: ${v} Sandbox login${v === 1 ? '' : 's'}`}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}
