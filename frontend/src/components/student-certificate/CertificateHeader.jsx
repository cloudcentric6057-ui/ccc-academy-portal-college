import React from 'react';
import { Award, Shield } from 'lucide-react';
import { getCertificateStatusMeta } from '../../services/certificate/certificateEligibilityService.js';

export default function CertificateHeader({
  student,
  certificate,
  requiredAttendancePct = 80,
}) {
  const status = certificate?.certificateStatus || 'IN_PROGRESS';
  const meta = getCertificateStatusMeta(status);

  const bannerCls =
    meta.tone === 'green'
      ? 'bg-[#E7F8EE] border-[#BBF7D0] text-[#14532D]'
      : meta.tone === 'amber'
      ? 'bg-[#FEF3C7] border-[#FDE68A] text-[#78350F]'
      : meta.tone === 'red'
      ? 'bg-[#FEE2E2] border-[#FECACA] text-[#7F1D1D]'
      : 'bg-[#EAF2FF] border-[#CFE2FF] text-[#1E3A5F]';

  const iconCls =
    meta.tone === 'green'
      ? 'text-[#16A34A]'
      : meta.tone === 'amber'
      ? 'text-[#D97706]'
      : meta.tone === 'red'
      ? 'text-[#DC2626]'
      : 'text-[#1A6FE0]';

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[26px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight">
            Completion Certificate
          </h1>
          <p className="text-[13.5px] text-[#687780] mt-1">
            Earned upon completing the programme and meeting all eligibility rules
            {student?.programmeName || student?.batchCode
              ? ` · ${[student?.programmeName, student?.batchCode].filter(Boolean).join(' · ')}`
              : ''}
          </p>
        </div>

        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF7ED] border border-[#FED7AA] text-[#C2410C] text-[12px] font-semibold px-3.5 py-1.5 shrink-0 w-fit">
          <Shield size={14} aria-hidden="true" />
          <span>Certificate issued only on completion with {requiredAttendancePct}%+ attendance</span>
        </div>
      </div>

      <div className={`w-full rounded-[12px] border px-4 py-3 flex items-start sm:items-center gap-2.5 text-[13px] ${bannerCls}`}>
        <Award size={16} className={`${iconCls} shrink-0 mt-0.5 sm:mt-0`} aria-hidden="true" />
        <div>
          <strong className="font-bold">{meta.bannerLead}</strong>{' '}
          <span>
            {status === 'REJECTED' && certificate?.rejectionReason
              ? certificate.rejectionReason
              : status === 'REVOKED' && certificate?.revokeReason
              ? certificate.revokeReason
              : meta.bannerBody}
          </span>
        </div>
      </div>
    </div>
  );
}
