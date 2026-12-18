import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAdminStudents } from '../../hooks/useAdminStudents.js';
import { adminStudentsService } from '../../services/adminStudentsService.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import StudentsHeader from '../../components/coordinator/students/StudentsHeader.jsx';
import StudentStatsCards from '../../components/coordinator/students/StudentStatsCards.jsx';
import StudentFilters from '../../components/coordinator/students/StudentFilters.jsx';
import StudentsTable from '../../components/coordinator/students/StudentsTable.jsx';
import StudentPagination from '../../components/coordinator/students/StudentPagination.jsx';
import AddStudentModal from '../../components/coordinator/students/AddStudentModal.jsx';
import ImportStudentsModal from '../../components/coordinator/students/ImportStudentsModal.jsx';
import SalesforceSyncModal from '../../components/coordinator/students/SalesforceSyncModal.jsx';
import StudentDetailsModal from '../../components/coordinator/students/StudentDetailsModal.jsx';

function AdminStudentsSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Students">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-[96px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        ))}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,380px)_minmax(0,380px)] gap-3">
        <div className="h-[38px] rounded-[10px] bg-white border border-[#E7EEF2]" />
        <div className="h-[38px] rounded-[10px] bg-white border border-[#E7EEF2]" />
      </div>
      <div className="h-[460px] rounded-[16px] bg-white border border-[#E7EEF2]" />
    </div>
  );
}

export default function StudentsPage() {
  const showToast = useToast();
  const { confirm } = useConfirm();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    filters,
    data,
    modalOptions,
    loading,
    refreshing,
    error,
    setCollegeId,
    setBatchId,
    setSearch,
    setSalesforceCertified,
    setCertificateDownloaded,
    setProgramme,
    setPage,
    toggleSort,
    resetFilters,
    refresh,
    reload,
    reloadOptions,
  } = useAdminStudents(location.state?.preservedFilters || {});

  const [exporting, setExporting] = useState(false);
  const [syncingStudentId, setSyncingStudentId] = useState(null);
  const [togglingStudentId, setTogglingStudentId] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);

  const colleges = data?.filters?.colleges || modalOptions?.colleges || [];
  const batches = data?.filters?.batches || modalOptions?.batches || [];
  const programmes = data?.filters?.programmes || modalOptions?.programmes || [];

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

  const resolvedModalOptions = useMemo(
    () => ({
      batches,
      courses: modalOptions?.courses || [],
      trainers: modalOptions?.trainers || [],
      sandboxes: modalOptions?.sandboxes || [],
    }),
    [batches, modalOptions],
  );

  const selectedBatchObj = useMemo(
    () => batches.find((b) => b.id === filters.batchId) || null,
    [batches, filters.batchId],
  );

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.collegeId !== 'all' ||
      filters.batchId !== 'all' ||
      filters.salesforceCertified !== 'all' ||
      filters.certificateDownloaded !== 'all' ||
      filters.programme !== 'all',
  );

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await adminStudentsService.exportCsvBlob({
        collegeId: filters.collegeId,
        batchId: filters.batchId,
        search: filters.search,
        salesforceCertified: filters.salesforceCertified,
        certificateDownloaded: filters.certificateDownloaded,
        programme: filters.programme,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download =
        filters.batchId !== 'all' && selectedBatchObj?.code
          ? `students-${selectedBatchObj.code}.csv`
          : 'admin-students.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Exported student CSV successfully.', 'success');
    } catch (err) {
      showToast(err?.message || 'Unable to export student CSV.', 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteStudent = async (student) => {
    const ok = await confirm({
      title: 'Remove Student',
      message: `Are you sure you want to remove ${student.fullName} (${student.email}) from the portal?`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) return;

    try {
      await adminStudentsService.remove(student.id);
      showToast(`${student.fullName} removed successfully.`, 'success');
      refresh();
      reloadOptions();
    } catch (err) {
      showToast(err?.message || 'Unable to remove student.', 'error');
    }
  };

  const handleSyncSingleStudent = async (student) => {
    if (!student?.id || syncingStudentId) return;
    setSyncingStudentId(student.id);
    try {
      const res = await adminStudentsService.syncSalesforce({ studentIds: [student.id] });
      const outcome = res?.results?.[0];
      showToast(
        outcome?.message
          ? `${student.fullName}: ${outcome.message}`
          : `Synchronized ${student.fullName} with Salesforce.`,
        outcome?.status === 'FAILED' ? 'error' : 'success',
      );
      refresh();
    } catch (err) {
      showToast(err?.message || `Unable to sync ${student.fullName}.`, 'error');
    } finally {
      setSyncingStudentId(null);
    }
  };

  const handleToggleStudentLock = async (student) => {
    if (!student?.id || togglingStudentId) return;
    const isLocked = student.status === 'INACTIVE';
    const nextStatus = isLocked ? 'ACTIVE' : 'INACTIVE';

    const ok = await confirm({
      title: isLocked ? 'Unlock Student Access' : 'Lock Student Access',
      message: isLocked
        ? `Restore portal access for ${student.fullName} (${student.email})?`
        : `Lock portal access for ${student.fullName} (${student.email})? They will be unable to sign in until unlocked.`,
      confirmLabel: isLocked ? 'Unlock' : 'Lock',
      danger: !isLocked,
    });
    if (!ok) return;

    setTogglingStudentId(student.id);
    try {
      await adminStudentsService.update(student.id, { status: nextStatus });
      showToast(
        isLocked
          ? `${student.fullName} unlocked successfully.`
          : `${student.fullName} locked successfully.`,
        'success',
      );
      refresh();
    } catch (err) {
      showToast(err?.message || 'Unable to update student access status.', 'error');
    } finally {
      setTogglingStudentId(null);
    }
  };

  if (loading && !data) {
    return <AdminStudentsSkeleton />;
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
              Unable to load Students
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
    <div className="w-full min-w-0 space-y-5">
      {/* Page Header & Action Buttons */}
      <StudentsHeader
        subtitle="All students across partner colleges — managed through Salesforce"
        syncing={syncModalOpen}
        onSyncSalesforce={() => setSyncModalOpen(true)}
        onOpenImport={() => setImportModalOpen(true)}
        onOpenAdd={() => {
          setEditingStudent(null);
          setAddModalOpen(true);
        }}
      />

      {/* Five Dynamic Statistics Cards */}
      <StudentStatsCards statistics={data?.statistics} />

      {/* College & Batch Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,380px)_minmax(0,380px)] gap-3">
        <SearchableSelect
          aria-label="Filter students by college"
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
          aria-label="Filter students by batch"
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

      {/* Main White Table Card */}
      <div className="bg-white min-w-0 rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] overflow-hidden">
        <StudentFilters
          search={filters.search}
          salesforceCertified={filters.salesforceCertified}
          certificateDownloaded={filters.certificateDownloaded}
          programme={filters.programme}
          programmes={programmes}
          exporting={exporting}
          onSearchChange={setSearch}
          onSalesforceCertifiedChange={setSalesforceCertified}
          onCertificateDownloadedChange={setCertificateDownloaded}
          onProgrammeChange={setProgramme}
          onExportCsv={handleExportCsv}
        />

        <StudentsTable
          items={items}
          loading={refreshing}
          syncingStudentId={syncingStudentId}
          togglingStudentId={togglingStudentId}
          sortBy={filters.sortBy}
          sortOrder={filters.sortOrder}
          hasActiveFilters={hasActiveFilters}
          onSort={toggleSort}
          onSelectStudent={(st) =>
            navigate(`/admin/students/${st.id}`, {
              state: { backTo: '/admin/students', filters },
            })
          }
          onSyncStudent={handleSyncSingleStudent}
          onEditStudent={(st) => {
            setEditingStudent(st);
            setAddModalOpen(true);
          }}
          onToggleLock={handleToggleStudentLock}
          onResetFilters={resetFilters}
        />

        <StudentPagination
          pagination={pagination}
          onPageChange={setPage}
        />
      </div>

      {/* Add / Edit Student Modal */}
      <AddStudentModal
        open={addModalOpen}
        student={editingStudent}
        options={resolvedModalOptions}
        defaultBatchId={filters.batchId !== 'all' ? filters.batchId : ''}
        service={adminStudentsService}
        onClose={() => {
          setAddModalOpen(false);
          setEditingStudent(null);
        }}
        onSaved={(_saved, wasEdit) => {
          showToast(
            wasEdit ? 'Student updated successfully.' : 'Student added successfully.',
            'success',
          );
          refresh();
          reloadOptions();
        }}
      />

      {/* Import CSV Modal */}
      <ImportStudentsModal
        open={importModalOpen}
        options={resolvedModalOptions}
        defaultCollegeId={filters.collegeId}
        defaultBatchId={filters.batchId}
        service={adminStudentsService}
        onClose={() => setImportModalOpen(false)}
        onImported={(res) => {
          showToast(
            `Imported ${res.importedCount || 0} student(s).`,
            'success',
          );
          refresh();
          reloadOptions();
        }}
      />

      {/* Sync with Salesforce Modal */}
      <SalesforceSyncModal
        open={syncModalOpen}
        selectedCollegeId={filters.collegeId}
        selectedBatchId={filters.batchId}
        selectedBatchCode={selectedBatchObj?.code || ''}
        totalStudents={pagination.total}
        service={adminStudentsService}
        onClose={() => setSyncModalOpen(false)}
        onSynced={(res) => {
          showToast(
            `Salesforce sync complete: ${res.syncedCount || 0} synced, ${res.skippedCount || 0} skipped.`,
            res.failedCount > 0 && res.syncedCount === 0 ? 'error' : 'success',
          );
          refresh();
        }}
      />

      {/* Student Details Modal (when opened inline) */}
      <StudentDetailsModal
        open={Boolean(selectedStudent)}
        student={selectedStudent}
        onClose={() => setSelectedStudent(null)}
        onEdit={(st) => {
          setEditingStudent(st);
          setAddModalOpen(true);
        }}
        onDelete={handleDeleteStudent}
      />
    </div>
  );
}
