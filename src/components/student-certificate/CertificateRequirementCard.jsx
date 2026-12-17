import React from 'react';
import CertificateProgressBar from './CertificateProgressBar.jsx';

const REQ_BADGES = {
  MET: {
    label: 'Met',
    wrap: 'bg-[#E7F8EE] text-[#15803D]',
    dot: 'bg-[#16A34A]',
  },
  IN_PROGRESS: {
    label: 'In progress',
    wrap: 'bg-[#FEF3C7] text-[#B45309]',
    dot: 'bg-[#D97706]',
  },
  PENDING_VERIFICATION: {
    label: 'Pending verification',
    wrap: 'bg-[#EAF2FF] text-[#1A6FE0]',
    dot: 'bg-[#1A6FE0]',
  },
  FAILED: {
    label: 'Failed',
    wrap: 'bg-[#FEE2E2] text-[#B91C1C]',
    dot: 'bg-[#DC2626]',
  },
  UNAVAILABLE: {
    label: 'Unavailable',
    wrap: 'bg-[#EEF2F6] text-[#5C6B73]',
    dot: 'bg-[#7A8B93]',
  },
};

export default function CertificateRequirementCard({ requirement }) {
  const badge = REQ_BADGES[requirement.status] || REQ_BADGES.IN_PROGRESS;

  return (
    <div className="rounded-[14px] bg-[#F4F8FA] border border-[#E8EEF1] p-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h3 className="text-[14px] font-bold text-[#1B2124] leading-snug">
            {requirement.requirementName}
          </h3>
          {requirement.isMandatory ? (
            <span className="px-2 py-0.5 rounded-full bg-[#EDE9FE] text-[#6D28D9] text-[10.5px] font-bold">
              Mandatory
            </span>
          ) : null}
        </div>
      </div>

      <div>
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${badge.wrap}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
          <span>{badge.label}</span>
        </span>
      </div>

      {requirement.description ? (
        <p className="text-[12px] text-[#687780] leading-relaxed">{requirement.description}</p>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#4D595E]">
        <span>
          Current: <strong className="text-[#1B2124]">{requirement.currentLabel}</strong>
        </span>
        <span>
          Required: <strong className="text-[#1B2124]">{requirement.requiredLabel}</strong>
        </span>
      </div>

      <CertificateProgressBar
        value={requirement.completionPercentage}
        status={requirement.status}
      />
    </div>
  );
}
