import React from 'react';
import { Download } from 'lucide-react';
import { buildLeaderboardCsv } from '../../services/leaderboard/studentRankingService.js';

export default function LeaderboardExport({
  entries = [],
  category = 'attendance',
  scope = 'batch',
  onExportSuccess,
  onExportError,
}) {
  const handleExport = () => {
    try {
      if (!Array.isArray(entries) || entries.length === 0) {
        onExportError?.('No learner records available to export.');
        return;
      }
      const csv = buildLeaderboardCsv({ entries, category });
      if (!csv) {
        onExportError?.('No learner records available to export.');
        return;
      }
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `leaderboard-${scope}-${category}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onExportSuccess?.(`Exported ${entries.length} learner${entries.length === 1 ? '' : 's'} to CSV.`);
    } catch (err) {
      onExportError?.(err?.message || 'Failed to export leaderboard CSV.');
    }
  };

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={!entries || entries.length === 0}
      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F8FAFC] text-[12.5px] font-semibold text-[#1B2124] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
    >
      <Download size={14} aria-hidden="true" />
      <span>Export CSV</span>
    </button>
  );
}
