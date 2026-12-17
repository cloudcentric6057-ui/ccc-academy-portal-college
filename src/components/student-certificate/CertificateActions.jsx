import React from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Info,
  Printer,
  Send,
  Share2,
} from 'lucide-react';

export default function CertificateActions({
  certificate,
  requesting = false,
  downloading = false,
  onRequestCertificate,
  onDownloadPdf,
  onPrint,
  onOpenDetails,
  onCopyLink,
  onJumpToEligibility,
}) {
  const status = certificate?.certificateStatus || 'IN_PROGRESS';
  const isUnlocked = Boolean(certificate?.isUnlocked);
  const canRequest = Boolean(certificate?.canRequest);
  const verifyUrl = certificate?.verificationUrl || '';

  const linkedInCertUrl = isUnlocked
    ? `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(
        'CloudCentric Academy Salesforce Completion Certificate',
      )}&certUrl=${encodeURIComponent(verifyUrl)}&certId=${encodeURIComponent(
        certificate?.certificateId || '',
      )}`
    : null;

  return (
    <div className="space-y-3">
      {/* Primary Workflow Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          {status === 'IN_PROGRESS' ? (
            <button
              type="button"
              onClick={onJumpToEligibility}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F8FAFC] text-[#1B2124] text-[12.5px] font-semibold cursor-pointer"
            >
              <CheckCircle2 size={14} className="text-[#1A6FE0]" />
              <span>Check Pending Requirements</span>
            </button>
          ) : null}

          {canRequest ? (
            <button
              type="button"
              disabled={requesting}
              onClick={onRequestCertificate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1A6FE0] hover:bg-[#155BB8] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-60"
            >
              <Send size={14} />
              <span>{requesting ? 'Submitting Request…' : 'Request Certificate'}</span>
            </button>
          ) : null}

          {isUnlocked ? (
            <>
              <button
                type="button"
                disabled={downloading}
                onClick={onDownloadPdf}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1A6FE0] hover:bg-[#155BB8] text-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-60"
              >
                <Download size={14} />
                <span>{downloading ? 'Downloading…' : 'Download PDF'}</span>
              </button>
              <button
                type="button"
                onClick={onPrint}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F8FAFC] text-[#1B2124] text-[12.5px] font-semibold cursor-pointer"
              >
                <Printer size={14} />
                <span>Print Certificate</span>
              </button>
            </>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onOpenDetails}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F8FAFC] text-[#4D595E] text-[12.5px] font-semibold cursor-pointer"
        >
          <Info size={14} />
          <span>View Certificate Details</span>
        </button>
      </div>

      {/* Share This Certificate Card (matching uploaded screenshot) */}
      <div className="rounded-[14px] bg-[#F4F8FA] border border-[#E8EEF1] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <Share2 size={16} className="text-[#4D595E] mt-0.5 shrink-0" />
            <div>
              <div className="text-[13.5px] font-bold text-[#1B2124]">Share this certificate</div>
              <div className="text-[12px] text-[#687780]">
                {isUnlocked
                  ? 'Share your verified CloudCentric Academy credential across professional networks'
                  : 'Unlocks automatically once your certificate is issued'}
              </div>
            </div>
          </div>

          {!isUnlocked ? (
            <span className="text-[11.5px] font-semibold text-[#5C6B73]">Locked until issued</span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isUnlocked && linkedInCertUrl ? (
            <a
              href={linkedInCertUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] bg-[#0A66C2] hover:bg-[#08539E] text-white text-[12px] font-semibold no-underline"
            >
              <span>Add to LinkedIn Profile</span>
              <ExternalLink size={12} />
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[9px] bg-[#7AAAE8] text-white text-[12px] font-semibold cursor-not-allowed opacity-85"
            >
              <span>Add to LinkedIn Profile</span>
            </button>
          )}

          {['LinkedIn', 'WhatsApp', 'Facebook'].map((network) => (
            <button
              key={network}
              type="button"
              disabled={!isUnlocked}
              onClick={() => {
                if (!isUnlocked || !verifyUrl) return;
                const encoded = encodeURIComponent(verifyUrl);
                const shareHref =
                  network === 'LinkedIn'
                    ? `https://www.linkedin.com/sharing/share-offsite/?url=${encoded}`
                    : network === 'WhatsApp'
                    ? `https://wa.me/?text=${encoded}`
                    : `https://www.facebook.com/sharer/sharer.php?u=${encoded}`;
                window.open(shareHref, '_blank', 'noopener,noreferrer');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] text-[12px] font-semibold border transition-colors ${
                isUnlocked
                  ? 'bg-white border-[#DCE5EB] text-[#1B2124] hover:bg-[#F8FAFC] cursor-pointer'
                  : 'bg-[#F1F5F9] border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
              }`}
            >
              <span>{network}</span>
            </button>
          ))}

          <button
            type="button"
            disabled={!isUnlocked}
            onClick={onCopyLink}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-[9px] text-[12px] font-semibold border transition-colors ${
              isUnlocked
                ? 'bg-white border-[#DCE5EB] text-[#1B2124] hover:bg-[#F8FAFC] cursor-pointer'
                : 'bg-[#F1F5F9] border-[#E2E8F0] text-[#94A3B8] cursor-not-allowed'
            }`}
          >
            <Copy size={12.5} />
            <span>{isUnlocked ? 'Copy Verification Link' : 'Copy link'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
