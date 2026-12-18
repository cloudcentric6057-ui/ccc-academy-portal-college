import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Plus,
  RefreshCw,
  Search,
  SquarePen,
  Trash2,
  X,
} from 'lucide-react';
import { collegesService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useGuardedDelete } from '../../hooks/useGuardedDelete.js';
import CollegeStatsCards from '../../components/admin/colleges/CollegeStatsCards.jsx';
import CollegeFormModal from '../../components/admin/colleges/CollegeFormModal.jsx';

const AVATAR_COLORS = [
  'bg-[#1A6FE0]',
  'bg-[#059669]',
  'bg-[#EA580C]',
  'bg-[#0891B2]',
  'bg-[#7C3AED]',
  'bg-[#D97706]',
  'bg-[#0D9488]',
];

function getAvatarBg(seed = '') {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function getCollegeInitial(name = '') {
  const trimmed = String(name || '').trim();
  return trimmed ? trimmed[0].toUpperCase() : 'C';
}

function CollegesSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Colleges">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[88px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        ))}
      </div>
      <div className="h-[440px] rounded-[16px] bg-white border border-[#E7EEF2]" />
    </div>
  );
}

export default function CollegesPage() {
  const showToast = useToast();
  const guardedDelete = useGuardedDelete();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCollege, setEditingCollege] = useState(null);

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
        const res = await collegesService.list({
          search: debouncedSearch || undefined,
          status: statusFilter || undefined,
          page,
          limit: 12,
        });
        if (seq !== seqRef.current) return;
        hasLoadedRef.current = true;
        setData(res);
      } catch (err) {
        if (seq !== seqRef.current) return;
        setError(err?.response?.data?.message || err?.message || 'Unable to load colleges.');
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [debouncedSearch, statusFilter, page],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const handleDelete = (c) =>
    guardedDelete({
      title: 'Delete college?',
      message: `Are you sure you want to delete "${c.name}" (${c.code})?`,
      confirmLabel: 'Delete college',
      successMessage: 'College deleted.',
      parentId: c.id,
      onConfirmDelete: () => collegesService.remove(c.id),
      onSuccess: () => load(false),
    });

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await collegesService.exportCsvBlob({
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'admin-colleges.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Exported colleges CSV successfully.', 'success');
    } catch (err) {
      showToast(err?.message || 'Unable to export colleges CSV.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const items = data?.items || [];
  const total = data?.total ?? 0;
  const currentPage = data?.page ?? page;
  const totalPages = data?.pages ?? 1;
  const limit = data?.limit ?? 12;
  const startIndex = total === 0 ? 0 : (currentPage - 1) * limit + 1;
  const endIndex = total === 0 ? 0 : (currentPage - 1) * limit + items.length;

  const pageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const list = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    if (start > 2) list.push('ellipsis-left');
    for (let p = start; p <= end; p += 1) list.push(p);
    if (end < totalPages - 1) list.push('ellipsis-right');
    list.push(totalPages);
    return list;
  }, [currentPage, totalPages]);

  if (loading && !data) {
    return <CollegesSkeleton />;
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
              Unable to load Colleges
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

  return (
    <div className="w-full min-w-0 space-y-5">
      {/* Header & Add College Button */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1
            id="page-title"
            tabIndex={-1}
            className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight focus:outline-none"
          >
            Colleges
          </h1>
          <p className="text-[13px] text-[#5C6B73] mt-1">
            Partner institutions enrolled in the Salesforce training programme
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingCollege(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 h-[38px] px-4 rounded-[10px] bg-[#1A6FE0] hover:bg-[#1259B8] text-white text-[13px] font-semibold shadow-[0_2px_8px_rgba(26,111,224,0.22)] transition-colors cursor-pointer shrink-0"
        >
          <Plus size={15} strokeWidth={2.2} />
          <span>Add college</span>
        </button>
      </header>

      {/* Four Dynamic Statistics Cards */}
      <CollegeStatsCards statistics={data?.statistics} />

      {/* Main White Table Card */}
      <div className="w-full min-w-0 bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] overflow-hidden">
        {/* Search, Status Filter & Export CSV Toolbar */}
        <div className="p-4 border-b border-[#EEF3F6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
            <div className="relative w-full sm:flex-1 sm:min-w-[210px] sm:max-w-[280px]">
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
                placeholder="Search college, city..."
                aria-label="Search college name or city"
                className="w-full h-[38px] pl-9 pr-8 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] placeholder:text-[#8C9BA5] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C9BA5] hover:text-[#1B2124] cursor-pointer"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>

            <div className="w-full sm:w-[155px]">
              <select
                aria-label="Filter colleges by status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] font-medium text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
              >
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="inline-flex items-center justify-center gap-2 h-[38px] px-3.5 rounded-[10px] bg-white border border-[#DCE5EB] hover:bg-[#F4F8FA] text-[#1B2124] text-[13px] font-semibold transition-colors disabled:opacity-60 cursor-pointer shrink-0"
          >
            <Download size={14} className="text-[#4D595E]" />
            <span>{exporting ? 'Exporting…' : 'Export CSV'}</span>
          </button>
        </div>

        {/* Colleges Table */}
        <div className="w-full overflow-x-auto">
          <table className="w-full border-collapse text-left min-w-[920px]">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#E7EEF2] text-[12px] font-semibold text-[#5C6B73]">
                <th scope="col" className="py-3 px-4">College</th>
                <th scope="col" className="py-3 px-3">Location</th>
                <th scope="col" className="py-3 px-3">Manager</th>
                <th scope="col" className="py-3 px-3 text-right">Batches</th>
                <th scope="col" className="py-3 px-3 text-right">Students</th>
                <th scope="col" className="py-3 px-3 text-right">Weekly active</th>
                <th scope="col" className="py-3 px-3 text-right">Attendance</th>
                <th scope="col" className="py-3 px-3">Status</th>
                <th scope="col" className="py-3 px-4 text-right w-[120px]">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>

            <tbody className={refreshing ? 'opacity-60 transition-opacity' : ''}>
              {items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-14 px-6 text-center">
                    <div className="mx-auto w-11 h-11 rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mb-3">
                      <Building2 size={20} />
                    </div>
                    <div className="text-[14px] font-bold text-[#1B2124]">
                      No colleges found
                    </div>
                    <p className="text-[12.5px] text-[#6B7A86] mt-1">
                      {search || statusFilter
                        ? 'Try adjusting your search query or status filter.'
                        : 'Add your first partner college to get started.'}
                    </p>
                  </td>
                </tr>
              ) : (
                items.map((c) => {
                  const initial = getCollegeInitial(c.name);
                  const avatarBg = getAvatarBg(c.code || c.name || c.id);
                  const subLine = [c.campusName || c.city, c.code].filter(Boolean).join(' · ');
                  const locationText =
                    c.locationLabel || [c.city, c.state].filter(Boolean).join(', ') || c.address || '--';
                  const mgrName = c.managerName || c.coordinatorName || '--';
                  const mgrEmail = c.managerEmail || c.email || '--';
                  const batchesCount = c.batchesCount ?? c._count?.batches ?? 0;
                  const studentsCount = c.studentsCount ?? c._count?.students ?? 0;
                  const weeklyActivePct = c.weeklyActivePct ?? 0;
                  const avgAttendancePct = c.avgAttendancePct ?? 0;
                  const isActive = c.status === 'ACTIVE';

                  return (
                    <tr
                      key={c.id}
                      onClick={() => navigate(`/admin/colleges/${c.id}`)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/admin/colleges/${c.id}`);
                        }
                      }}
                      className="border-b border-[#EEF3F6] last:border-b-0 hover:bg-[#F8FBFE] transition-colors cursor-pointer focus:outline-none focus:bg-[#F0F7FF]"
                    >
                      {/* College */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3 min-w-[220px] max-w-[260px]">
                          <div
                            className={`w-8 h-8 rounded-full ${avatarBg} text-white text-[12px] font-bold flex items-center justify-center shrink-0`}
                            aria-hidden="true"
                          >
                            {initial}
                          </div>
                          <div className="min-w-0">
                            <div className="text-[13px] font-bold text-[#1B2124] leading-snug">
                              {c.name}
                            </div>
                            <div className="text-[11.5px] text-[#6B7A86] leading-tight mt-0.5 truncate">
                              {subLine || c.code}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Location */}
                      <td className="py-3.5 px-3 text-[12.5px] text-[#4D595E] min-w-[130px] max-w-[170px]">
                        {locationText}
                      </td>

                      {/* Manager */}
                      <td className="py-3.5 px-3 min-w-[180px]">
                        <div className="text-[12.5px] font-medium text-[#1B2124] leading-snug">
                          {mgrName}
                        </div>
                        <div className="text-[11.5px] text-[#6B7A86] leading-tight mt-0.5">
                          {mgrEmail}
                        </div>
                      </td>

                      {/* Batches */}
                      <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
                        {batchesCount}
                      </td>

                      {/* Students */}
                      <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
                        {studentsCount}
                      </td>

                      {/* Weekly active */}
                      <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
                        {weeklyActivePct}%
                      </td>

                      {/* Attendance */}
                      <td className="py-3.5 px-3 text-right whitespace-nowrap text-[13px] font-medium text-[#1B2124] tabular-nums">
                        {avgAttendancePct}%
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold leading-5 ${
                            isActive
                              ? 'bg-[#E7F8F0] text-[#059669]'
                              : 'bg-[#EEF2F5] text-[#5C6B73]'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive ? 'bg-[#10B981]' : 'bg-[#8C9BA5]'
                            }`}
                            aria-hidden="true"
                          />
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3.5 px-4 whitespace-nowrap text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            title="View college details"
                            aria-label={`View ${c.name}`}
                            onClick={() => navigate(`/admin/colleges/${c.id}`)}
                            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#5C6B73] hover:bg-[#EEF3F6] hover:text-[#1B2124] transition-colors cursor-pointer"
                          >
                            <Eye size={15} strokeWidth={1.8} />
                          </button>

                          <button
                            type="button"
                            title="Edit college"
                            aria-label={`Edit ${c.name}`}
                            onClick={() => {
                              setEditingCollege(c);
                              setModalOpen(true);
                            }}
                            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#5C6B73] hover:bg-[#EEF3F6] hover:text-[#1B2124] transition-colors cursor-pointer"
                          >
                            <SquarePen size={14} strokeWidth={1.8} />
                          </button>

                          <button
                            type="button"
                            title="Delete college"
                            aria-label={`Delete ${c.name}`}
                            onClick={() => handleDelete(c)}
                            className="w-7 h-7 rounded-[7px] flex items-center justify-center text-[#5C6B73] hover:bg-[#FEF2F2] hover:text-[#DC2626] transition-colors cursor-pointer"
                          >
                            <Trash2 size={14} strokeWidth={1.8} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-3.5 border-t border-[#EEF3F6] flex flex-col sm:flex-row items-center justify-between gap-3 bg-white">
          <div className="text-[12.5px] text-[#5C6B73]">
            Showing {startIndex}–{endIndex} of {total}
          </div>

          <nav aria-label="Colleges pagination" className="flex items-center gap-1 flex-wrap justify-center">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              aria-label="Previous page"
              className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
            >
              <ChevronLeft size={15} />
            </button>

            {pageNumbers.map((item) => {
              if (typeof item !== 'number') {
                return (
                  <span
                    key={item}
                    className="w-8 h-8 flex items-center justify-center text-[12.5px] text-[#8C9BA5] select-none"
                  >
                    …
                  </span>
                );
              }

              const isCurrent = item === currentPage;
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => setPage(item)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`w-8 h-8 rounded-[8px] text-[12.5px] font-semibold flex items-center justify-center transition-colors cursor-pointer tabular-nums ${
                    isCurrent
                      ? 'bg-[#1E88E5] text-white shadow-[0_1px_2px_rgba(30,136,229,0.28)]'
                      : 'text-[#4D595E] hover:bg-[#F4F8FA]'
                  }`}
                >
                  {item}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              aria-label="Next page"
              className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
            >
              <ChevronRight size={15} />
            </button>
          </nav>
        </div>
      </div>

      {/* Add / Edit College Modal */}
      <CollegeFormModal
        open={modalOpen}
        college={editingCollege}
        onClose={() => {
          setModalOpen(false);
          setEditingCollege(null);
        }}
        onSaved={(_saved, wasEdit) => {
          showToast(wasEdit ? 'College updated.' : 'College created.');
          load(false);
        }}
      />
    </div>
  );
}
