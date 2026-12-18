import React from 'react';
import { Award, Download, Lock } from 'lucide-react';
import { resolveTemplateDisplay } from '../../services/certificate/certificateTemplateService.js';
import CertificateQrCode from './CertificateQrCode.jsx';

export default function CertificatePreview({
  student,
  certificate,
  attendance,
  template,
  downloading = false,
  onDownloadPdf,
}) {
  const tpl = resolveTemplateDisplay(template, student, certificate);
  const status = certificate?.certificateStatus || 'IN_PROGRESS';
  const isUnlocked = Boolean(certificate?.isUnlocked);
  const reqAtt = attendance?.requiredPct ?? 80;
  const currentAtt = attendance?.attendancePct;

  return (
    <section className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-5 sm:p-6 min-w-0 flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="min-w-0">
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
            Certificate preview
          </h2>
          <p className="text-[12.5px] text-[#687780] mt-0.5">
            {isUnlocked
              ? 'Official issued credential — ready to download, print, or share'
              : 'Preview — unlocks automatically once you complete the programme and meet all criteria'}
          </p>
        </div>

        {isUnlocked ? (
          <button
            type="button"
            disabled={downloading}
            onClick={onDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[9px] bg-[#1A6FE0] hover:bg-[#155BB8] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-60 shrink-0"
          >
            <Download size={13.5} />
            <span>{downloading ? 'Preparing PDF…' : 'Download PDF'}</span>
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] border border-[#DCE5EB] bg-[#F8FAFC] text-[#5C6B73] text-[12px] font-semibold cursor-not-allowed shrink-0"
          >
            <Lock size={13} />
            <span>Download locked</span>
          </button>
        )}
      </div>

      {/* Blue-bordered Formal Certificate Frame */}
      <div className="rounded-[14px] border-2 border-[#CFE2FF] bg-[#F7FAFF] p-4 sm:p-5">
        {!isUnlocked ? (
          <div className="mb-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1B2124] text-white text-[11px] font-semibold px-3 py-1">
              <Lock size={11.5} />
              <span>
                {status === 'PENDING_VERIFICATION'
                  ? 'Pending Verification · Awaiting official approval'
                  : `Locked · Issued after completion (${reqAtt}%+ attendance required)`}
              </span>
            </span>
          </div>
        ) : null}

        <div className="bg-white rounded-[10px] border border-[#E2E8F0] p-4 sm:p-8 shadow-xs print:shadow-none">
          {/* Certificate Top Logos Row */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-[#EDF2F5]">
            <div className="flex items-center gap-2.5">
              <img
                src={tpl.logoPath}
                alt={tpl.academyName}
                className="h-7 w-auto object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <span className="text-[14px] font-extrabold tracking-tight text-[#1A6FE0]">
                {tpl.academyName}
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#1E3A5F] bg-[#F4F8FA] border border-[#E8EEF1] px-3 py-1 rounded-full max-w-full">
              <Award size={14} className="text-[#D97706] shrink-0" />
              <span className="truncate max-w-full sm:max-w-[240px]">{student?.collegeName || 'Partner University'}</span>
            </div>
          </div>

          {/* Center Recipient & Programme Content */}
          <div className="py-8 text-center max-w-xl mx-auto">
            <div className="text-[11px] font-bold tracking-[0.14em] text-[#1A6FE0] uppercase">
              {tpl.subtitle}
            </div>

            <div className="text-[26px] sm:text-[30px] font-extrabold text-[#1B2124] tracking-[-0.02em] mt-2 break-words">
              {student?.fullName || 'Student Name'}
            </div>

            <div className="text-[12px] text-[#687780] mt-1.5">
              {[
                student?.programmeName,
                student?.studentCode ? `Reg. No. ${student.studentCode}` : null,
                student?.collegeName,
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>

            <p className="text-[13px] sm:text-[13.5px] text-[#4D595E] leading-relaxed mt-5">
              has successfully completed the{' '}
              <strong className="text-[#1B2124]">{tpl.courseTitle}</strong> conducted by{' '}
              <strong className="text-[#1B2124]">{tpl.institutionName}</strong> in batch{' '}
              <strong className="text-[#1B2124]">{student?.batchCode || 'N/A'}</strong>.
            </p>
          </div>

          {/* Footer Signatory, ID, Date & QR Code */}
          <div className="pt-5 border-t border-[#EDF2F5] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              {tpl.signaturePath ? (
                <img
                  src={tpl.signaturePath}
                  alt="Authorized Signature"
                  className="h-8 mb-1 object-contain"
                />
              ) : null}
              <div className="text-[13.5px] font-extrabold text-[#1B2124]">{tpl.signatoryName}</div>
              <div className="text-[11.5px] text-[#687780]">{tpl.signatoryTitle}</div>
            </div>

            <div className="flex flex-wrap items-center gap-3 sm:text-right">
              <div className="text-[11.5px] text-[#687780] space-y-0.5">
                <div className="font-semibold text-[#4D595E] font-mono">
                  Certificate ID: {certificate?.certificateId || 'Pending'}
                </div>
                <div>
                  {currentAtt !== null && currentAtt !== undefined ? `Attendance: ${currentAtt}% · ` : ''}
                  {tpl.issueDateFormatted
                    ? `Awarded on: ${tpl.issueDateFormatted}`
                    : status === 'PENDING_VERIFICATION'
                    ? 'Pending verification'
                    : 'Pending completion'}
                </div>
              </div>

              {isUnlocked && certificate?.verificationUrl ? (
                <CertificateQrCode value={certificate.verificationUrl} size={56} />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
