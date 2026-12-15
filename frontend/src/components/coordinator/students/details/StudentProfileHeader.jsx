import React from 'react';
import { ArrowLeft, ExternalLink, RefreshCw } from 'lucide-react';

export default function StudentProfileHeader({
  student,
  syncing = false,
  onBack,
  onSync,
  children,
}) {
  if (!student) return null;

  const isActive = student.status === 'ACTIVE';
  const isSynced = Boolean(student.salesforceSynced);

  return (
    <section
      aria-label="Student Profile Header"
      className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-5 sm:p-6"
    >
      {/* Top Identity & Actions Row */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div
            className="w-12 h-12 rounded-full bg-[#EA580C] text-white text-[15px] font-extrabold flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            {student.initials || 'ST'}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1
                id="page-title"
                tabIndex={-1}
                className="text-[20px] sm:text-[22px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight focus:outline-none"
              >
                {student.fullName}
              </h1>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${
                  isActive
                    ? 'bg-[#E7F8F0] text-[#059669]'
                    : 'bg-[#FEF2F2] text-[#DC2626]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isActive ? 'bg-[#10B981]' : 'bg-[#EF4444]'
                  }`}
                  aria-hidden="true"
                />
                {isActive ? 'Active' : 'Inactive'}
              </span>

              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${
                  isSynced
                    ? 'bg-[#E7F8F0] text-[#059669]'
                    : 'bg-[#EEF2F5] text-[#5C6B73]'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isSynced ? 'bg-[#10B981]' : 'bg-[#8C9BA5]'
                  }`}
                  aria-hidden="true"
                />
                {isSynced ? 'Synced' : 'Not synced'}
              </span>
            </div>

            <div className="text-[12.5px] text-[#5C6B73] mt-1 flex flex-wrap items-center gap-1.5">
              <span>{student.email}</span>
              {student.mobileNumber ? (
                <>
                  <span>·</span>
                  <span>{student.mobileNumber}</span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-white border border-[#DCE5EB] hover:bg-[#F4F8FA] text-[#1B2124] text-[13px] font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} className="text-[#5C6B73]" />
            <span>Back to All students</span>
          </button>

          <button
            type="button"
            onClick={onSync}
            disabled={syncing}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1E88E5] hover:bg-[#1976D2] text-white text-[13px] font-semibold transition-colors disabled:opacity-60 cursor-pointer shadow-[0_1px_3px_rgba(30,136,229,0.28)]"
          >
            <RefreshCw size={14} className={syncing ? 'animate-spin' : ''} />
            <span>{syncing ? 'Syncing…' : 'Sync with Salesforce'}</span>
          </button>
        </div>
      </div>

      {/* Key-Value Academic & Salesforce Metadata */}
      <dl className="mt-5 space-y-2.5 text-[13px]">
        <div className="grid grid-cols-1 sm:grid-cols-[155px_minmax(0,1fr)] gap-1 sm:gap-4 items-baseline">
          <dt className="text-[#6B7A86] font-medium">College</dt>
          <dd className="text-[#1B2124] font-semibold">
            {student.college?.name || 'N/A'}
          </dd>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[155px_minmax(0,1fr)] gap-1 sm:gap-4 items-baseline">
          <dt className="text-[#6B7A86] font-medium">Batch</dt>
          <dd className="text-[#1B2124] font-semibold">
            {student.batch?.code || 'N/A'} · {student.batch?.schedule || 'Morning (7–9 AM)'} · Trainer{' '}
            {student.trainerName}
          </dd>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[155px_minmax(0,1fr)] gap-1 sm:gap-4 items-baseline">
          <dt className="text-[#6B7A86] font-medium">Programme / Reg no.</dt>
          <dd className="text-[#1B2124] font-semibold">
            {student.programmeName || 'B.Tech'} · {student.studentId}
          </dd>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[155px_minmax(0,1fr)] gap-1 sm:gap-4 items-baseline">
          <dt className="text-[#6B7A86] font-medium">Salesforce user</dt>
          <dd className="text-[#1B2124] font-semibold break-all">
            {student.salesforceUsername || 'Not configured'}
          </dd>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[155px_minmax(0,1fr)] gap-1 sm:gap-4 items-baseline">
          <dt className="text-[#6B7A86] font-medium">Trailhead</dt>
          <dd>
            {student.trailheadProfileUrl ? (
              <a
                href={student.trailheadProfileUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[#1E88E5] font-semibold hover:underline"
              >
                <span>@{student.trailblazerUsername}</span>
                <ExternalLink size={12} />
              </a>
            ) : (
              <span className="text-[#6B7A86]">Not linked</span>
            )}
          </dd>
        </div>
      </dl>

      {children}
    </section>
  );
}
