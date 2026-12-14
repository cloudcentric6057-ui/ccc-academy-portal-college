import React from 'react';

export default function SessionsHeader({ batchCode, scheduleLabel, trainerName }) {
  const parts = [batchCode, scheduleLabel, trainerName ? `Trainer ${trainerName}` : null].filter(Boolean);

  return (
    <div className="min-w-0">
      <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight">
        Sessions
      </h1>
      <p className="text-[13.5px] text-[#5C6B73] mt-1">
        {parts.join(' · ') || 'Your assigned batch training schedule and attendance'}
      </p>
    </div>
  );
}
