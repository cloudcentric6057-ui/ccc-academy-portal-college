import React from 'react';
import { Award, Send, X } from 'lucide-react';
import Modal from '../common/Modal.jsx';

export default function CertificateRequestModal({
  open,
  student,
  certificateId,
  submitting = false,
  onConfirm,
  onClose,
}) {
  if (!open) return null;

  return (
    <Modal title="Request Official Certificate" closeLabel="Close" onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-[12px] bg-[#EAF2FF] border border-[#CFE2FF] p-4 flex items-start gap-3 text-[13px] text-[#1E3A5F]">
          <Award size={18} className="text-[#1A6FE0] mt-0.5 shrink-0" />
          <div>
            All mandatory eligibility rules are complete for{' '}
            <strong className="text-[#1B2124]">{student?.fullName}</strong> (
            <span className="font-mono">{certificateId}</span>). Submitting this request routes your
            completion record for administrator verification and PDF issuance.
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F8FAFC] text-[13px] font-semibold text-[#4D595E] cursor-pointer"
          >
            <X size={14} /> Cancel
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1A6FE0] hover:bg-[#155BB8] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-60"
          >
            <Send size={14} />
            <span>{submitting ? 'Submitting…' : 'Submit Request'}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
}
