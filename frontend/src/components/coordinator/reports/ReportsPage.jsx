import React, { useMemo } from 'react';
import {
  Activity,
  AlertCircle,
  Award,
  Calendar,
  Database,
  Layers,
  LayoutGrid,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useCoordinatorReports } from '../../../hooks/useCoordinatorReports.js';
import { useToast } from '../../../context/ToastContext.jsx';
import SearchableSelect from '../../common/SearchableSelect.jsx';
import ReportCard from './ReportCard.jsx';

export const REPORT_CARDS = [
  {
    key: 'student_master_list',
    title: 'Student master list',
    description: 'Roster with programme, status and Salesforce user details.',
    icon: Users,
    iconBg: 'bg-[#EBF4FF]',
    iconColor: 'text-[#1E88E5]',
  },
  {
    key: 'trailhead_tracking',
    title: 'Trailhead tracking',
    description: 'Points, badges, trails, superbadges and rank for each student.',
    icon: Award,
    iconBg: 'bg-[#F3EEFE]',
    iconColor: 'text-[#7C3AED]',
  },
  {
    key: 'sandbox_login_activity',
    title: 'Sandbox login activity',
    description: 'Total, weekly and monthly Salesforce Sandbox logins with last login date and streak.',
    icon: Activity,
    iconBg: 'bg-[#E7F8F0]',
    iconColor: 'text-[#059669]',
  },
  {
    key: 'attendance_summary',
    title: 'Attendance summary',
    description: 'Present, late and absent counts with attendance percentage.',
    icon: Calendar,
    iconBg: 'bg-[#FEF6E7]',
    iconColor: 'text-[#D97706]',
  },
  {
    key: 'attendance_matrix',
    title: 'Attendance matrix (by batch)',
    description: 'One row per student, one column per completed session.',
    icon: LayoutGrid,
    iconBg: 'bg-[#E6F7FA]',
    iconColor: 'text-[#0891B2]',
    hasBatchPicker: true,
  },
  {
    key: 'session_schedule',
    title: 'Session schedule',
    description: 'All sessions with date, trainer, status and attendance %.',
    icon: Layers,
    iconBg: 'bg-[#FEECEC]',
    iconColor: 'text-[#DC2626]',
  },
  {
    key: 'salesforce_practice_org_data',
    title: 'Salesforce practice-org data',
    description: 'Lead, account, contact, opportunity, case and custom-object counts per student.',
    icon: Database,
    iconBg: 'bg-[#EBF4FF]',
    iconColor: 'text-[#1E88E5]',
  },
];

function ReportsSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Reports">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="h-[38px] w-[190px] rounded-[10px] bg-white border border-[#E7EEF2]" />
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
    batchId,
    matrixBatchId,
    data,
    loading,
    error,
    downloadingKey,
    setBatchId,
    setMatrixBatchId,
    downloadReport,
    reload,
  } = useCoordinatorReports();

  const batches = data?.batches || [];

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
    return <ReportsSkeleton />;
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
      {/* Header & Global Batch Filter */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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

        <div className="w-full sm:w-[190px] shrink-0">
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
      </header>

      {/* 3-Column Report Cards Grid */}
      <section
        aria-label="Downloadable Coordinator Reports"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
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
