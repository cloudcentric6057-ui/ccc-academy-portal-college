import React from 'react';

const BADGE_TONES = {
  success: 'bg-[#e1f5ec] text-[#0b7a50]',
  green: 'bg-[#e1f5ec] text-[#0b7a50]',
  warn: 'bg-[#fff3d6] text-[#7d5200]',
  orange: 'bg-[#fff3d6] text-[#7d5200]',
  danger: 'bg-[#fdeaea] text-[#b4232a]',
  red: 'bg-[#fdeaea] text-[#b4232a]',
  info: 'bg-[#e6f0fe] text-[#134fa3]',
  blue: 'bg-[#e6f0fe] text-[#134fa3]',
  teal: 'bg-[#dff5f7] text-[#0c6f7b]',
  purple: 'bg-[#efeaff] text-[#5a3fd6]',
  neutral: 'bg-[#ebf2f5] text-[#4d595e]',
};

export function Badge({ children, tone = 'neutral', plain = false }) {
  return (
    <span
      className={`inline-flex items-center gap-[5px] px-2.5 py-0.5 rounded-[50px] text-[12px] font-bold whitespace-nowrap ${BADGE_TONES[tone] || BADGE_TONES.neutral}${plain ? '' : ' badge-dot'}`}
    >
      {children}
    </span>
  );
}

export default Badge;

export function StatusBadge({ status }) {
  const active = status === 'ACTIVE' || status === true || status === 'active';
  return <Badge tone={active ? 'success' : 'neutral'}>{active ? 'Active' : 'Inactive'}</Badge>;
}

export function VerificationBadge({ status, label }) {
  const normalized = String(status || 'PENDING').toUpperCase();
  const map = {
    VERIFIED: ['Verified', 'success'],
    NOT_CONNECTED: ['Not Connected', 'neutral'],
    PENDING_VERIFICATION: ['Pending Verification', 'warn'],
    CONNECTION_EXPIRED: ['Connection Expired', 'warn'],
    EXPIRED: ['Connection Expired', 'warn'],
    REVOKED: ['Revoked', 'danger'],
    VERIFICATION_FAILED: ['Verification Failed', 'danger'],
    FAILED: ['Verification Failed', 'danger'],
    MISMATCH: ['Verification Failed', 'danger'],
    CONNECTION_ERROR: ['Connection Error', 'danger'],
    ERROR: ['Connection Error', 'danger'],
    INVITED: ['Pending Verification', 'warn'],
    PENDING: ['Pending Verification', 'warn'],
    CONNECTED: ['Verified', 'success'],
  };
  const [mappedLabel, tone] = map[normalized] || [label || status || 'Not Connected', 'neutral'];
  return <Badge tone={tone}>{label || mappedLabel}</Badge>;
}

export function LoginStatusBadge({ status }) {
  return <Badge tone={status === 'SUCCESS' ? 'success' : 'danger'}>{status}</Badge>;
}
