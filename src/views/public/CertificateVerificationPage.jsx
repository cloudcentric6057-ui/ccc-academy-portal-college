import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { certificateVerificationService } from '../../services/certificate/certificateVerificationService.js';

export default function CertificateVerificationPage() {
  const { certificateId } = useParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    certificateVerificationService
      .verifyById(certificateId)
      .then((res) => {
        if (active) setResult(res);
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to verify certificate right now.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [certificateId]);

  const isValid = Boolean(result?.valid);
  const isRevoked = result?.status === 'REVOKED' || result?.status === 'EXPIRED';

  return (
    <div className="min-h-screen bg-[#F4F8FA] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-xl bg-white rounded-[18px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EDF2F5]">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/cloudcentric-academy-logo.png"
              alt="CloudCentric Academy"
              className="h-7 w-auto object-contain"
            />
            <span className="text-[12.5px] font-bold text-[#1A6FE0] border-l border-[#E2E8F0] pl-2.5">
              Verification
            </span>
          </div>
          <Link to="/login" className="text-[12.5px] font-semibold text-[#1A6FE0] hover:underline">
            Portal Sign In
          </Link>
        </div>

        {loading ? (
          <div className="py-10 text-center text-[13.5px] text-[#687780] animate-pulse">
            Verifying credential <span className="font-mono font-bold">{certificateId}</span>…
          </div>
        ) : error ? (
          <div className="mt-6 rounded-[12px] bg-[#FEE2E2] border border-[#FECACA] p-4 text-[13px] text-[#B91C1C]">
            {error}
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            <div
              className={`rounded-[12px] border p-4 flex items-start gap-3 ${
                isValid
                  ? 'bg-[#E7F8EE] border-[#BBF7D0] text-[#14532D]'
                  : isRevoked
                  ? 'bg-[#FEE2E2] border-[#FECACA] text-[#7F1D1D]'
                  : 'bg-[#FEF3C7] border-[#FDE68A] text-[#78350F]'
              }`}
            >
              {isValid ? (
                <CheckCircle2 size={20} className="text-[#16A34A] shrink-0 mt-0.5" />
              ) : isRevoked ? (
                <ShieldAlert size={20} className="text-[#DC2626] shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle size={20} className="text-[#D97706] shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-[15px] font-extrabold">
                  {isValid
                    ? 'Valid Certificate'
                    : result?.status === 'REVOKED'
                    ? 'Certificate Revoked'
                    : result?.status === 'EXPIRED'
                    ? 'Certificate Expired'
                    : 'Certificate Not Found or Pending'}
                </div>
                <p className="text-[13px] mt-0.5">{result?.message}</p>
              </div>
            </div>

            {result?.studentName ? (
              <dl className="divide-y divide-[#EDF2F5] text-[13.5px]">
                <div className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4">
                  <dt className="text-[#687780] font-medium">Certificate ID</dt>
                  <dd className="font-mono font-bold text-[#1B2124] m-0 break-all">{result.certificateId}</dd>
                </div>
                <div className="py-2.5 flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-4">
                  <dt className="text-[#687780] font-medium">Student Name</dt>
                  <dd className="font-bold text-[#1B2124] m-0">{result.studentName}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#687780] font-medium">Programme</dt>
                  <dd className="font-bold text-[#1B2124] text-right m-0">{result.programmeName}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#687780] font-medium">Institution</dt>
                  <dd className="font-bold text-[#1B2124] m-0">{result.institutionName}</dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#687780] font-medium">Issue Date</dt>
                  <dd className="font-bold text-[#1B2124] m-0">
                    {result.issueDate
                      ? new Intl.DateTimeFormat('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        }).format(new Date(result.issueDate))
                      : 'N/A'}
                  </dd>
                </div>
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-[#687780] font-medium">Status</dt>
                  <dd className="font-bold text-[#1B2124] m-0">{result.status}</dd>
                </div>
              </dl>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
