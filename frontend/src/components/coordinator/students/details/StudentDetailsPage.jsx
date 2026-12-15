import React, { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Loader2, RefreshCw, X } from 'lucide-react';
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
  if (!open || !category) return null;
  const rows = detail?.records || [];

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#0E1824]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="metadata-detail-title"
    >
      <div className="bg-white rounded-[18px] border border-[#E1E8EE] shadow-xl w-full max-w-[680px] max-h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#EEF3F6] flex items-center justify-between">
          <div>
            <h2 id="metadata-detail-title" className="text-[16px] font-bold text-[#1B2124]">
              {category.name} ({category.count ?? 0})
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

        <div className="p-5 overflow-y-auto flex-1">
          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-[13px] text-[#5C6B73]">
              <Loader2 size={16} className="animate-spin text-[#1E88E5]" />
              <span>Loading cached Salesforce metadata…</span>
            </div>
          ) : rows.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-[#6B7A86]">
              No cached records found for {category.name}. Sync the student&apos;s Sandbox org to capture detailed metadata entries.
            </div>
          ) : (
            <div className="border border-[#E7EEF2] rounded-[12px] overflow-hidden">
              <table className="w-full text-left border-collapse text-[12px]">
                <thead className="bg-[#F8FAFC] border-b border-[#E7EEF2]">
                  <tr>
                    <th className="py-2 px-3 font-semibold text-[#5C6B73]">#</th>
                    <th className="py-2 px-3 font-semibold text-[#5C6B73]">Name / Label</th>
                    <th className="py-2 px-3 font-semibold text-[#5C6B73]">API / Type</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item, idx) => (
                    <tr key={item.Id || item.name || item.Name || idx} className="border-b border-[#EEF3F6] last:border-b-0">
                      <td className="py-2 px-3 text-[#6B7A86]">{idx + 1}</td>
                      <td className="py-2 px-3 font-semibold text-[#1B2124]">
                        {item.Label || item.label || item.Name || item.ValidationName || item.name || 'Item'}
                      </td>
                      <td className="py-2 px-3 font-mono text-[#5C6B73]">
                        {item.ApiName || item.name || item.TableEnumOrId || item.SobjectType || item.Status || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="px-6 py-3.5 border-t border-[#EEF3F6] flex justify-end">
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
  );
}

export default function StudentDetailsPage({ studentIdOverride }) {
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
  } = useStudentDetails(studentId);

  const [selectedMetaCat, setSelectedMetaCat] = useState(null);
  const [metaDetail, setMetaDetail] = useState(null);
  const [loadingMetaDetail, setLoadingMetaDetail] = useState(false);

  const handleBack = () => {
    const backTarget = location.state?.backTo || '/coordinator/students';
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
        <div className="mt-5 flex items-center justify-center gap-3">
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

      {/* 2. Six Performance Statistics Cards */}
      <StudentStatisticsCards statistics={statistics} />

      {/* 3. Two-Column Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SandboxLoginActivity sandboxActivity={sandboxActivity} />
        <TrailheadPointsTrend trailheadTrend={trailheadTrend} />
      </div>

      {/* 4. Two-Column Practice Org & Metadata Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <StudentSalesforceOrg
          salesforceRecords={salesforceRecords}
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
