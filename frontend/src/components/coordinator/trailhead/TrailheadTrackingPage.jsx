import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useCoordinatorTrailhead } from '../../../hooks/useCoordinatorTrailhead.js';
import { coordinatorTrailheadService } from '../../../services/coordinatorTrailheadService.js';
import { useToast } from '../../../context/ToastContext.jsx';
import SearchableSelect from '../../common/SearchableSelect.jsx';
import TrailheadStatsCards from './TrailheadStatsCards.jsx';
import WeeklyPointsChart from './WeeklyPointsChart.jsx';
import RankDistributionChart from './RankDistributionChart.jsx';
import TrailheadProfilesTable from './TrailheadProfilesTable.jsx';

function TrailheadSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Trailhead Tracking">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="h-[38px] w-[190px] rounded-[10px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[96px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] gap-5">
        <div className="h-[300px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        <div className="h-[300px] rounded-[16px] bg-white border border-[#E7EEF2]" />
      </div>
      <div className="h-[460px] rounded-[16px] bg-white border border-[#E7EEF2]" />
    </div>
  );
}

export default function TrailheadTrackingPage() {
  const navigate = useNavigate();
  const showToast = useToast();

  const {
    filters,
    data,
    loading,
    refreshing,
    syncingSalesforce,
    error,
    setBatchId,
    setRank,
    setSearch,
    setPage,
    toggleSort,
    refreshFromSalesforce,
    reload,
  } = useCoordinatorTrailhead();

  const [exporting, setExporting] = useState(false);

  const batches = data?.filters?.batches || [];
  const batchOptions = useMemo(
    () => [
      { value: 'all', label: 'All batches' },
      ...batches.map((b) => ({ value: b.id, label: b.code || b.name })),
    ],
    [batches],
  );

  const selectedBatch = useMemo(
    () => batches.find((b) => b.id === filters.batchId) || null,
    [batches, filters.batchId],
  );

  const handleRefreshFromSalesforce = async () => {
    try {
      const res = await refreshFromSalesforce();
      if (!res) return;
      showToast(
        `Trailhead refreshed: ${res.syncedCount || 0} synced, ${res.skippedCount || 0} unlinked, ${res.failedCount || 0} unavailable.`,
        res.failedCount > 0 && res.syncedCount === 0 ? 'error' : 'success',
      );
    } catch (err) {
      showToast(err?.message || 'Unable to refresh Trailhead profiles.', 'error');
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await coordinatorTrailheadService.exportCsvBlob({
        batchId: filters.batchId,
        rank: filters.rank,
        search: filters.search,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'coordinator-trailhead-profiles.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Exported Trailhead profiles CSV successfully.', 'success');
    } catch (err) {
      showToast(err?.message || 'Unable to export Trailhead profiles CSV.', 'error');
    } finally {
      setExporting(false);
    }
  };

  if (loading && !data) {
    return <TrailheadSkeleton />;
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
              Unable to load Trailhead Tracking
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

  const lastSyncedText = data?.summary?.lastSyncedAt
    ? `Last synced ${new Date(data.summary.lastSyncedAt).toLocaleString()}`
    : null;

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            id="page-title"
            tabIndex={-1}
            className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight focus:outline-none"
          >
            Trailhead Tracking
          </h1>
          <p className="text-[13px] text-[#5C6B73] mt-1">
            Track Trailhead points, badges, trails, ranks, and student learning progress.
            {lastSyncedText ? ` · ${lastSyncedText}` : ''}
          </p>
        </div>

        <button
          type="button"
          disabled={syncingSalesforce}
          onClick={handleRefreshFromSalesforce}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-white border border-[#DCE5EB] hover:bg-[#F4F8FA] text-[#1B2124] text-[13px] font-semibold transition-colors disabled:opacity-60 cursor-pointer shrink-0 shadow-[0_1px_2px_rgba(16,24,40,0.03)]"
        >
          <RefreshCw size={14} className={`text-[#4D595E] ${syncingSalesforce ? 'animate-spin' : ''}`} />
          <span>{syncingSalesforce ? 'Refreshing…' : 'Refresh from Salesforce'}</span>
        </button>
      </header>

      {/* Batch Filter */}
      <div className="w-full sm:w-[190px]">
        <SearchableSelect
          aria-label="Filter Trailhead tracking by batch"
          value={filters.batchId}
          onChange={(valOrEvent) => {
            const next =
              typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
            setBatchId(next || 'all');
          }}
          options={batchOptions}
          placeholder="All batches"
          searchPlaceholder="Search batch..."
          className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] font-medium text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
        />
      </div>

      {/* Four Summary Cards */}
      <TrailheadStatsCards summary={data?.summary} />

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] gap-5">
        <WeeklyPointsChart
          weeklyPoints={data?.weeklyPoints || []}
          scopeLabel={selectedBatch ? selectedBatch.code : 'all students in scope'}
        />
        <RankDistributionChart
          rankDistribution={data?.rankDistribution || []}
          totalStudents={data?.totalRankedStudents ?? data?.summary?.totalStudentsCount ?? 0}
        />
      </div>

      {/* Student Trailhead Profiles Table */}
      <TrailheadProfilesTable
        items={data?.items || []}
        pagination={data?.pagination}
        search={filters.search}
        rankFilter={filters.rank}
        availableRanks={data?.filters?.ranks || []}
        sortBy={filters.sortBy}
        sortOrder={filters.sortOrder}
        loading={refreshing}
        exporting={exporting}
        onSearchChange={setSearch}
        onRankFilterChange={setRank}
        onSort={toggleSort}
        onPageChange={setPage}
        onExportCsv={handleExportCsv}
        onSelectStudent={(st) =>
          navigate(`/coordinator/students/${st.id}`, {
            state: { backTo: '/coordinator/trailhead' },
          })
        }
      />
    </div>
  );
}
