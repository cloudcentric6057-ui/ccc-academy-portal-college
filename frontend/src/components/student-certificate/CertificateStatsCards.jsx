import React from 'react';
import { Award, Calendar, CheckCircle2, Layers } from 'lucide-react';
import CertificateStatCard from './CertificateStatCard.jsx';
import { getCertificateStatusMeta } from '../../services/certificate/certificateEligibilityService.js';

export default function CertificateStatsCards({
  certificate,
  attendance,
  training,
  trailhead,
  eligibility,
}) {
  const statusMeta = getCertificateStatusMeta(certificate?.certificateStatus || 'IN_PROGRESS');
  const attPct = attendance?.attendancePct;
  const reqAttPct = attendance?.requiredPct ?? 80;
  const progPct = training?.completionPercentage ?? 0;
  const completedSessions = training?.completedSessions ?? 0;
  const totalSessions = training?.totalSessions ?? 45;
  const metCount = eligibility?.metCount ?? 0;
  const totalCount = eligibility?.totalCount ?? 0;
  const remainingCount = eligibility?.remainingCount ?? 0;

  const trailheadNote =
    trailhead?.progressPct !== null && trailhead?.progressPct !== undefined
      ? ` · Trailhead ${trailhead.progressPct}%`
      : '';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <CertificateStatCard
        icon={Award}
        iconBg="bg-[#EDE9FE]"
        iconColor="text-[#7C3AED]"
        label="Certificate status"
        value={statusMeta.label}
        subtext={
          certificate?.issueDate
            ? `Issued ${new Intl.DateTimeFormat('en-GB', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              }).format(new Date(certificate.issueDate))}`
            : 'Issued after completion'
        }
      />

      <CertificateStatCard
        icon={Calendar}
        iconBg="bg-[#E1F5EC]"
        iconColor="text-[#0B7A50]"
        label="Attendance"
        value={attPct !== null && attPct !== undefined ? `${attPct}%` : '—'}
        subtext={`Minimum ${reqAttPct}% required`}
        subtextTone={attPct !== null && attPct >= reqAttPct ? 'success' : 'default'}
      />

      <CertificateStatCard
        icon={Layers}
        iconBg="bg-[#E8F2FF]"
        iconColor="text-[#1A6FE0]"
        label="Programme progress"
        value={`${progPct}%`}
        subtext={`${completedSessions} of ${totalSessions} sessions done${trailheadNote}`}
      />

      <CertificateStatCard
        icon={CheckCircle2}
        iconBg="bg-[#FEF3C7]"
        iconColor="text-[#D97706]"
        label="Criteria met"
        value={`${metCount} / ${totalCount}`}
        subtext={remainingCount > 0 ? `${remainingCount} remaining` : 'All requirements met'}
        subtextTone={remainingCount === 0 && totalCount > 0 ? 'success' : 'default'}
      />
    </div>
  );
}
