import React from 'react';
import { ExternalLink } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { getCertificateStatusMeta } from '../../services/certificate/certificateEligibilityService.js';

export default function CertificateDetails({ open, data, onClose }) {
  if (!open || !data) return null;

  const { student, certificate, attendance, training, trailhead } = data;
  const meta = getCertificateStatusMeta(certificate?.certificateStatus);

  const rows = [
    ['Certificate ID', certificate?.certificateId || 'Pending'],
    ['Status', meta.label],
    ['Recipient', student?.fullName || '—'],
    ['Registration No.', student?.studentCode || '—'],
    ['College', student?.collegeName || '—'],
    ['Programme', student?.programmeName || '—'],
    ['Batch', student?.batchCode || '—'],
    ['Attendance', attendance?.attendancePct !== null && attendance?.attendancePct !== undefined ? `${attendance.attendancePct}% (Min ${attendance.requiredPct}%)` : 'Not Available'],
    ['Sessions Completed', `${training?.completedSessions ?? 0} of ${training?.totalSessions ?? 45}`],
    ['Trailhead Account', trailhead?.username ? `@${trailhead.username} (${trailhead.badgesCount ?? 0} badges)` : 'Not connected'],
    ['Issued Date', certificate?.issueDate ? new Date(certificate.issueDate).toLocaleString() : 'Not issued yet'],
  ];

  return (
    <Modal title="Certificate Details" closeLabel="Close" onClose={onClose}>
      <div className="space-y-4">
        <dl className="divide-y divide-[#EDF2F5] text-[13px]">
          {rows.map(([label, val]) => (
            <div key={label} className="py-2 flex items-center justify-between gap-4">
              <dt className="text-[#687780] font-medium">{label}</dt>
              <dd className="text-[#1B2124] font-bold text-right m-0">{val}</dd>
            </div>
          ))}
        </dl>

        {certificate?.isUnlocked && certificate?.verificationUrl ? (
          <a
            href={certificate.verificationUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#1A6FE0] hover:underline"
          >
            <span>Open Public Verification Page</span>
            <ExternalLink size={13} />
          </a>
        ) : null}
      </div>
    </Modal>
  );
}
