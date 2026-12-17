import React from 'react';

export const CHART_COLORS = ['#3385f0', '#7c5cff', '#14a8b8', '#f08a33', '#e0527a', '#2fa36b', '#c9892b', '#6b7bd6'];

export function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

export function axisLabel(v) {
  if (v >= 100000) return `${+(v / 100000).toFixed(1)}L`;
  if (v >= 1000) return `${+(v / 1000).toFixed(1)}K`;
  return +v.toFixed(1);
}

export function Legend({ items }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 list-none p-0 mt-2.5 mb-0 text-[12px] text-[#4d595e] font-semibold">
      {items.map((item, idx) => (
        <li key={item.key ?? `${item.label ?? 'item'}-${idx}`}>
          <i className="inline-block w-2.5 h-2.5 rounded-[3px] mr-1.5" style={{ background: item.color }} />
          {item.label}
          {item.value != null ? (
            <>
              {' '}
              <b className="text-[#1b2124]">{item.value}</b>
            </>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
