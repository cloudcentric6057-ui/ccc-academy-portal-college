import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { certificateService } from '../../services/certificate/certificateService.js';
import { certificateDownloadService } from '../../services/certificate/certificateDownloadService.js';
import CertificateHeader from '../../components/student-certificate/CertificateHeader.jsx';
import CertificateStatsCards from '../../components/student-certificate/CertificateStatsCards.jsx';
import CertificateEligibility from '../../components/student-certificate/CertificateEligibility.jsx';
import CertificatePreview from '../../components/student-certificate/CertificatePreview.jsx';
import CertificateActions from '../../components/student-certificate/CertificateActions.jsx';
import CertificateDetails from '../../components/student-certificate/CertificateDetails.jsx';
import CertificateRequestModal from '../../components/student-certificate/CertificateRequestModal.jsx';
import SalesforceVerificationBanner from '../../components/common/SalesforceVerificationBanner.jsx';
import { isSfVerified } from '../../utils/salesforceVerification.js';

function CertificateSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-label="Loading certificate">
      <div className="h-12 rounded-[12px] bg-[#EAF2FF]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-24 rounded-[14px] bg-white border border-[#E8EEF1]" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] gap-5">
        <div className="h-[460px] rounded-[16px] bg-white border border-[#E8EEF1]" />
        <div className="h-[460px] rounded-[16px] bg-white border border-[#E8EEF1]" />
      </div>
    </div>
  );
}

export default function StudentCertificate() {
  const showToast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [requestModalOpen, setRequestModalOpen] = useState(false);

  const loadCertificate = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await certificateService.getOverview();
      setData(res);
    } catch (err) {
      setError(
        err?.response?.data?.message || err?.message || 'Unable to load certificate progress right now.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCertificate();
  }, [loadCertificate]);

  const handleRequestSubmit = async () => {
    setRequesting(true);
    try {
      const updated = await certificateService.requestCertificate();
      setData(updated);
      setRequestModalOpen(false);
      showToast('Certificate issuance request submitted for review.');
    } catch (err) {
      showToast(err?.response?.data?.message || err?.message || 'Unable to submit certificate request.', 'error');
    } finally {
      setRequesting(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      await certificateDownloadService.downloadPdf(data?.certificate?.certificateId);
      showToast('Certificate PDF downloaded.');
    } catch (err) {
      showToast(err?.response?.data?.message || err?.message || 'Unable to download certificate PDF.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyLink = async () => {
    const link = data?.certificate?.verificationUrl;
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      showToast('Verification link copied to clipboard.');
    } catch {
      showToast('Could not copy link automatically.', 'error');
    }
  };

  const handleJumpToEligibility = () => {
    const el = document.getElementById('eligibility-criteria');
    if (el?.scrollIntoView) el.scrollIntoView({ behavior: 'smooth' });
  };

  if (loading && !data) {
    return (
      <div className="w-full space-y-5">
        <CertificateSkeleton />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="bg-white rounded-[16px] border border-[#FECACA] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
            <AlertCircle size={20} />
          </div>
          <div>
            <h2 className="text-[15px] font-bold text-[#1B2124]">Unable to load Certificate</h2>
            <p className="text-[13px] text-[#5C6B73] mt-0.5">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadCertificate}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1A6FE0] text-white text-[13px] font-semibold hover:bg-[#155BB8] cursor-pointer shrink-0"
        >
          <RefreshCw size={14} />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      <CertificateHeader
        student={data?.student}
        certificate={data?.certificate}
        requiredAttendancePct={data?.attendance?.requiredPct ?? 80}
      />

      {data?.salesforceConnection && !isSfVerified(data.salesforceConnection) ? (
        <SalesforceVerificationBanner
          connection={data.salesforceConnection}
          onVerified={loadCertificate}
        />
      ) : null}

      <CertificateStatsCards
        certificate={data?.certificate}
        attendance={data?.attendance}
        training={data?.training}
        trailhead={data?.trailhead}
        eligibility={data?.eligibility}
      />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] gap-5 items-start">
        <CertificateEligibility
          eligibility={data?.eligibility}
          certificateStatus={data?.certificate?.certificateStatus}
        />

        <div className="space-y-4 min-w-0">
          <CertificatePreview
            student={data?.student}
            certificate={data?.certificate}
            attendance={data?.attendance}
            template={data?.template}
            downloading={downloading}
            onDownloadPdf={handleDownloadPdf}
          />

          <CertificateActions
            certificate={data?.certificate}
            requesting={requesting}
            downloading={downloading}
            onRequestCertificate={() => setRequestModalOpen(true)}
            onDownloadPdf={handleDownloadPdf}
            onPrint={() => window.print()}
            onOpenDetails={() => setDetailsOpen(true)}
            onCopyLink={handleCopyLink}
            onJumpToEligibility={handleJumpToEligibility}
          />
        </div>
      </div>

      <CertificateDetails
        open={detailsOpen}
        data={data}
        onClose={() => setDetailsOpen(false)}
      />

      <CertificateRequestModal
        open={requestModalOpen}
        student={data?.student}
        certificateId={data?.certificate?.certificateId}
        submitting={requesting}
        onConfirm={handleRequestSubmit}
        onClose={() => setRequestModalOpen(false)}
      />
    </div>
  );
}
