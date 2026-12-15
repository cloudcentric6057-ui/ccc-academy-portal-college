import React, { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useCoordinatorStudents } from '../../../hooks/useCoordinatorStudents.js';
import { coordinatorStudentService } from '../../../services/coordinatorStudentService.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { useConfirm } from '../../../context/ConfirmContext.jsx';
import StudentsHeader from './StudentsHeader.jsx';
import StudentStatsCards from './StudentStatsCards.jsx';
import BatchFilter from './BatchFilter.jsx';
import StudentFilters from './StudentFilters.jsx';
import StudentsTable from './StudentsTable.jsx';
import StudentPagination from './StudentPagination.jsx';
import AddStudentModal from './AddStudentModal.jsx';
import ImportStudentsModal from './ImportStudentsModal.jsx';
import SalesforceSyncModal from './SalesforceSyncModal.jsx';
import StudentDetailsModal from './StudentDetailsModal.jsx';

function StudentsSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Students">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-[96px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        ))}
      </div>
      <div className="h-[38px] w-[190px] rounded-[10px] bg-white border border-[#E7EEF2]" />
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
  } = useCoordinatorStudents(location.state?.preservedFilters || {});

  const [exporting, setExporting] = useState(false);
  const [syncingStudentId, setSyncingStudentId] = useState(null);
  const [togglingStudentId, setTogglingStudentId] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);

  const batches = data?.filters?.batches || modalOptions?.batches || [];
  const programmes = data?.filters?.programmes || modalOptions?.programmes || [];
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
      filters.batchId !== 'all' ||
      filters.salesforceCertified !== 'all' ||
      filters.certificateDownloaded !== 'all' ||
      filters.programme !== 'all',
  );

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const blob = await coordinatorStudentService.exportCsvBlob({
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
          : 'coordinator-students.csv';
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
      message: `Are you sure you want to remove ${student.fullName} (${student.email}) from your college portal?`,
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) return;

    try {
      await coordinatorStudentService.remove(student.id);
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
      const res = await coordinatorStudentService.syncSalesforce({ studentIds: [student.id] });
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
      await coordinatorStudentService.update(student.id, { status: nextStatus });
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
    return <StudentsSkeleton />;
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

  const collegeName = data?.college?.name || 'Your College';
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
      {/* Page Header & Action Buttons */}
      <StudentsHeader
        collegeName={collegeName}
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

      {/* Batch Filter Dropdown */}
      <BatchFilter
        batches={batches}
        value={filters.batchId}
        onChange={setBatchId}
      />

      {/* Main White Table Card */}
      <div className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] overflow-hidden">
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
            navigate(`/coordinator/students/${st.id}`, {
              state: { backTo: '/coordinator/students', filters },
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
        defaultBatchId={filters.batchId}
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
        selectedBatchId={filters.batchId}
        selectedBatchCode={selectedBatchObj?.code || ''}
        totalStudents={pagination.total}
        onClose={() => setSyncModalOpen(false)}
        onSynced={(res) => {
          showToast(
            `Salesforce sync complete: ${res.syncedCount || 0} synced, ${res.skippedCount || 0} skipped.`,
            res.failedCount > 0 && res.syncedCount === 0 ? 'error' : 'success',
          );
          refresh();
        }}
      />

      {/* Student Details Modal */}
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
