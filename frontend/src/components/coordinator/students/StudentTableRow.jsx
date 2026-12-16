import React from 'react';
import { Eye, Lock, RefreshCw, SquarePen, Unlock } from 'lucide-react';
import { VerificationBadge } from '../../common/Badge.jsx';

const AVATAR_COLORS = [
  'bg-[#0D9488]',
  'bg-[#D97706]',
  'bg-[#4F46E5]',
  'bg-[#0891B2]',
  'bg-[#059669]',
  'bg-[#B45309]',
  'bg-[#CA8A04]',
  'bg-[#16A34A]',
  'bg-[#6366F1]',
  'bg-[#0284C7]',
  'bg-[#2563EB]',
  'bg-[#7C3AED]',
];

function getAvatarBg(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function StatusPill({ active }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold leading-5 ${
        active
          ? 'bg-[#E7F8F0] text-[#059669]'
          : 'bg-[#EEF2F5] text-[#5C6B73]'
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          active ? 'bg-[#10B981]' : 'bg-[#8C9BA5]'
        }`}
        aria-hidden="true"
      />
      {active ? 'Yes' : 'No'}
    </span>
  );
}

export default function StudentTableRow({
  student,
  syncing = false,
  togglingStatus = false,
  onSelect,
  onSyncStudent,
  onEditStudent,
  onToggleLock,
}) {
  const avatarBg = getAvatarBg(student.fullName || student.id || '');
  const isLocked = student.status === 'INACTIVE';

  const stopAndRun = (e, fn) => {
    e.stopPropagation();
    fn?.(student);
  };

  return (
    <tr
      onClick={() => onSelect?.(student)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.(student);
        }
      }}
      className="border-b border-[#EEF3F6] last:border-b-0 hover:bg-[#F8FBFE] transition-colors cursor-pointer focus:outline-none focus:bg-[#F0F7FF]"
    >
      {/* Student */}
      <td className="py-3.5 px-4">
        <div className="flex items-center gap-3 min-w-[185px]">
          <div
            className={`w-8 h-8 rounded-full ${avatarBg} text-white text-[11.5px] font-bold flex items-center justify-center shrink-0`}
            aria-hidden="true"
          >
            {student.initials || 'ST'}
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[#1B2124] leading-tight truncate">
              {student.fullName}
            </div>
            <div className="text-[11.5px] text-[#6B7A86] leading-tight mt-0.5 truncate">
              {student.email}
            </div>
          </div>
        </div>
      </td>

      {/* Batch & Programme */}
      <td className="py-3.5 px-3">
        <div className="text-[12.5px] font-medium text-[#1B2124] leading-tight max-w-[92px] break-words">
          {student.batchCode || 'N/A'}
        </div>
        <div className="text-[11.5px] text-[#6B7A86] leading-tight mt-0.5">
          {student.programmeName || 'B.Tech'}
        </div>
      </td>

      {/* SF Verification Status */}
      <td className="py-3.5 px-3 whitespace-nowrap">
        <VerificationBadge
          status={
            student.salesforceVerificationStatus ||
            (student.salesforceVerified ? 'VERIFIED' : student.verificationStatus || 'PENDING_VERIFICATION')
          }
          label={student.salesforceVerificationLabel}
        />
      </td>

      {/* Salesforce Certified */}
      <td className="py-3.5 px-3 whitespace-nowrap">
        {student.salesforceVerified === false || student.salesforceCertified === null ? (
          <span className="text-[12px] font-medium text-[#8C9BA5]">--</span>
        ) : (
          <StatusPill active={Boolean(student.salesforceCertified)} />
        )}
      </td>

      {/* Trailhead pts (independent of Salesforce Sandbox verification) */}
      <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
        {student.trailheadPoints !== null && student.trailheadPoints !== undefined
          ? Number(student.trailheadPoints).toLocaleString()
          : '--'}
      </td>

      {/* Sandbox logins (30d) */}
      <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
        {student.salesforceVerified === false || student.sandboxLogins30d === null || student.sandboxLogins30d === undefined
          ? '--'
          : Number(student.sandboxLogins30d)}
      </td>

      {/* Attendance */}
      <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
        {Number(student.attendancePct || 0)}%
      </td>

      {/* Last Sandbox login */}
      <td className="py-3.5 px-3 whitespace-nowrap text-[12.5px] text-[#4D595E]">
        {student.salesforceVerified === false
          ? student.lastSandboxLoginRelative || 'Not Available'
          : student.lastSandboxLoginRelative || 'Never'}
      </td>

      {/* Certificate Downloaded */}
      <td className="py-3.5 px-3 whitespace-nowrap">
        <StatusPill active={Boolean(student.certificateDownloaded)} />
      </td>

      {/* Actions */}
      <td
        className="py-3.5 px-4 whitespace-nowrap"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="inline-flex items-center justify-end gap-1.5">
          <button
            type="button"
            title="View student details"
            aria-label={`View ${student.fullName}`}
            onClick={(e) => stopAndRun(e, onSelect)}
            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#5C6B73] hover:bg-[#EEF3F6] hover:text-[#1B2124] transition-colors cursor-pointer"
          >
            <Eye size={15} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            disabled={syncing}
            title="Sync student with Salesforce"
            aria-label={`Sync ${student.fullName} with Salesforce`}
            onClick={(e) => stopAndRun(e, onSyncStudent)}
            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#5C6B73] hover:bg-[#EEF3F6] hover:text-[#1E88E5] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw size={14} strokeWidth={1.8} className={syncing ? 'animate-spin text-[#1E88E5]' : ''} />
          </button>

          <button
            type="button"
            title="Edit student"
            aria-label={`Edit ${student.fullName}`}
            onClick={(e) => stopAndRun(e, onEditStudent)}
            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#5C6B73] hover:bg-[#EEF3F6] hover:text-[#1B2124] transition-colors cursor-pointer"
          >
            <SquarePen size={14} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            disabled={togglingStatus}
            title={isLocked ? 'Unlock student portal access' : 'Lock student portal access'}
            aria-label={isLocked ? `Unlock ${student.fullName}` : `Lock ${student.fullName}`}
            onClick={(e) => stopAndRun(e, onToggleLock)}
            className={`w-7 h-7 rounded-[7px] flex items-center justify-center transition-colors disabled:opacity-50 cursor-pointer ${
              isLocked
                ? 'bg-[#FEF2F2] text-[#DC2626] hover:bg-[#FEE2E2]'
                : 'text-[#5C6B73] hover:bg-[#EEF3F6] hover:text-[#1B2124]'
            }`}
          >
            {isLocked ? <Unlock size={14} strokeWidth={1.8} /> : <Lock size={14} strokeWidth={1.8} />}
          </button>
        </div>
      </td>
    </tr>
  );
}
