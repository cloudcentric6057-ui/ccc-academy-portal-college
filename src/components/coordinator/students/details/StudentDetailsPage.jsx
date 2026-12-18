import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ChevronLeft, ChevronRight, Loader2, RefreshCw, Search, ShieldAlert, X } from 'lucide-react';
import { VerificationBadge } from '../../../common/Badge.jsx';
import ModalPortal from '../../../common/ModalPortal.jsx';
import { useStudentDetails } from '../../../../hooks/useStudentDetails.js';
import { useToast } from '../../../../context/ToastContext.jsx';
import StudentProfileHeader from './StudentProfileHeader.jsx';
import StudentCertificationStatus from './StudentCertificationStatus.jsx';
import StudentStatisticsCards from './StudentStatisticsCards.jsx';
import SandboxLoginActivity from './SandboxLoginActivity.jsx';
import TrailheadPointsTrend from './TrailheadPointsTrend.jsx';
import StudentSalesforceOrg from './StudentSalesforceOrg.jsx';
import SalesforceMetadataTable from './SalesforceMetadataTable.jsx';
import StudentRecentAttendance from './StudentRecentAttendance.jsx';

function DetailsSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Student Details">
      <div className="h-[270px] rounded-[16px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-[118px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="h-[290px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        <div className="h-[290px] rounded-[16px] bg-white border border-[#E7EEF2]" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="h-[460px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        <div className="h-[460px] rounded-[16px] bg-white border border-[#E7EEF2]" />
      </div>
      <div className="h-[340px] rounded-[16px] bg-white border border-[#E7EEF2]" />
    </div>
  );
}

function MetadataDetailModal({ open, category, detail, loading, onClose }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setSearch('');
    setPage(1);
  }, [category?.moduleKey, open]);

  const rawRows = detail?.records || [];
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawRows;
    return rawRows.filter((item) => JSON.stringify(item).toLowerCase().includes(q));
  }, [rawRows, search]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const visibleRows = filteredRows.slice(startIdx, startIdx + pageSize);

  if (!open || !category) return null;

  const getPrimaryLabel = (item) =>
    item.Label ||
    item.label ||
    item.ValidationName ||
    item.MasterLabel ||
    item.Name ||
    item.DeveloperName ||
    item.name ||
    'Item';

  const getSecondaryApi = (item) =>
    item.name ||
    item.ApiName ||
    item.DeveloperName ||
    item.TableEnumOrId ||
    item.EntityDefinitionId ||
    item.SobjectType ||
    item.objectName ||
    item.Id ||
    '—';

  const getStatusOrType = (item) => {
    if (typeof item.custom === 'boolean') {
      return item.custom ? 'Custom' : 'Standard';
    }
    if (item.Status) return item.Status;
    if (typeof item.IsActive === 'boolean') return item.IsActive ? 'Active' : 'Inactive';
    if (typeof item.Active === 'boolean') return item.Active ? 'Active' : 'Inactive';
    if (item.type) return item.type;
    if (item.ProcessType) return item.ProcessType;
    if (item.ApiVersion) return `v${item.ApiVersion}`;
    return '—';
  };

  return (
    <ModalPortal onClose={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="metadata-detail-title"
        className="my-auto mx-auto bg-white rounded-[18px] border border-[#E1E8EE] shadow-xl w-full max-w-[780px] max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-[#EEF3F6] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 id="metadata-detail-title" className="text-[16px] font-bold text-[#1B2124]">
              {category.name} ({detail?.count ?? category.count ?? filteredRows.length})
            </h2>
            <p className="text-[12px] text-[#6B7A86]">{category.description}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close metadata explorer"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B7A86] hover:bg-[#F4F8FA] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
          {!loading && rawRows.length > 0 ? (
            <div className="relative w-full sm:max-w-[300px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C9BA5]" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder={`Search ${category.name.toLowerCase()}...`}
                className="w-full h-[36px] pl-8 pr-3 rounded-[9px] border border-[#DCE5EB] bg-white text-[12.5px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5]"
              />
            </div>
          ) : null}

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-[13px] text-[#5C6B73]">
              <Loader2 size={16} className="animate-spin text-[#1E88E5]" />
              <span>Loading Salesforce metadata…</span>
            </div>
          ) : filteredRows.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#6B7A86]">
              {search
                ? `No entries match "${search}".`
                : `No cached records found for ${category.name}. Click Sync with Salesforce to capture detailed metadata entries.`}
            </div>
          ) : (
            <div className="border border-[#E7EEF2] rounded-[12px] overflow-x-auto">
              <table className="w-full text-left border-collapse text-[12.5px]">
                <thead className="bg-[#F8FAFC] border-b border-[#E7EEF2]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold text-[#5C6B73] w-12">#</th>
                    <th className="py-2.5 px-3 font-semibold text-[#5C6B73]">Name / Label</th>
                    <th className="py-2.5 px-3 font-semibold text-[#5C6B73]">API Name / Object</th>
                    <th className="py-2.5 px-3 font-semibold text-[#5C6B73]">Type / Status</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((item, idx) => (
                    <tr key={item.Id || item.name || item.Name || startIdx + idx} className="border-b border-[#EEF3F6] last:border-b-0">
                      <td className="py-2.5 px-3 text-[#6B7A86] tabular-nums">{startIdx + idx + 1}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#1B2124]">
                        {getPrimaryLabel(item)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[12px] text-[#5C6B73]">
                        {getSecondaryApi(item)}
                      </td>
                      <td className="py-2.5 px-3 text-[12px] text-[#4D595E] whitespace-nowrap">
                        {getStatusOrType(item)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="px-4 sm:px-6 py-3.5 border-t border-[#EEF3F6] flex items-center justify-between gap-3 flex-wrap shrink-0">
          <div className="text-[12px] text-[#5C6B73]">
            {filteredRows.length > 0
              ? `Showing ${startIdx + 1}–${Math.min(startIdx + pageSize, filteredRows.length)} of ${filteredRows.length}`
              : '0 entries'}
          </div>
          <div className="flex items-center gap-2">
            {totalPages > 1 ? (
              <div className="flex items-center gap-1 mr-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="w-7 h-7 rounded-[7px] border border-[#DCE5EB] flex items-center justify-center text-[#4D595E] disabled:opacity-40 cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="text-[12px] font-semibold text-[#1B2124] px-1.5 tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="w-7 h-7 rounded-[7px] border border-[#DCE5EB] flex items-center justify-center text-[#4D595E] disabled:opacity-40 cursor-pointer"
                  aria-label="Next page"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[13px] font-semibold text-[#4D595E] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}

export default function StudentDetailsPage({
  studentIdOverride,
  detailsService,
  defaultBackTo = '/coordinator/students',
}) {
  const params = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const showToast = useToast();

  const studentId = studentIdOverride || params.studentId || params.id;

  const {
    profile,
    statistics,
    sandboxActivity,
    trailheadTrend,
    salesforceRecords,
    salesforceMetadata,
    attendance,
    loading,
    syncing,
    updatingCert,
    updatingCertDownload,
    loadingAllAttendance,
    error,
    notFound,
    syncWithSalesforce,
    updateCertification,
    updateCertificateStatus,
    loadAllAttendance,
    loadMetadataDetail,
    reload,
  } = useStudentDetails(studentId, detailsService);

  const [selectedMetaCat, setSelectedMetaCat] = useState(null);
  const [metaDetail, setMetaDetail] = useState(null);
  const [loadingMetaDetail, setLoadingMetaDetail] = useState(false);

  const handleBack = () => {
    const backTarget = location.state?.backTo || defaultBackTo;
    navigate(backTarget, {
      state: location.state?.filters
        ? { preservedFilters: location.state.filters }
        : undefined,
    });
  };

  const handleSync = async () => {
    try {
      const res = await syncWithSalesforce();
      showToast(res?.message || 'Student synchronized with Salesforce.', 'success');
    } catch (err) {
      showToast(err?.message || 'Unable to synchronize student with Salesforce.', 'error');
    }
  };

  const handleToggleCertification = async (nextVal) => {
    try {
      await updateCertification(nextVal);
      showToast(
        nextVal
          ? 'Marked student as Salesforce Certified.'
          : 'Updated Salesforce certification status to No.',
        'success',
      );
    } catch (err) {
      showToast(err?.message || 'Unable to update certification status.', 'error');
    }
  };

  const handleToggleCertificateDownload = async (nextVal) => {
    try {
      await updateCertificateStatus(nextVal);
      showToast(
        nextVal
          ? 'Marked completion certificate as Downloaded.'
          : 'Updated certificate downloaded status to No.',
        'success',
      );
    } catch (err) {
      showToast(err?.message || 'Unable to update certificate status.', 'error');
    }
  };

  const handleSelectMetadataCategory = async (category) => {
    setSelectedMetaCat(category);
    setMetaDetail(null);
    setLoadingMetaDetail(true);
    try {
      const detail = await loadMetadataDetail(category.moduleKey);
      setMetaDetail(detail);
    } catch {
      setMetaDetail({ records: [] });
    } finally {
      setLoadingMetaDetail(false);
    }
  };

  if (loading && !profile) {
    return <DetailsSkeleton />;
  }

  if (notFound || (error && !profile)) {
    return (
      <div className="w-full bg-white rounded-[16px] border border-[#E7EEF2] p-8 text-center max-w-[600px] mx-auto my-8">
        <div className="mx-auto w-12 h-12 rounded-full bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center mb-3">
          <AlertCircle size={22} />
        </div>
        <h1 className="text-[18px] font-bold text-[#1B2124]">
          {notFound ? 'Student Not Found' : 'Unable to Load Student Details'}
        </h1>
        <p className="text-[13px] text-[#5C6B73] mt-1">
          {error || 'This student does not exist or belongs to another college.'}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[13px] font-semibold text-[#1B2124] cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>Back to All students</span>
          </button>
          {!notFound ? (
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1E88E5] hover:bg-[#1976D2] text-white text-[13px] font-semibold cursor-pointer"
            >
              <RefreshCw size={14} />
              <span>Retry</span>
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  const sfVerified =
    profile?.student?.salesforceVerified !== false &&
    statistics?.salesforceVerified !== false &&
    salesforceRecords?.verified !== false;

  return (
    <div className="w-full space-y-5">
      {/* 1. Profile Header + Certification / Certificate Download Cards */}
      <StudentProfileHeader
        student={profile?.student}
        syncing={syncing}
        onBack={handleBack}
        onSync={handleSync}
      >
        <StudentCertificationStatus
          certificationStatus={profile?.certificationStatus}
          certificateDownloadStatus={profile?.certificateDownloadStatus}
          updatingCert={updatingCert}
          updatingCertDownload={updatingCertDownload}
          onToggleCertification={handleToggleCertification}
          onToggleCertificateDownload={handleToggleCertificateDownload}
        />
      </StudentProfileHeader>

      {!sfVerified ? (
        <div
          data-testid="coordinator-unverified-banner"
          className="rounded-[14px] border border-[#FDE68A] bg-[#FFFBEB] px-5 py-4 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <ShieldAlert size={18} className="text-[#B45309] mt-0.5 shrink-0" />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <strong className="text-[13.5px] font-bold text-[#78350F]">
                  Salesforce Sandbox Verification Required
                </strong>
                <VerificationBadge
                  status={profile?.student?.salesforceVerificationStatus || 'PENDING_VERIFICATION'}
                  label={profile?.student?.salesforceVerificationLabel}
                />
              </div>
              <p className="text-[12.5px] text-[#78350F] mt-0.5 m-0">
                This student has not verified their Salesforce Sandbox account yet. Salesforce records, org metadata, and Sandbox logins show Not Available until verification is completed. Public Trailhead achievements remain visible independently.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* 2. Six Performance Statistics Cards */}
      <StudentStatisticsCards statistics={statistics} verified={sfVerified} />

      {/* 3. Two-Column Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SandboxLoginActivity sandboxActivity={sandboxActivity} verified={sfVerified} />
        <TrailheadPointsTrend trailheadTrend={trailheadTrend} />
      </div>

      {/* 4. Two-Column Practice Org & Metadata Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <StudentSalesforceOrg
          salesforceRecords={salesforceRecords}
          verified={sfVerified}
          onOpenData={() =>
            handleSelectMetadataCategory(
              salesforceMetadata?.categories?.[0] || {
                moduleKey: 'objects:all',
                name: 'All Object List',
                description: 'REST · Describe Global (sobjects)',
                count: 0,
              },
            )
          }
        />
        <SalesforceMetadataTable
          salesforceMetadata={salesforceMetadata}
          verified={sfVerified}
          onSelectCategory={handleSelectMetadataCategory}
        />
      </div>

      {/* 5. Recent Attendance Full-Width Card */}
      <StudentRecentAttendance
        attendance={attendance}
        loadingAll={loadingAllAttendance}
        onToggleViewAll={loadAllAttendance}
      />

      {/* Metadata Explorer Detail Modal */}
      <MetadataDetailModal
        open={Boolean(selectedMetaCat)}
        category={selectedMetaCat}
        detail={metaDetail}
        loading={loadingMetaDetail}
        onClose={() => {
          setSelectedMetaCat(null);
          setMetaDetail(null);
        }}
      />
    </div>
  );
}
