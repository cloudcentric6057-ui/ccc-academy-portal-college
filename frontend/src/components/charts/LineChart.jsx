import React, { useId } from 'react';
import { niceMax, axisLabel, Legend } from './Legend.jsx';
import { num } from '../../utils/format.js';

export default function LineChart({ labels, series, height = 260, area = true, fmt = num, unit = '', width = 680 }) {
  const uid = useId().replace(/:/g, '');
  const W = width;
  const H = height;
  const pl = 44;
  const pr = 14;
  const pt = 14;
  const pb = 30;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.data)));
  const x = (i) => pl + (labels.length <= 1 ? 0 : (i * (W - pl - pr)) / (labels.length - 1));
  const y = (v) => pt + (H - pt - pb) * (1 - v / max);
  const step = Math.ceil(labels.length / (W < 500 ? 5 : 8));

  return (
    <>
      <svg
        className="w-full h-auto block"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${series.map((s) => s.name).join(', ')} trend`}
      >
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.name} id={`lg-${uid}-${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={s.color} stopOpacity=".22" />
              <stop offset="1" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {[0, 1, 2, 3, 4].map((t) => {
          const v = (max * t) / 4;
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
        {labels.map((l, i) => {
          if (i % step === 0 && (labels.length - 1 - i >= step * 0.6 || i === labels.length - 1)) {
            return (
              <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="fill-[#5d6c73] text-[11px] font-sans">
                {l}
              </text>
            );
          }
          return null;
        })}
        {series.map((s, si) => {
          const pts = s.data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
          return (
            <g key={s.name}>
              {area && s.data.length > 1 ? (
                <path
                  d={`M${x(0)},${y(0)} L${pts.join(' L')} L${x(s.data.length - 1)},${y(0)} Z`}
                  fill={`url(#lg-${uid}-${si})`}
                />
              ) : null}
              <polyline
                points={pts.join(' ')}
                fill="none"
                stroke={s.color}
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {labels.length <= 40
                ? s.data.map((v, i) => (
                    <circle key={i} cx={x(i)} cy={y(v)} r="3.4" fill="#fff" stroke={s.color} strokeWidth="2">
                      <title>{`${s.name} · ${labels[i]}: ${fmt(v)}${unit}`}</title>
                    </circle>
                  ))
                : null}
            </g>
          );
        })}
      </svg>
      <Legend items={series.map((s) => ({ label: s.name, color: s.color }))} />
    </>
  );
}
