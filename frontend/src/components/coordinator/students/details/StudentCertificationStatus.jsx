import React from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';

function ToggleSwitch({ checked, disabled, loading, label, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(checked)}
      aria-label={label}
      disabled={disabled || loading}
      onClick={() => onChange?.(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#1E88E5]/30 ${
        checked ? 'bg-[#10B981]' : 'bg-[#CBD5E1]'
      } ${disabled || loading ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
    >
      <span
        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export default function StudentCertificationStatus({
  certificationStatus,
  certificateDownloadStatus,
  updatingCert = false,
  updatingCertDownload = false,
  onToggleCertification,
  onToggleCertificateDownload,
}) {
  const sfCertified = Boolean(certificationStatus?.salesforceCertified);
  const verifiedViaSf = Boolean(certificationStatus?.verifiedViaSalesforce);
  const certOverride = certificationStatus?.manualOverride;

  const certDownloaded = Boolean(certificateDownloadStatus?.certificateDownloaded);
  const dlOverride = certificateDownloadStatus?.manualOverride;

  return (
    <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Salesforce Certified Card */}
      <div className="rounded-[12px] bg-[#F4F7FA] border border-[#E7EEF2] px-4 py-3.5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-[13.5px] font-bold text-[#1B2124]">
              Salesforce Certified
            </h2>
            {verifiedViaSf ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E7F8F0] text-[#059669] text-[10.5px] font-semibold">
                <ShieldCheck size={11} />
                Verified via Salesforce
              </span>
            ) : null}
          </div>
          <p className="text-[12px] text-[#5C6B73] mt-0.5">
            Mark whether the student holds a Salesforce certification
          </p>
          {certOverride?.updatedByName ? (
            <p className="text-[11px] text-[#6B7A86] mt-1">
              Updated by {certOverride.updatedByName} ·{' '}
              {new Date(certOverride.updatedAt).toLocaleDateString()}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {updatingCert ? <Loader2 size={14} className="animate-spin text-[#1E88E5]" /> : null}
          <ToggleSwitch
            checked={sfCertified}
            disabled={verifiedViaSf}
            loading={updatingCert}
            label="Toggle Salesforce Certified status"
            onChange={onToggleCertification}
          />
          <span
            className={`text-[12.5px] font-bold w-7 ${
              sfCertified ? 'text-[#059669]' : 'text-[#5C6B73]'
            }`}
          >
            {sfCertified ? 'Yes' : 'No'}
          </span>
        </div>
      </div>

      {/* Certificate Downloaded Card */}
      <div className="rounded-[12px] bg-[#F4F7FA] border border-[#E7EEF2] px-4 py-3.5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-[13.5px] font-bold text-[#1B2124]">
            Certificate Downloaded
          </h2>
          <p className="text-[12px] text-[#5C6B73] mt-0.5">
            Mark whether the student has downloaded their completion certificate
          </p>
          {dlOverride?.updatedByName ? (
            <p className="text-[11px] text-[#6B7A86] mt-1">
              Updated by {dlOverride.updatedByName} ·{' '}
              {new Date(dlOverride.updatedAt).toLocaleDateString()}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {updatingCertDownload ? (
            <Loader2 size={14} className="animate-spin text-[#1E88E5]" />
          ) : null}
          <button
            type="button"
            disabled={updatingCertDownload}
            onClick={() => onToggleCertificateDownload?.(!certDownloaded)}
            title="Click to toggle manual certificate download status"
            aria-label="Toggle Certificate Downloaded status"
            className={`px-2.5 py-1 rounded-[8px] text-[12.5px] font-bold transition-colors cursor-pointer disabled:opacity-60 ${
              certDownloaded
                ? 'bg-[#E7F8F0] text-[#059669] hover:bg-[#D1FAE5]'
                : 'text-[#1E88E5] hover:bg-[#E6F2FF]'
            }`}
          >
            {certDownloaded ? 'Yes' : 'No'}
          </button>
        </div>
      </div>
    </div>
  );
}
