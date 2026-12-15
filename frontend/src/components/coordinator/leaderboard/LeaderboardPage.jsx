import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useCoordinatorLeaderboard } from '../../../hooks/useCoordinatorLeaderboard.js';
import { coordinatorLeaderboardService } from '../../../services/coordinatorLeaderboardService.js';
import { useToast } from '../../../context/ToastContext.jsx';
import LeaderboardControls from './LeaderboardControls.jsx';
import LeaderboardPodium from './LeaderboardPodium.jsx';
import LeaderboardTable from './LeaderboardTable.jsx';

function LeaderboardSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Leaderboard">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="h-[40px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="h-[190px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        <div className="h-[220px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        <div className="h-[190px] rounded-[16px] bg-white border border-[#E7EEF2]" />
      </div>
      <div className="h-[460px] rounded-[16px] bg-white border border-[#E7EEF2]" />
    </div>
  );
}

export default function LeaderboardPage() {
  const navigate = useNavigate();
  const showToast = useToast();

  const {
    filters,
    data,
    loading,
    refreshing,
    error,
    setCategory,
    setBatchId,
    setSearch,
    setPage,
    reload,
  } = useCoordinatorLeaderboard();

  const [exporting, setExporting] = useState(false);

  const handleSelectLearner = (entry) => {
    if (!entry?.studentId) return;
    navigate(`/coordinator/students/${entry.studentId}`, {
      state: { backTo: '/coordinator/leaderboard' },
    });
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await coordinatorLeaderboardService.exportCsvBlob({
        category: filters.category,
        batchId: filters.batchId,
        search: filters.search,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `coordinator-leaderboard-${filters.category}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Exported leaderboard CSV successfully.', 'success');
    } catch (err) {
      showToast(err?.message || 'Unable to export leaderboard CSV.', 'error');
    } finally {
      setExporting(false);
    }
  };

  if (loading && !data) {
    return <LeaderboardSkeleton />;
  }

  if (error && !data) {
    return (
      <div className="w-full bg-white rounded-[16px] border border-[#FECACA] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
            <AlertCircle size={20} />
          </div>
          <div>
            <h2 className="text-[15px] font-bold text-[#1B2124]">
              Unable to load Leaderboard
            </h2>
            <p className="text-[13px] text-[#5C6B73] mt-0.5">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={reload}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1E88E5] text-white text-[13px] font-semibold hover:bg-[#1976D2] cursor-pointer shrink-0"
        >
          <RefreshCw size={14} />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <header>
        <h1
          id="page-title"
          tabIndex={-1}
          className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight focus:outline-none"
        >
          Leaderboard
        </h1>
        <p className="text-[13px] text-[#5C6B73] mt-1">
          Top learners ranked by Trailhead and classroom performance
        </p>
      </header>

      {/* Category Tabs & Batch Filter */}
      <LeaderboardControls
        category={filters.category}
        batchId={filters.batchId}
        batches={data?.filters?.batches || []}
        onCategoryChange={setCategory}
        onBatchChange={setBatchId}
      />

      {/* Top Three Performer Cards */}
      <LeaderboardPodium
        topThree={data?.topThree || []}
        onSelectLearner={handleSelectLearner}
      />

      {/* Leaderboard Table */}
      <LeaderboardTable
        items={data?.items || []}
        pagination={data?.pagination}
        search={filters.search}
        loading={refreshing}
        exporting={exporting}
        onSearchChange={setSearch}
        onPageChange={setPage}
        onExportCsv={handleExportCsv}
        onSelectLearner={handleSelectLearner}
      />
    </div>
  );
}
