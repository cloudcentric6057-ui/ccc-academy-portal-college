import React from 'react';
import StudentActionButtons from './StudentActionButtons.jsx';

export default function StudentsHeader({
  collegeName = 'Your College',
  subtitle,
  syncing = false,
  onSyncSalesforce,
  onOpenImport,
  onOpenAdd,
}) {
  return (
    <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="min-w-0">
        <h1
          id="page-title"
          tabIndex={-1}
          className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight focus:outline-none"
        >
          Students
        </h1>
        <p className="text-[13px] text-[#5C6B73] mt-1">
          {subtitle || `Students of ${collegeName} — managed through Salesforce`}
        </p>
      </div>

      <StudentActionButtons
        syncing={syncing}
        onSyncSalesforce={onSyncSalesforce}
        onOpenImport={onOpenImport}
        onOpenAdd={onOpenAdd}
      />
    </header>
  );
}
