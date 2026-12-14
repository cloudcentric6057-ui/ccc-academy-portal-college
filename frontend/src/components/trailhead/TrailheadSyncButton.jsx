import React from 'react';
import { RefreshCw, Upload } from 'lucide-react';

export default function TrailheadSyncButton({
  syncing = false,
  syncStatus = 'IDLE',
  lastSyncedAt = null,
  onSync,
  onOpenImport,
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onSync}
        disabled={syncing}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] bg-[#1A6FE0] hover:bg-[#155BB8] text-white text-[12.5px] font-semibold transition-colors cursor-pointer disabled:opacity-60"
      >
        <RefreshCw size={13.5} className={syncing ? 'animate-spin' : ''} aria-hidden="true" />
        <span>{syncing ? 'Syncing…' : 'Sync Trailhead Data'}</span>
      </button>

      {onOpenImport ? (
        <button
          type="button"
          onClick={onOpenImport}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F8FAFC] text-[#1B2124] text-[12.5px] font-semibold transition-colors cursor-pointer"
        >
          <Upload size={13.5} aria-hidden="true" />
          <span>Manual Override</span>
        </button>
      ) : null}

      <span className="text-[11.5px] text-[#687780] ml-1">
        {lastSyncedAt
          ? `Synced ${new Date(lastSyncedAt).toLocaleString()}`
          : syncStatus === 'SYNC_FAILED'
          ? 'Last sync failed'
          : 'Not synced yet'}
      </span>
    </div>
  );
}
