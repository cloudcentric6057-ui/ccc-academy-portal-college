import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  Cloud,
  ExternalLink,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import ModalPortal from '../../common/ModalPortal.jsx';
import { coordinatorStudentService } from '../../../services/coordinatorStudentService.js';

export default function StudentDetailsModal({
  open,
  student = null,
  onClose,
  onEdit,
  onDelete,
}) {
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !student?.id) return;
    let active = true;
    setLoading(true);
    setError('');
    setDetail(null);

    coordinatorStudentService
      .getOne(student.id)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load detailed student profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, student?.id]);

  if (!open || !student) return null;

  const summary = detail?.summary || student;
  const recentLogins = detail?.loginHistory || [];
  const certifications = detail?.trailheadCertifications || [];

  const handleDeleteClick = async () => {
    if (!onDelete) return;
    setDeleting(true);
    try {
      await onDelete(summary);
      onClose?.();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <ModalPortal onClose={onClose} closeOnBackdrop={!deleting} closeOnEscape={!deleting}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-details-title"
        className="my-auto mx-auto bg-white rounded-[18px] border border-[#E1E8EE] shadow-xl w-full max-w-[700px] max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[#EEF3F6] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-full bg-[#1E88E5] text-white text-[14px] font-bold flex items-center justify-center shrink-0">
              {summary.initials || 'ST'}
            </div>
            <div className="min-w-0">
              <h2
                id="student-details-title"
                className="text-[17px] font-bold text-[#1B2124] truncate"
              >
                {summary.fullName}
              </h2>
              <div className="text-[12px] text-[#6B7A86] flex flex-wrap items-center gap-2">
                <span>{summary.studentId}</span>
                <span>·</span>
                <span>{summary.batchCode}</span>
                <span>·</span>
                <span>{summary.programmeName}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close student details"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B7A86] hover:bg-[#F4F8FA] cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {error ? (
            <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12.5px]">
              {error}
            </div>
          ) : null}

          {/* Metric Highlights */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-[12px] bg-[#F8FAFC] border border-[#E7EEF2]">
              <div className="text-[11px] font-semibold text-[#6B7A86] uppercase">
                Trailhead Pts
              </div>
              <div className="text-[20px] font-extrabold text-[#1B2124] mt-1 tabular-nums">
                {Number(summary.trailheadPoints || 0).toLocaleString()}
              </div>
              <div className="text-[11px] text-[#5C6B73]">
                {summary.trailheadRank || 'Learner'} · {summary.trailheadBadges || 0} badges
              </div>
            </div>

            <div className="p-3.5 rounded-[12px] bg-[#F8FAFC] border border-[#E7EEF2]">
              <div className="text-[11px] font-semibold text-[#6B7A86] uppercase">
                Attendance
              </div>
              <div className="text-[20px] font-extrabold text-[#1B2124] mt-1 tabular-nums">
                {summary.attendancePct ?? 0}%
              </div>
              <div className="text-[11px] text-[#5C6B73]">
                {summary.attendanceAttended ?? 0} / {summary.attendanceTotal ?? 0} sessions
              </div>
            </div>

            <div className="p-3.5 rounded-[12px] bg-[#F8FAFC] border border-[#E7EEF2]">
              <div className="text-[11px] font-semibold text-[#6B7A86] uppercase">
                Logins (30d)
              </div>
              <div className="text-[20px] font-extrabold text-[#1B2124] mt-1 tabular-nums">
                {summary.sandboxLogins30d ?? 0}
              </div>
              <div className="text-[11px] text-[#5C6B73]">
                Last: {summary.lastSandboxLoginRelative || 'Never'}
              </div>
            </div>

            <div className="p-3.5 rounded-[12px] bg-[#F8FAFC] border border-[#E7EEF2]">
              <div className="text-[11px] font-semibold text-[#6B7A86] uppercase">
                Certifications
              </div>
              <div className="text-[20px] font-extrabold text-[#1B2124] mt-1">
                {summary.salesforceCertified ? 'Yes' : 'No'}
              </div>
              <div className="text-[11px] text-[#5C6B73]">
                Cert Downloaded: {summary.certificateDownloaded ? 'Yes' : 'No'}
              </div>
            </div>
          </div>

          {/* Contact & Salesforce Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAFC] rounded-[14px] p-4 border border-[#E7EEF2]">
            <div className="space-y-2.5 text-[12.5px]">
              <div className="flex items-center gap-2 text-[#1B2124]">
                <Mail size={14} className="text-[#6B7A86] shrink-0" />
                <span className="font-medium truncate">{summary.email}</span>
              </div>
              <div className="flex items-center gap-2 text-[#1B2124]">
                <Phone size={14} className="text-[#6B7A86] shrink-0" />
                <span>{summary.mobileNumber || 'N/A'}</span>
              </div>
              <div className="flex items-center gap-2 text-[#1B2124]">
                <UserCheck size={14} className="text-[#6B7A86] shrink-0" />
                <span>Trainer: {summary.trainerName || 'Unassigned'}</span>
              </div>
            </div>

            <div className="space-y-2.5 text-[12.5px]">
              <div className="flex items-center gap-2 text-[#1B2124]">
                <Cloud size={14} className="text-[#6B7A86] shrink-0" />
                <span className="truncate">
                  SF User: <span className="font-mono">{summary.salesforceUsername}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 text-[#1B2124]">
                <Calendar size={14} className="text-[#6B7A86] shrink-0" />
                <span className="truncate">Sandbox: {summary.sandboxName || 'Not assigned'}</span>
              </div>
              <div className="flex items-center gap-2 text-[#1B2124]">
                <Award size={14} className="text-[#6B7A86] shrink-0" />
                {summary.trailblazerUsername ? (
                  <a
                    href={`https://www.salesforce.com/trailblazer/${summary.trailblazerUsername}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#1E88E5] font-semibold hover:underline"
                  >
                    <span>@{summary.trailblazerUsername}</span>
                    <ExternalLink size={12} />
                  </a>
                ) : (
                  <span className="text-[#6B7A86]">No Trailblazer linked</span>
                )}
              </div>
            </div>
          </div>

          {loading ? (
            <div className="py-4 flex items-center justify-center gap-2 text-[12.5px] text-[#6B7A86]">
              <Loader2 size={15} className="animate-spin text-[#1E88E5]" />
              <span>Loading certifications and recent Sandbox logins…</span>
            </div>
          ) : (
            <>
              {certifications.length > 0 ? (
                <div>
                  <h3 className="text-[12.5px] font-bold text-[#1B2124] mb-2">
                    Salesforce Certifications ({certifications.length})
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {certifications.map((cert) => (
                      <span
                        key={cert.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E7F8F0] text-[#059669] text-[12px] font-semibold"
                      >
                        <Award size={13} />
                        {cert.certificationName}
                      </span>
                    ))}
                  </div>
                </div>
              ) : null}

              <div>
                <h3 className="text-[12.5px] font-bold text-[#1B2124] mb-2">
                  Recent Sandbox Logins
                </h3>
                {recentLogins.length === 0 ? (
                  <p className="text-[12px] text-[#6B7A86]">
                    No Sandbox login activity recorded yet.
                  </p>
                ) : (
                  <div className="border border-[#E7EEF2] rounded-[12px] overflow-x-auto max-h-[160px] overflow-y-auto">
                    <table className="w-full text-left border-collapse text-[12px] min-w-[420px]">
                      <thead className="bg-[#F8FAFC] border-b border-[#E7EEF2]">
                        <tr>
                          <th className="py-2 px-3 font-semibold text-[#5C6B73]">Timestamp</th>
                          <th className="py-2 px-3 font-semibold text-[#5C6B73]">Sandbox</th>
                          <th className="py-2 px-3 font-semibold text-[#5C6B73]">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recentLogins.slice(0, 8).map((log) => (
                          <tr key={log.id} className="border-b border-[#EEF3F6] last:border-b-0">
                            <td className="py-2 px-3 text-[#1B2124]">
                              {new Date(log.createdAt).toLocaleString()}
                            </td>
                            <td className="py-2 px-3 text-[#5C6B73]">
                              {log.salesforceOrg?.name || 'Assigned Sandbox'}
                            </td>
                            <td className="py-2 px-3">
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-[#E7F8F0] text-[#059669] font-semibold text-[11px]">
                                {log.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-4 border-t border-[#EEF3F6] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          {onDelete ? (
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteClick}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#FECACA] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-[#DC2626] text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={14} />
              <span>{deleting ? 'Removing…' : 'Remove student'}</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2.5">
            {onEdit ? (
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onEdit(summary);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1E88E5] hover:bg-[#1976D2] text-white text-[13px] font-semibold cursor-pointer"
              >
                <Pencil size={14} />
                <span>Edit student</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[13px] font-semibold text-[#4D595E] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
