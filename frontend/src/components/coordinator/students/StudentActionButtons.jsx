import React from 'react';
import { Plus, RefreshCw, Upload } from 'lucide-react';

export default function StudentActionButtons({
  syncing = false,
  onSyncSalesforce,
  onOpenImport,
  onOpenAdd,
}) {
  return (
    <div className="flex items-center gap-2.5 flex-wrap shrink-0">
      <button
        type="button"
        onClick={onSyncSalesforce}
        disabled={syncing}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-white border border-[#DCE5EB] text-[#1B2124] hover:bg-[#F4F8FA] text-[13px] font-semibold transition-colors disabled:opacity-60 cursor-pointer shadow-[0_1px_2px_rgba(16,24,40,0.03)]"
      >
        <RefreshCw size={14} className={`text-[#4D595E] ${syncing ? 'animate-spin' : ''}`} />
        <span>{syncing ? 'Syncing…' : 'Sync all with Salesforce'}</span>
      </button>

      <button
        type="button"
        onClick={onOpenImport}
        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] bg-white border border-[#DCE5EB] text-[#1B2124] hover:bg-[#F4F8FA] text-[13px] font-semibold transition-colors cursor-pointer shadow-[0_1px_2px_rgba(16,24,40,0.03)]"
      >
        <Upload size={14} className="text-[#4D595E]" />
        <span>Import CSV</span>
      </button>

      <button
        type="button"
        onClick={onOpenAdd}
        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1E88E5] hover:bg-[#1976D2] text-white text-[13px] font-semibold transition-colors cursor-pointer shadow-[0_1px_3px_rgba(30,136,229,0.28)]"
      >
        <Plus size={15} />
        <span>Add student</span>
      </button>
    </div>
  );
}
