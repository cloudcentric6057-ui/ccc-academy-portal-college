import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SquarePen,
  X,
} from 'lucide-react';
import { adminSessionsService } from '../../services/adminSessionsService.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import BatchSessionSummaryCards from '../../components/admin/batches/BatchSessionSummaryCards.jsx';
import ScheduleSessionModal from '../../components/admin/batches/ScheduleSessionModal.jsx';
import {
  AdminSessionDetailModal,
  SessionMaterialsModal,
} from '../../components/admin/batches/MaterialsAndDetailModals.jsx';

function BatchesSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Batches">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[96px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="h-[42px] rounded-[10px] bg-white border border-[#E7EEF2]" />
        <div className="h-[42px] rounded-[10px] bg-white border border-[#E7EEF2]" />
      </div>
      <div className="h-[480px] rounded-[16px] bg-white border border-[#E7EEF2]" />
    </div>
  );
}

function SessionStatusBadge({ status }) {
  if (status === 'COMPLETED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#E7F8F0] text-[#059669]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#10B981]" aria-hidden="true" />
        Completed
      </span>
    );
  }
  if (status === 'LIVE') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#D1FAE5] text-[#047857]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#10B981] animate-pulse" aria-hidden="true" />
        Live now
      </span>
    );
  }
  if (status === 'CANCELLED') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#FEF2F2] text-[#DC2626]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444]" aria-hidden="true" />
        Cancelled
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold bg-[#EBF4FF] text-[#1E88E5]">
      <span className="w-1.5 h-1.5 rounded-full bg-[#1E88E5]" aria-hidden="true" />
      Upcoming
    </span>
  );
}

function SortIcon({ active, order }) {
  if (!active) {
    return (
      <ArrowUpDown
        size={12}
        className="text-[#94A3B8] opacity-0 group-hover:opacity-100 transition-opacity"
      />
    );
  }
  return order === 'desc' ? (
    <ArrowDown size={12} className="text-[#1E88E5]" />
  ) : (
    <ArrowUp size={12} className="text-[#1E88E5]" />
  );
}

function getPageNumbers(current, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const half = 2;
  let start = Math.max(1, current - half);
  let end = Math.min(totalPages, start + 4);
  if (end - start < 4) start = Math.max(1, end - 4);
  const nums = [];
  for (let i = start; i <= end; i += 1) nums.push(i);
  return nums;
}

const SORTABLE_COLUMNS = [
  { key: 'scheduledDate', label: 'Date & time', align: 'left' },
  { key: 'batch', label: 'Batch', align: 'left' },
  { key: 'session', label: 'Session', align: 'left' },
  { key: 'trainer', label: 'Trainer', align: 'left' },
  { key: 'status', label: 'Status', align: 'left' },
  { key: 'attendance', label: 'Attendance', align: 'right' },
];

export default function BatchesPage() {
  const showToast = useToast();
  const { roleCode } = useAuth();
  const canManageSessions = [
    'SUPER_ADMIN',
    'ADMIN',
    'COLLEGE_COORDINATOR',
    'TRAINER',
  ].includes(roleCode);

  const [collegeId, setCollegeId] = useState('all');
  const [batchId, setBatchId] = useState('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState('UPCOMING');
  const [moduleCode, setModuleCode] = useState('all');
  const [sortBy, setSortBy] = useState('scheduledDate');
  const [sortOrder, setSortOrder] = useState('asc');
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState(null);
  const [materialsSession, setMaterialsSession] = useState(null);
  const [viewingSession, setViewingSession] = useState(null);

  const hasLoadedRef = useRef(false);
  const seqRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 220);
    return () => clearTimeout(timer);
  }, [search]);

  const load = useCallback(
    async (forceInitial = false) => {
      const seq = ++seqRef.current;
      if (hasLoadedRef.current && !forceInitial) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const res = await adminSessionsService.list({
          collegeId,
          batchId,
          status,
          moduleCode,
          search: debouncedSearch,
          sortBy,
          sortOrder,
          page,
          limit: 12,
        });
        if (seq !== seqRef.current) return;
        hasLoadedRef.current = true;
        setData(res);
      } catch (err) {
        if (seq !== seqRef.current) return;
        setError(
          err?.response?.data?.message || err?.message || 'Unable to load batch sessions.',
        );
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [collegeId, batchId, status, moduleCode, debouncedSearch, sortBy, sortOrder, page],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const colleges = data?.filters?.colleges || [];
  const batches = data?.filters?.batches || [];
  const allBatches = data?.filters?.allBatches || batches;
  const trainers = data?.filters?.trainers || [];
  const modules = data?.filters?.modules || [];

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
      ...batches.map((b) => ({
        value: b.id,
        label: b.code ? `${b.code} · ${b.name}` : b.name,
      })),
    ],
    [batches],
  );

  const statusOptions = [
    { value: 'UPCOMING', label: 'Upcoming' },
    { value: 'all', label: 'All statuses' },
    { value: 'COMPLETED', label: 'Completed' },
    { value: 'LIVE', label: 'Live now' },
    { value: 'CANCELLED', label: 'Cancelled' },
  ];

  const moduleOptions = useMemo(
    () => [
      { value: 'all', label: 'All modules' },
      ...modules.map((m) => ({
        value: m.code,
        label: m.label || `${m.code} · ${m.name}`,
      })),
    ],
    [modules],
  );

  const handleSort = (colKey) => {
    if (sortBy === colKey) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(colKey);
      setSortOrder('asc');
    }
    setPage(1);
  };

  const handleCollegeSelect = (val) => {
    setCollegeId(val || 'all');
    setBatchId('all');
    setPage(1);
  };

  const handleBatchSelect = (val) => {
    setBatchId(val || 'all');
    setPage(1);
  };

  const handleResetFilters = () => {
    setCollegeId('all');
    setBatchId('all');
    setSearch('');
    setDebouncedSearch('');
    setStatus('all');
    setModuleCode('all');
    setPage(1);
  };

  const hasActiveFilters = Boolean(
    search ||
      collegeId !== 'all' ||
      batchId !== 'all' ||
      status !== 'all' ||
      moduleCode !== 'all',
  );

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await adminSessionsService.exportCsvBlob({
        collegeId,
        batchId,
        status,
        moduleCode,
        search,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'admin-batches-sessions.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Exported batch sessions CSV successfully.', 'success');
    } catch (err) {
      showToast(err?.message || 'Unable to export sessions CSV.', 'error');
    } finally {
      setExporting(false);
    }
  };

  if (loading && !data) {
    return <BatchesSkeleton />;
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
              Unable to load Batches
            </h2>
            <p className="text-[13px] text-[#5C6B73] mt-0.5">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => load(true)}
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
  const pageNumbers = getPageNumbers(pagination.page, pagination.pages);

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1
            id="page-title"
            tabIndex={-1}
            className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight focus:outline-none"
          >
            Batches
          </h1>
          <p className="text-[13.5px] text-[#5C6B73] mt-0.5">
            Schedule, edit and mark attendance for every batch
          </p>
        </div>

        {canManageSessions ? (
          <button
            type="button"
            onClick={() => {
              setEditingSession(null);
              setScheduleModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 h-[40px] px-4 rounded-[10px] bg-[#1E88E5] hover:bg-[#1565C0] text-white text-[13.5px] font-semibold shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus size={16} strokeWidth={2.2} />
            <span>Schedule session</span>
          </button>
        ) : null}
      </header>

      {/* Summary KPI Cards */}
      <BatchSessionSummaryCards summary={data?.summary} />

      {/* College & Batch Filter Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <SearchableSelect
          aria-label="Filter sessions by college"
          value={collegeId}
          onChange={handleCollegeSelect}
          options={collegeOptions}
          searchPlaceholder="Search college..."
          className="w-full h-[42px] px-3.5 rounded-[10px] border border-[#DCE5EB] bg-white text-[13.5px] font-medium text-[#1B2124] shadow-[0_1px_2px_rgba(16,24,40,0.03)] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 cursor-pointer"
        />

        <SearchableSelect
          aria-label="Filter sessions by batch"
          value={batchId}
          onChange={handleBatchSelect}
          options={batchOptions}
          searchPlaceholder="Search batch..."
          className="w-full h-[42px] px-3.5 rounded-[10px] border border-[#DCE5EB] bg-white text-[13.5px] font-medium text-[#1B2124] shadow-[0_1px_2px_rgba(16,24,40,0.03)] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 cursor-pointer"
        />
      </div>

      {/* Main Sessions Table Card */}
      <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 border-b border-[#EEF3F6] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            {/* Search */}
            <div className="relative w-full sm:flex-1 sm:min-w-[210px] sm:max-w-[290px]">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C9BA5] pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search topic, trainer..."
                aria-label="Search topic or trainer"
                className="w-full h-[38px] pl-9 pr-8 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] placeholder:text-[#8C9BA5] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setDebouncedSearch('');
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C9BA5] hover:text-[#1B2124] cursor-pointer"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>

            {/* Status Filter */}
            <div className="w-full sm:w-[148px]">
              <SearchableSelect
                aria-label="Filter by status"
                value={status}
                onChange={(val) => {
                  setStatus(val || 'all');
                  setPage(1);
                }}
                options={statusOptions}
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 cursor-pointer"
              />
            </div>

            {/* Module Filter */}
            <div className="w-full sm:w-[195px]">
              <SearchableSelect
                aria-label="Filter by module"
                value={moduleCode}
                onChange={(val) => {
                  setModuleCode(val || 'all');
                  setPage(1);
                }}
                options={moduleOptions}
                searchPlaceholder="Search module..."
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 cursor-pointer"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-2 h-[38px] px-3.5 rounded-[10px] bg-white border border-[#DCE5EB] hover:bg-[#F4F8FA] text-[#1B2124] text-[13px] font-semibold transition-colors disabled:opacity-60 cursor-pointer shrink-0"
          >
            <Download size={14} className="text-[#5C6B73]" />
            <span>{exporting ? 'Exporting…' : 'Export CSV'}</span>
          </button>
        </div>

        {/* Sessions Table */}
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[920px]">
            <thead>
              <tr className="bg-[#EEF2F6] border-b border-[#E2E8F0]">
                {SORTABLE_COLUMNS.map((col, idx) => {
                  const isActive = sortBy === col.key;
                  const isRight = col.align === 'right';
                  const padX = idx === 0 ? 'px-4' : 'px-3';

                  return (
                    <th
                      key={col.key}
                      scope="col"
                      className={`py-3 ${padX} text-[12px] font-semibold text-[#5C6B73] whitespace-nowrap select-none ${
                        isRight ? 'text-right' : 'text-left'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(col.key)}
                        className={`group inline-flex items-center gap-1 hover:text-[#1B2124] transition-colors cursor-pointer ${
                          isRight ? 'flex-row-reverse' : ''
                        } ${isActive ? 'text-[#1B2124] font-bold' : ''}`}
                      >
                        <span>{col.label}</span>
                        <SortIcon active={isActive} order={sortOrder} />
                      </button>
                    </th>
                  );
                })}
                <th
                  scope="col"
                  className="py-3 px-3 text-left text-[12px] font-semibold text-[#5C6B73] whitespace-nowrap"
                >
                  Materials
                </th>
                <th
                  scope="col"
                  className="py-3 px-4 text-right text-[12px] font-semibold text-[#5C6B73] whitespace-nowrap w-[72px]"
                >
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className={refreshing ? 'opacity-60 transition-opacity' : ''}>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 px-6 text-center">
                    <div className="mx-auto w-11 h-11 rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mb-3">
                      <Calendar size={20} />
                    </div>
                    <div className="text-[14px] font-bold text-[#1B2124]">
                      No sessions match your filters
                    </div>
                    <p className="text-[12.5px] text-[#6B7A86] mt-1">
                      {hasActiveFilters
                        ? 'Try adjusting status, college, batch, or module filters.'
                        : 'Schedule a new session to get started.'}
                    </p>
                    {hasActiveFilters ? (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[8px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[12.5px] font-semibold text-[#1B2124] cursor-pointer"
                      >
                        <RotateCcw size={13} />
                        <span>Show all sessions</span>
                      </button>
                    ) : null}
                  </td>
                </tr>
              ) : (
                items.map((session) => (
                  <tr
                    key={session.id}
                    onClick={() => setViewingSession(session)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setViewingSession(session);
                      }
                    }}
                    className="border-b border-[#EEF3F6] last:border-b-0 hover:bg-[#F8FBFE] transition-colors cursor-pointer focus:outline-none focus:bg-[#F0F7FF]"
                  >
                    {/* Date & time */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="text-[13px] font-bold text-[#1B2124] leading-tight">
                        {session.dateLabel || session.scheduledDate}
                      </div>
                      <div className="text-[11.5px] text-[#6B7A86] leading-tight mt-0.5">
                        {session.timeRange || '7:00 AM – 9:00 AM'}
                      </div>
                    </td>

                    {/* Batch */}
                    <td className="py-3.5 px-3 whitespace-nowrap text-[13px] font-medium text-[#1B2124]">
                      {session.batchCode}
                    </td>

                    {/* Session */}
                    <td className="py-3.5 px-3">
                      <div className="text-[13px] font-semibold text-[#1B2124] leading-tight">
                        #{session.sessionNumber} · {session.title}
                      </div>
                      <div className="text-[11.5px] text-[#6B7A86] leading-tight mt-0.5">
                        {session.moduleLabel}
                      </div>
                    </td>

                    {/* Trainer */}
                    <td className="py-3.5 px-3 whitespace-nowrap text-[13px] text-[#4D595E]">
                      {session.trainerName}
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <SessionStatusBadge status={session.status} />
                    </td>

                    {/* Attendance */}
                    <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-semibold text-[#1B2124] tabular-nums">
                      {session.attendancePct !== null && session.attendancePct !== undefined
                        ? `${session.attendancePct}%`
                        : '—'}
                    </td>

                    {/* Materials */}
                    <td
                      className="py-3.5 px-3 whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMaterialsSession(session);
                        }}
                        aria-label={`View materials for session #${session.sessionNumber} ${session.title}`}
                        className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#4D595E] hover:text-[#1E88E5] transition-colors cursor-pointer"
                      >
                        <BookOpen size={14} strokeWidth={1.8} />
                        <span>Materials</span>
                      </button>
                    </td>

                    {/* Actions */}
                    <td
                      className="py-3.5 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {canManageSessions ? (
                        <button
                          type="button"
                          title="Edit session"
                          aria-label={`Edit session #${session.sessionNumber} ${session.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingSession(session);
                            setScheduleModalOpen(true);
                          }}
                          className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[#5C6B73] hover:bg-[#EEF3F6] hover:text-[#1E88E5] transition-colors cursor-pointer"
                        >
                          <SquarePen size={15} strokeWidth={1.8} />
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3.5 border-t border-[#EEF3F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-[12.5px] text-[#5C6B73]">
            {pagination.total > 0 ? (
              <>
                Showing {pagination.startIndex}–{pagination.endIndex} of{' '}
                {Number(pagination.total).toLocaleString()}
              </>
            ) : (
              'Showing 0 results'
            )}
          </div>

          <div className="flex items-center gap-1 flex-wrap justify-center">
            <button
              type="button"
              onClick={() => setPage(Math.max(1, pagination.page - 1))}
              disabled={pagination.page <= 1}
              aria-label="Previous page"
              className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              <ChevronLeft size={15} />
            </button>

            {pageNumbers.map((num) => {
              const active = num === pagination.page;
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => setPage(num)}
                  aria-current={active ? 'page' : undefined}
                  className={`min-w-[32px] h-8 px-2 rounded-[8px] text-[12.5px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1E88E5] text-white shadow-sm'
                      : 'text-[#4D595E] hover:bg-[#F4F8FA]'
                  }`}
                >
                  {num}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setPage(Math.min(pagination.pages, pagination.page + 1))}
              disabled={pagination.page >= pagination.pages}
              aria-label="Next page"
              className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </section>

      {/* Modals */}
      <ScheduleSessionModal
        open={scheduleModalOpen}
        session={editingSession}
        colleges={colleges}
        batches={allBatches}
        trainers={trainers}
        modules={modules}
        defaultCollegeId={collegeId}
        defaultBatchId={batchId}
        onClose={() => {
          setScheduleModalOpen(false);
          setEditingSession(null);
        }}
        onSaved={(_, wasEdit) => {
          showToast(
            wasEdit
              ? 'Session updated successfully.'
              : 'Session scheduled successfully.',
            'success',
          );
          load(false);
        }}
      />

      <SessionMaterialsModal
        open={Boolean(materialsSession)}
        session={materialsSession}
        onClose={() => setMaterialsSession(null)}
        onEdit={
          canManageSessions
            ? (sess) => {
                setEditingSession(sess);
                setScheduleModalOpen(true);
              }
            : undefined
        }
      />

      <AdminSessionDetailModal
        open={Boolean(viewingSession)}
        session={viewingSession}
        onClose={() => setViewingSession(null)}
        onEdit={
          canManageSessions
            ? (sess) => {
                setEditingSession(sess);
                setScheduleModalOpen(true);
              }
            : undefined
        }
      />
    </div>
  );
}
