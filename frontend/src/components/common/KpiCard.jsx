import React from 'react';
import Icon from './Icon.jsx';
import { TONE_MAP } from '../../utils/uiClasses.js';

export default function KpiCard({ icon, tone = 'blue', label, value, sub }) {
  return (
    <div className="bg-white rounded-[14px] shadow-[var(--shadow-card)] border border-[#e7eef2] min-w-0 px-5 py-[18px] flex gap-3.5 items-start">
      <div className={`w-11 h-11 rounded-[12px] grid place-items-center flex-none ${TONE_MAP[tone] || TONE_MAP.blue}`}>
        <Icon name={icon} size={22} />
      </div>
      <div className="min-w-0">
        <div className="text-[12px] font-semibold text-[#4d595e]">{label}</div>
        <div className="text-[26px] font-extrabold tracking-[-0.02em] leading-[1.2] tabular-nums">{value}</div>
        {sub ? <div className="text-[12px] text-[#4d595e] mt-0.5">{sub}</div> : null}
      </div>
    </div>
  );
}
