import React from 'react';
import Badge from '../common/Badge.jsx';
import { DEFAULT_PRACTICE_ORG } from './salesforceDataConfig.js';

export default function PracticeOrgCard({
  status = DEFAULT_PRACTICE_ORG.status,
  username = DEFAULT_PRACTICE_ORG.username,
  orgId = DEFAULT_PRACTICE_ORG.orgId,
  userId = DEFAULT_PRACTICE_ORG.userId,
  lastSync = DEFAULT_PRACTICE_ORG.lastSync,
}) {
  const isSynced = String(status).toLowerCase() === 'synced' || String(status).toLowerCase() === 'connected';

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 min-w-0">
      <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124] mb-4">
        Practice org
      </h2>

      <dl className="space-y-3.5 text-[13px] m-0">
        <div className="flex items-start gap-4">
          <dt className="w-[88px] shrink-0 text-[#5C6B73] font-medium">Status</dt>
          <dd className="m-0 min-w-0 flex-1">
            <Badge tone={isSynced ? 'green' : 'warn'}>{status}</Badge>
          </dd>
        </div>

        <div className="flex items-start gap-4">
          <dt className="w-[88px] shrink-0 text-[#5C6B73] font-medium">Username</dt>
          <dd className="m-0 min-w-0 flex-1 font-semibold text-[#1B2124] break-all leading-[1.4]">
            {username}
          </dd>
        </div>

        <div className="flex items-start gap-4">
          <dt className="w-[88px] shrink-0 text-[#5C6B73] font-medium">Org ID</dt>
          <dd className="m-0 min-w-0 flex-1 font-mono font-bold text-[12.5px] text-[#1B2124] break-all">
            {orgId}
          </dd>
        </div>

        <div className="flex items-start gap-4">
          <dt className="w-[88px] shrink-0 text-[#5C6B73] font-medium">User ID</dt>
          <dd className="m-0 min-w-0 flex-1 font-mono font-bold text-[12.5px] text-[#1B2124] break-all">
            {userId}
          </dd>
        </div>

        <div className="flex items-start gap-4">
          <dt className="w-[88px] shrink-0 text-[#5C6B73] font-medium">Last sync</dt>
          <dd className="m-0 min-w-0 flex-1 font-semibold text-[#1B2124]">{lastSync}</dd>
        </div>
      </dl>
    </section>
  );
}
