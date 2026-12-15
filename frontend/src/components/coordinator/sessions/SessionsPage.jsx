import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useCoordinatorSessions } from '../../../hooks/useCoordinatorSessions.js';
import { coordinatorSessionsService } from '../../../services/coordinatorSessionsService.js';
import { useToast } from '../../../context/ToastContext.jsx';
import SearchableSelect from '../../common/SearchableSelect.jsx';
import SessionSummaryCards from './SessionSummaryCards.jsx';
import SessionFilters from './SessionFilters.jsx';
import SessionsTable from './SessionsTable.jsx';
import SessionPagination from './SessionPagination.jsx';
import { EditSessionModal, SessionDetailModal } from './SessionModals.jsx';

function SessionsSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Sessions">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[96px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        ))}
      </div>
      <div className="h-[38px] w-[190px] rounded-[10px] bg-white border border-[#E7EEF2]" />
      <div className="h-[460px] rounded-[16px] bg-white border border-[#E7EEF2]" />
    </div>
  );
}

export default function SessionsPage() {
  const showToast = useToast();
  const [searchParams] = useSearchParams();
  const initialBatchParam = searchParams.get('batch') || 'all';

  const {
    filters,
    data,
    loading,
    refreshing,
    error,
    setBatchId,
    setStatus,
    setModuleCode,
    setDate,
    setSearch,
    setPage,
    setLimit,
    toggleSort,
    resetFilters,
    refresh,
    reload,
  } = useCoordinatorSessions({ batchId: initialBatchParam });

  const [exporting, setExporting] = useState(false);
  const [viewingSession, setViewingSession] = useState(null);
  const [editingSession, setEditingSession] = useState(null);

  const batches = data?.filters?.batches || [];
  const modules = data?.filters?.modules || [];

  const batchOptions = useMemo(
    () => [
      { value: 'all', label: 'All batches' },
      ...batches.map((b) => ({ value: b.id, label: b.code || b.name })),
    ],
    [batches],
  );

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.batchId !== 'all' ||
      filters.status !== 'all' ||
      filters.moduleCode !== 'all' ||
      filters.date,
  );

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await coordinatorSessionsService.exportCsvBlob({
        batchId: filters.batchId,
        status: filters.status,
        moduleCode: filters.moduleCode,
        date: filters.date,
        search: filters.search,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'coordinator-sessions.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Exported sessions CSV successfully.', 'success');
    } catch (err) {
      showToast(err?.message || 'Unable to export sessions CSV.', 'error');
    } finally {
      setExporting(false);
    }
  };

  if (loading && !data) {
    return <SessionsSkeleton />;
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
              Unable to load Sessions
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

  const items = data?.items || [];
  const pagination = data?.pagination || {
    total: 0,
    page: 1,
    limit: 12,
    pages: 1,
    startIndex: 0,
    endIndex: 0,
  };

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <header>
        <h1
          id="page-title"
          tabIndex={-1}
          className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight focus:outline-none"
        >
          Sessions
        </h1>
        <p className="text-[13px] text-[#5C6B73] mt-1">
          Upcoming and past sessions with attendance for your college
        </p>
      </header>

      {/* Four Dynamic Summary Cards */}
      <SessionSummaryCards summary={data?.summary} />

      {/* Batch Filter Dropdown */}
      <div className="w-full sm:w-[190px]">
        <SearchableSelect
          aria-label="Filter sessions by batch"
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

      {/* Main White Card */}
      <div className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] overflow-hidden">
        <SessionFilters
          search={filters.search}
          status={filters.status}
          moduleCode={filters.moduleCode}
          date={filters.date}
          modules={modules}
          exporting={exporting}
          onSearchChange={setSearch}
          onStatusChange={setStatus}
          onModuleChange={setModuleCode}
          onDateChange={setDate}
          onExportCsv={handleExportCsv}
        />

        <SessionsTable
          items={items}
          loading={refreshing}
          sortBy={filters.sortBy}
          sortOrder={filters.sortOrder}
          hasActiveFilters={hasActiveFilters}
          onSort={toggleSort}
          onViewSession={(s) => setViewingSession(s)}
          onEditSession={(s) => setEditingSession(s)}
          onResetFilters={resetFilters}
        />

        <SessionPagination
          pagination={pagination}
          onPageChange={setPage}
          onLimitChange={setLimit}
        />
      </div>

      {/* Session Detail Modal */}
      <SessionDetailModal
        open={Boolean(viewingSession)}
        session={viewingSession}
        onClose={() => setViewingSession(null)}
        onEdit={(s) => setEditingSession(s)}
      />

      {/* Edit Session Modal */}
      <EditSessionModal
        open={Boolean(editingSession)}
        session={editingSession}
        modules={modules}
        onClose={() => setEditingSession(null)}
        onSaved={() => {
          showToast('Session updated successfully.', 'success');
          refresh();
        }}
      />
    </div>
  );
}
