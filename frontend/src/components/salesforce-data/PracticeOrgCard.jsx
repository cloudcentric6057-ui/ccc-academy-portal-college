import React from 'react';
import Badge, { VerificationBadge } from '../common/Badge.jsx';

export default function PracticeOrgCard({
  status = 'NOT_CONNECTED',
  statusLabel = 'Not Connected',
  verified = false,
  username = '--',
  orgId = '--',
  userId = '--',
  lastSync = '--',
}) {
  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 min-w-0">
      <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124] mb-4">
        Practice org
      </h2>

      <dl className="space-y-3.5 text-[13px] m-0">
        <div className="flex items-start gap-3">
          <dt className="w-[76px] shrink-0 text-[#5C6B73] font-medium">Status</dt>
          <dd className="m-0 min-w-0 flex-1">
            {verified ? (
              <Badge tone="green">{statusLabel || 'Verified'}</Badge>
            ) : (
              <VerificationBadge status={status} label={statusLabel} />
            )}
          </dd>
        </div>

        <div className="flex items-start gap-3">
          <dt className="w-[76px] shrink-0 text-[#5C6B73] font-medium">Username</dt>
          <dd className="m-0 min-w-0 flex-1 font-semibold text-[#1B2124] [overflow-wrap:anywhere] leading-[1.4]">
            {username || '--'}
          </dd>
        </div>

        <div className="flex items-start gap-3">
          <dt className="w-[76px] shrink-0 text-[#5C6B73] font-medium">Org ID</dt>
          <dd className="m-0 min-w-0 flex-1 font-mono font-bold text-[12px] xl:text-[12.5px] text-[#1B2124] [overflow-wrap:anywhere]">
            {orgId || '--'}
          </dd>
        </div>

        <div className="flex items-start gap-3">
          <dt className="w-[76px] shrink-0 text-[#5C6B73] font-medium">User ID</dt>
          <dd className="m-0 min-w-0 flex-1 font-mono font-bold text-[12px] xl:text-[12.5px] text-[#1B2124] [overflow-wrap:anywhere]">
            {userId || '--'}
          </dd>
        </div>

        <div className="flex items-start gap-3">
          <dt className="w-[76px] shrink-0 text-[#5C6B73] font-medium">Last sync</dt>
          <dd className="m-0 min-w-0 flex-1 font-semibold text-[#1B2124]">{lastSync || '--'}</dd>
        </div>
      </dl>
    </section>
  );
}
