import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAdminTrailhead } from '../../hooks/useAdminTrailhead.js';
import { adminTrailheadService } from '../../services/adminTrailheadService.js';
import { useToast } from '../../context/ToastContext.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import TrailheadStatsCards from '../../components/coordinator/trailhead/TrailheadStatsCards.jsx';
import WeeklyPointsChart from '../../components/coordinator/trailhead/WeeklyPointsChart.jsx';
import RankDistributionChart from '../../components/coordinator/trailhead/RankDistributionChart.jsx';
import TrailheadProfilesTable from '../../components/coordinator/trailhead/TrailheadProfilesTable.jsx';

function AdminTrailheadSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Trailhead Tracking">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,320px)_minmax(0,320px)] gap-3">
        <div className="h-[38px] rounded-[10px] bg-white border border-[#E7EEF2]" />
        <div className="h-[38px] rounded-[10px] bg-white border border-[#E7EEF2]" />
      </div>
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

export default function AdminTrailheadPage() {
  const navigate = useNavigate();
  const showToast = useToast();

  const {
    filters,
    data,
    loading,
    refreshing,
    syncingSalesforce,
    error,
    setCollegeId,
    setBatchId,
    setRank,
    setSearch,
    setPage,
    toggleSort,
    refreshFromSalesforce,
    reload,
  } = useAdminTrailhead();

  const [exporting, setExporting] = useState(false);

  const colleges = data?.filters?.colleges || [];
  const batches = data?.filters?.batches || [];

  const collegeOptions = useMemo(
    () => [
      { value: 'all', label: 'All colleges' },
      ...colleges.map((c) => ({ value: c.id, label: c.name || c.code })),
    ],
    [colleges],
  );

  const batchOptions = useMemo(
    () => [
      { value: 'all', label: 'All batches' },
      ...batches.map((b) => ({ value: b.id, label: b.code || b.name })),
    ],
    [batches],
  );

  const selectedCollege = useMemo(
    () => colleges.find((c) => c.id === filters.collegeId) || null,
    [colleges, filters.collegeId],
  );

  const selectedBatch = useMemo(
    () => batches.find((b) => b.id === filters.batchId) || null,
    [batches, filters.batchId],
  );

  const scopeLabel = selectedBatch
    ? selectedBatch.code
    : selectedCollege
      ? selectedCollege.name || selectedCollege.code
      : 'all students in scope';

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
      const blob = await adminTrailheadService.exportCsvBlob({
        collegeId: filters.collegeId,
        batchId: filters.batchId,
        rank: filters.rank,
        search: filters.search,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'admin-trailhead-profiles.csv';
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
    return <AdminTrailheadSkeleton />;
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
            Track student Trailhead points, badges, completed trails, superbadges, and rank across all colleges and batches.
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

      {/* College & Batch Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,320px)_minmax(0,320px)] gap-3">
        <SearchableSelect
          aria-label="Filter Trailhead tracking by college"
          value={filters.collegeId}
          onChange={(valOrEvent) => {
            const next =
              typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
            setCollegeId(next || 'all');
          }}
          options={collegeOptions}
          placeholder="All colleges"
          searchPlaceholder="Search college..."
          className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] font-medium text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
        />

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
          scopeLabel={scopeLabel}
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
        unavailableLabel="N/A"
        unlinkedLabel="N/A"
        onSearchChange={setSearch}
        onRankFilterChange={setRank}
        onSort={toggleSort}
        onPageChange={setPage}
        onExportCsv={handleExportCsv}
        onSelectStudent={(st) =>
          navigate(`/admin/students/${st.id}`, {
            state: { backTo: '/admin/trailhead' },
          })
        }
      />
    </div>
  );
}
