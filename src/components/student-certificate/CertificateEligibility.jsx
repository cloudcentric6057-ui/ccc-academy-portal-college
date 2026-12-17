import React from 'react';
import CertificateRequirementCard from './CertificateRequirementCard.jsx';
import { getCertificateStatusMeta } from '../../services/certificate/certificateEligibilityService.js';

export default function CertificateEligibility({
  eligibility,
  certificateStatus = 'IN_PROGRESS',
}) {
  const requirements = eligibility?.requirements || [];
  const meta = getCertificateStatusMeta(certificateStatus);

  const pillCls =
    meta.tone === 'green'
      ? 'bg-[#E7F8EE] text-[#15803D]'
      : meta.tone === 'amber'
      ? 'bg-[#FEF3C7] text-[#B45309]'
      : meta.tone === 'red'
      ? 'bg-[#FEE2E2] text-[#B91C1C]'
      : 'bg-[#E7F1FF] text-[#1A6FE0]';

  const dotCls =
    meta.tone === 'green'
      ? 'bg-[#16A34A]'
      : meta.tone === 'amber'
      ? 'bg-[#D97706]'
      : meta.tone === 'red'
      ? 'bg-[#DC2626]'
      : 'bg-[#1A6FE0]';

  return (
    <section
      id="eligibility-criteria"
      className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-5 sm:p-6 min-w-0 flex flex-col"
    >
      <div className="mb-4">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Eligibility criteria
        </h2>
        <p className="text-[12.5px] text-[#687780] mt-0.5">
          All requirements must be met before your certificate is issued
        </p>
        <div className="mt-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${pillCls}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />
            <span>{meta.label}</span>
          </span>
        </div>
      </div>

      {requirements.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] p-6 text-center text-[13px] text-[#687780]">
          No certificate requirements configured for this programme yet.
        </div>
      ) : (
        <div className="space-y-3.5">
          {requirements.map((req) => (
            <CertificateRequirementCard key={req.requirementId} requirement={req} />
          ))}
        </div>
      )}
    </section>
  );
}
