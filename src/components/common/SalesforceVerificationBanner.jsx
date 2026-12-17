import React, { useState } from 'react';
import { AlertTriangle, Check, KeyRound, RefreshCw, ShieldAlert } from 'lucide-react';
import { authService } from '../../services/portal.service.js';
import { VerificationBadge } from './Badge.jsx';
import { btnClass } from '../../utils/uiClasses.js';
import { useToast } from '../../context/ToastContext.jsx';
import {
  UNVERIFIED_STUDENT_NOTICE,
  getSfStatusMeta,
  normalizeSfConnection,
} from '../../utils/salesforceVerification.js';

export default function SalesforceVerificationBanner({
  connection,
  onVerified,
  onVerifyIdentity,
  onConnectPkce,
  connectingApp: externalConnectingApp,
  connectingPkce: externalConnectingPkce,
  showActions = true,
  className = '',
}) {
  const showToast = useToast();
  const [internalApp, setInternalApp] = useState(false);
  const [internalPkce, setInternalPkce] = useState(false);

  const normalized = normalizeSfConnection(connection);
  if (normalized.verified) return null;

  const meta = getSfStatusMeta(normalized.status);
  const isDanger = meta.bannerTone === 'red';
  const connectingApp = externalConnectingApp ?? internalApp;
  const connectingPkce = externalConnectingPkce ?? internalPkce;

  const handleVerifyIdentity = async () => {
    if (typeof onVerifyIdentity === 'function') {
      return onVerifyIdentity();
    }
    setInternalApp(true);
    try {
      const res = await authService.connectStudentSandboxApp();
      showToast(
        `Connected & verified ${res.sandbox?.name || 'Sandbox'} as ${res.verifiedIdentity?.username || 'Student'}.`,
      );
      if (typeof onVerified === 'function') {
        await onVerified();
      }
    } catch (e) {
      showToast(e?.message || 'Connected App verification failed.', 'error');
    } finally {
      setInternalApp(false);
    }
  };

  const handleConnectPkce = async () => {
    if (typeof onConnectPkce === 'function') {
      return onConnectPkce();
    }
    setInternalPkce(true);
    try {
      const res = await authService.connectStudentSandbox();
      window.location.href = res.authorizationUrl;
    } catch (e) {
      showToast(e?.message || 'Unable to start Salesforce Sandbox OAuth.', 'error');
      setInternalPkce(false);
    }
  };

  const wrapperClass = isDanger
    ? 'bg-[#fef2f2] border-[#fecaca] text-[#7f1d1d]'
    : 'bg-[#fffbeb] border-[#fde68a] text-[#713f12]';

  const iconClass = isDanger ? 'text-[#dc2626]' : 'text-[#b45309]';
  const IconComp = isDanger ? ShieldAlert : AlertTriangle;

  return (
    <div
      data-testid="sf-verification-banner"
      className={`flex flex-wrap items-center justify-between gap-4 border rounded-[14px] px-5 py-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)] ${wrapperClass} ${className}`}
    >
      <div className="flex items-start gap-3 flex-1 min-w-[260px]">
        <IconComp size={18} className={`${iconClass} mt-0.5 shrink-0`} />
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <strong className="text-[14px] font-bold">
              {meta.title}
            </strong>
            <VerificationBadge status={normalized.status} label={normalized.statusLabel} />
          </div>
          <p className={`text-[13px] m-0 leading-relaxed ${isDanger ? 'text-[#991b1b]' : 'text-[#78350f]'}`}>
            {UNVERIFIED_STUDENT_NOTICE}
          </p>
          {normalized.message && normalized.message !== UNVERIFIED_STUDENT_NOTICE ? (
            <p className={`text-[12px] m-0 ${isDanger ? 'text-[#b91c1c]' : 'text-[#92400e]'}`}>
              {normalized.message}
            </p>
          ) : null}
          {normalized.errorMessage ? (
            <p className="text-[12px] m-0 text-[#b91c1c] font-medium">
              Detail: {normalized.errorMessage}
            </p>
          ) : null}
        </div>
      </div>

      {showActions ? (
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            className={btnClass('outline', { sm: true, loading: connectingApp })}
            disabled={connectingApp || connectingPkce}
            onClick={handleVerifyIdentity}
          >
            <Check size={14} /> Verify Sandbox Identity
          </button>
          <button
            type="button"
            className={btnClass('primary', { sm: true, loading: connectingPkce })}
            disabled={connectingPkce || connectingApp}
            onClick={handleConnectPkce}
          >
            <KeyRound size={14} /> Connect via Salesforce PKCE
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function SalesforceLockedCard({
  title = 'Salesforce Data Unavailable',
  description = UNVERIFIED_STUDENT_NOTICE,
  connection,
  compact = false,
}) {
  const normalized = normalizeSfConnection(connection);
  return (
    <div
      data-testid="sf-locked-card"
      className={`bg-white border border-dashed border-[#cbd5e1] rounded-[16px] text-center ${compact ? 'px-4 py-6' : 'px-6 py-10'}`}
    >
      <div className="w-10 h-10 rounded-xl bg-[#f1f5f9] text-[#64748b] flex items-center justify-center mx-auto mb-3">
        <ShieldAlert size={18} />
      </div>
      <div className="flex items-center justify-center gap-2 mb-1.5">
        <h3 className="text-[15px] font-bold text-[#0f172a] m-0">{title}</h3>
        <VerificationBadge status={normalized.status} label={normalized.statusLabel} />
      </div>
      <p className="text-[13px] text-[#64748b] max-w-[520px] mx-auto m-0 leading-relaxed">
        {description}
      </p>
    </div>
  );
}

export function SalesforceApiErrorCard({
  title = 'Unable to load Salesforce data',
  error,
  onRetry,
  retrying = false,
}) {
  return (
    <div className="bg-white border border-[#fecaca] rounded-[16px] px-6 py-8 text-center">
      <div className="w-10 h-10 rounded-xl bg-[#fef2f2] text-[#dc2626] flex items-center justify-center mx-auto mb-3">
        <AlertTriangle size={18} />
      </div>
      <h3 className="text-[15px] font-bold text-[#0f172a] m-0 mb-1">{title}</h3>
      <p className="text-[13px] text-[#64748b] max-w-[480px] mx-auto m-0 mb-4">
        {error || 'An error occurred while communicating with the Salesforce service. No sample data is shown.'}
      </p>
      {typeof onRetry === 'function' ? (
        <button
          type="button"
          className={btnClass('outline', { sm: true, loading: retrying })}
          disabled={retrying}
          onClick={onRetry}
        >
          <RefreshCw size={14} /> Retry
        </button>
      ) : null}
    </div>
  );
}
