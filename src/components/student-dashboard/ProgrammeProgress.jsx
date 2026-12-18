import React from 'react';

export default function ProgrammeProgress({
  percent = 0,
  sessionsDone = 0,
  remaining = 0,
  attendanceNote = '80%+ attendance required',
  criteriaNote = 'Complete Sandbox verification and eligibility checks to unlock certificate',
  onOpenCertificate,
}) {
  const size = 144;
  const stroke = 10;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <section
      id="programme-progress"
      className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full"
    >
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Programme progress
        </h2>
        <button
          type="button"
          onClick={onOpenCertificate}
          className="text-[12.5px] font-semibold text-[#4D595E] hover:text-[#1A6FE0] bg-transparent border-0 p-0 transition-colors"
        >
          Certificate
        </button>
      </div>

      <div className="flex items-center justify-center my-2">
        <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`Programme progress ${clamped}%`}>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#EBF2F5"
              strokeWidth={stroke}
            />
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="#1E82FF"
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[24px] font-extrabold text-[#1B2124] leading-none tabular-nums">
              {clamped}%
            </span>
            <span className="text-[12px] font-medium text-[#5C6B73] mt-1">complete</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 mt-4">
        <div className="bg-[#EEF4F7] rounded-[12px] px-4 py-3">
          <div className="text-[18px] font-extrabold text-[#1B2124] tabular-nums leading-tight">
            {sessionsDone}
          </div>
          <div className="text-[12px] font-medium text-[#5C6B73] mt-0.5">Sessions done</div>
        </div>
        <div className="bg-[#EEF4F7] rounded-[12px] px-4 py-3">
          <div className="text-[18px] font-extrabold text-[#1B2124] tabular-nums leading-tight">
            {remaining}
          </div>
          <div className="text-[12px] font-medium text-[#5C6B73] mt-0.5">Remaining</div>
        </div>
      </div>

      <div className="mt-3.5 rounded-[12px] bg-[#E8F2FF] border border-[#D4E6FF] px-4 py-3.5">
        <div className="text-[12.5px] font-bold text-[#1B2124]">Completion certificate</div>
        <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#1A6FE0] mt-1">
          <span className="w-1.5 h-1.5 rounded-full bg-[#1A6FE0] shrink-0" aria-hidden="true" />
          <span>{attendanceNote}</span>
        </div>
        <p className="text-[11.5px] text-[#5C6B73] mt-1">{criteriaNote}</p>
      </div>
    </section>
  );
}
