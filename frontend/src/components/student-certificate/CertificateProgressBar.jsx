import React from 'react';

export default function CertificateProgressBar({ value = 0, status = 'IN_PROGRESS' }) {
  const clamped = Math.min(100, Math.max(0, Number(value || 0)));
  const fillCls =
    status === 'MET'
      ? 'bg-[#16A34A]'
      : status === 'FAILED'
      ? 'bg-[#DC2626]'
      : status === 'UNAVAILABLE'
      ? 'bg-[#94A3B8]'
      : 'bg-[#2996FF]';

  return (
    <div className="w-full h-2 rounded-full bg-[#DCE6EE] overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 ${fillCls}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
