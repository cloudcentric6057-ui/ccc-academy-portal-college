export const UNVERIFIED_STUDENT_NOTICE =
  'Your Salesforce Sandbox account has not been verified yet. Please connect and verify your Salesforce account to access your Salesforce performance data.';

export const SF_VERIFICATION_STATUSES = {
  NOT_CONNECTED: {
    key: 'NOT_CONNECTED',
    label: 'Not Connected',
    tone: 'neutral',
    verified: false,
    title: 'Salesforce Sandbox Not Connected',
    bannerTone: 'amber',
  },
  PENDING_VERIFICATION: {
    key: 'PENDING_VERIFICATION',
    label: 'Pending Verification',
    tone: 'warn',
    verified: false,
    title: 'Salesforce Sandbox Pending Verification',
    bannerTone: 'amber',
  },
  VERIFIED: {
    key: 'VERIFIED',
    label: 'Verified',
    tone: 'success',
    verified: true,
    title: 'Salesforce Sandbox Connected & Verified',
    bannerTone: 'green',
  },
  CONNECTION_EXPIRED: {
    key: 'CONNECTION_EXPIRED',
    label: 'Connection Expired',
    tone: 'warn',
    verified: false,
    title: 'Salesforce Sandbox Connection Expired',
    bannerTone: 'amber',
  },
  REVOKED: {
    key: 'REVOKED',
    label: 'Revoked',
    tone: 'danger',
    verified: false,
    title: 'Salesforce Sandbox Connection Revoked',
    bannerTone: 'red',
  },
  VERIFICATION_FAILED: {
    key: 'VERIFICATION_FAILED',
    label: 'Verification Failed',
    tone: 'danger',
    verified: false,
    title: 'Salesforce Sandbox Verification Failed',
    bannerTone: 'red',
  },
  CONNECTION_ERROR: {
    key: 'CONNECTION_ERROR',
    label: 'Connection Error',
    tone: 'danger',
    verified: false,
    title: 'Salesforce Sandbox Connection Error',
    bannerTone: 'red',
  },
};

export function mapRawVerificationStatus(rawStatus, hasAssignedSandbox = true) {
  const s = String(rawStatus || '').toUpperCase().trim();
  if (SF_VERIFICATION_STATUSES[s]) return s;
  if (s === 'CONNECTED') return 'VERIFIED';
  if (s === 'REVOKED') return 'REVOKED';
  if (s === 'EXPIRED') return 'CONNECTION_EXPIRED';
  if (s === 'MISMATCH' || s === 'FAILED') return 'VERIFICATION_FAILED';
  if (s === 'ERROR') return 'CONNECTION_ERROR';
  if (s === 'PENDING' || s === 'INVITED') {
    return hasAssignedSandbox ? 'PENDING_VERIFICATION' : 'NOT_CONNECTED';
  }
  return hasAssignedSandbox ? 'PENDING_VERIFICATION' : 'NOT_CONNECTED';
}

export function getSfStatusMeta(status, hasAssignedSandbox = true) {
  const key = mapRawVerificationStatus(status, hasAssignedSandbox);
  return SF_VERIFICATION_STATUSES[key] || SF_VERIFICATION_STATUSES.NOT_CONNECTED;
}

export function normalizeSfConnection(payload) {
  const conn = payload?.salesforceConnection || payload?.connection || payload || null;
  if (!conn || typeof conn !== 'object') {
    return {
      verified: false,
      status: 'NOT_CONNECTED',
      statusLabel: 'Not Connected',
      message: UNVERIFIED_STUDENT_NOTICE,
      errorMessage: null,
      orgId: null,
      orgName: null,
      salesforceUsername: null,
      salesforceEmail: null,
      salesforceUserId: null,
      instanceUrl: null,
      environmentType: null,
      lastVerifiedAt: null,
      lastSyncedAt: null,
      tokenExpiresAt: null,
    };
  }

  const hasAssignedSandbox = Boolean(
    conn.assignedSandboxId || conn.orgId || conn.orgName || conn.salesforceOrganizationId || conn.instanceUrl,
  );
  const status = mapRawVerificationStatus(
    conn.salesforceVerificationStatus || conn.connectionStatus || conn.status || conn.verificationStatus,
    hasAssignedSandbox,
  );
  const meta = getSfStatusMeta(status, hasAssignedSandbox);
  const verified = Boolean(conn.verified ?? conn.salesforceVerified ?? status === 'VERIFIED');

  return {
    ...conn,
    verified,
    status: verified ? 'VERIFIED' : status,
    statusLabel: conn.salesforceVerificationLabel || conn.statusLabel || meta.label,
    message: verified
      ? conn.message || 'Salesforce Sandbox connected and verified.'
      : conn.message || UNVERIFIED_STUDENT_NOTICE,
    errorMessage: conn.verificationError || conn.errorMessage || null,
  };
}

export function isSfVerified(payload) {
  return normalizeSfConnection(payload).verified;
}

export function formatVerificationTimestamp(value) {
  if (!value) return '--';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
