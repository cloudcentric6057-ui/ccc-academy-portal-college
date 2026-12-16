import React, { useMemo } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useAdminReports } from '../../hooks/useAdminReports.js';
import { useToast } from '../../context/ToastContext.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import ReportCard from '../../components/coordinator/reports/ReportCard.jsx';
import { REPORT_CARDS } from '../../components/coordinator/reports/ReportsPage.jsx';

function AdminReportsSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Reports">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,380px)_minmax(0,380px)] gap-3">
        <div className="h-[38px] rounded-[10px] bg-white border border-[#E7EEF2]" />
        <div className="h-[38px] rounded-[10px] bg-white border border-[#E7EEF2]" />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="h-[190px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        ))}
      </div>
    </div>
  );
}

export default function ReportsPage() {
  const showToast = useToast();

  const {
    collegeId,
    batchId,
    matrixBatchId,
    data,
    loading,
    refreshing,
    error,
    downloadingKey,
    setCollegeId,
    setBatchId,
    setMatrixBatchId,
    downloadReport,
    reload,
  } = useAdminReports();

  const colleges = data?.colleges || [];
  const batches = data?.batches || [];

  const collegeOptions = useMemo(
    () => [
      { value: 'all', label: 'All colleges' },
      ...colleges.map((c) => ({
        value: c.id,
        label: c.name || c.code,
      })),
    ],
    [colleges],
  );

  const globalBatchOptions = useMemo(
    () => [
      { value: 'all', label: 'All batches' },
      ...batches.map((b) => ({
        value: b.id,
        label: b.code || b.name,
      })),
    ],
    [batches],
  );

  const matrixBatchOptions = useMemo(
    () =>
      batches.map((b) => ({
        value: b.id,
        label: b.name && b.name !== b.code ? `${b.code} · ${b.name}` : b.code,
      })),
    [batches],
  );

  const handleDownload = async (reportKey) => {
    try {
      const res = await downloadReport(reportKey);
      if (res?.fileName) {
        showToast(`Downloaded ${res.fileName}`, 'success');
      }
    } catch (err) {
      showToast(err?.message || 'Unable to download report CSV.', 'error');
    }
  };

  if (loading && !data) {
    return <AdminReportsSkeleton />;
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
              Unable to load Reports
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
      {/* Header + College & Batch Filters in same row */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1
            id="page-title"
            tabIndex={-1}
            className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight focus:outline-none"
          >
            Reports
          </h1>
          <p className="text-[13px] text-[#5C6B73] mt-1">
            Download CSV exports for review meetings and college coordinators
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
          <div className="w-full sm:w-[215px]">
            <SearchableSelect
              aria-label="Filter reports by college"
              value={collegeId}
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
          </div>

          <div className="w-full sm:w-[190px]">
            <SearchableSelect
              aria-label="Filter reports by batch"
              value={batchId}
              onChange={(valOrEvent) => {
                const next =
                  typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
                setBatchId(next || 'all');
              }}
              options={globalBatchOptions}
              placeholder="All batches"
              searchPlaceholder="Search batch..."
              className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] font-medium text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
            />
          </div>
        </div>
      </header>

      {/* 3-Column Report Cards Grid */}
      <section
        aria-label="Downloadable Admin Reports"
        className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 transition-opacity ${
          refreshing ? 'opacity-65' : ''
        }`}
      >
        {REPORT_CARDS.map((card) => (
          <ReportCard
            key={card.key}
            icon={card.icon}
            iconBg={card.iconBg}
            iconColor={card.iconColor}
            title={card.title}
            description={card.description}
            downloading={downloadingKey === card.key}
            disabled={card.hasBatchPicker && batches.length === 0}
            onDownload={() => handleDownload(card.key)}
          >
            {card.hasBatchPicker ? (
              <SearchableSelect
                aria-label="Select batch for Attendance matrix"
                value={matrixBatchId}
                onChange={(valOrEvent) => {
                  const next =
                    typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
                  setMatrixBatchId(next || '');
                }}
                options={matrixBatchOptions}
                placeholder={batches.length === 0 ? 'No batches available' : 'Select batch...'}
                searchPlaceholder="Search batch..."
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
              />
            ) : null}
          </ReportCard>
        ))}
      </section>
    </div>
  );
}
