import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { useCoordinatorDashboard } from '../../hooks/useCoordinatorDashboard.js';
import DashboardHeader from './DashboardHeader.jsx';
import CoordinatorStatCards from './CoordinatorStatCards.jsx';
import DailyActiveStudentsChart from './DailyActiveStudentsChart.jsx';
import WeeklyActiveStudentsChart from './WeeklyActiveStudentsChart.jsx';
import CollegeLeaderboard from './CollegeLeaderboard.jsx';
import TrailheadTrackingCard from './TrailheadTrackingCard.jsx';
import BatchesOverview from './BatchesOverview.jsx';
import UpcomingSessions from './UpcomingSessions.jsx';
import StudentsNeedingAttention from './StudentsNeedingAttention.jsx';
import CurriculumDelivery from './CurriculumDelivery.jsx';

function CoordinatorSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Coordinator Dashboard">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[104px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        ))}
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] gap-5">
        <div className="h-[340px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        <div className="h-[340px] rounded-[16px] bg-white border border-[#E7EEF2]" />
      </div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="h-[320px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        <div className="h-[320px] rounded-[16px] bg-white border border-[#E7EEF2]" />
      </div>
    </div>
  );
}

export default function CoordinatorDashboard() {
  const { data, loading, refreshing, error, refresh, reload } = useCoordinatorDashboard();

  if (loading && !data) {
    return <CoordinatorSkeleton />;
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
              Unable to load Coordinator Dashboard
            </h2>
            <p className="text-[13px] text-[#5C6B73] mt-0.5">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={reload}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1A6FE0] text-white text-[13px] font-semibold hover:bg-[#155BB8] cursor-pointer shrink-0"
        >
          <RefreshCw size={14} />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const overview = data?.overview || {};
  const studentActivity = data?.studentActivity || {};

  return (
    <div className="w-full space-y-5">
      <DashboardHeader
        coordinatorName={overview.coordinator?.fullName || 'Coordinator'}
        collegeName={overview.college?.name || 'Your College'}
        batchCount={overview.batchCount ?? 0}
        refreshing={refreshing}
        onRefresh={refresh}
      />

      <CoordinatorStatCards totals={overview.totals || {}} />

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] gap-5 items-stretch">
        <DailyActiveStudentsChart data={studentActivity.dailyActiveStudents || []} />
        <WeeklyActiveStudentsChart data={studentActivity.weeklyActiveStudents || []} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        <CollegeLeaderboard items={data?.leaderboard || []} />
        <TrailheadTrackingCard data={data?.trailhead || {}} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        <BatchesOverview items={data?.batches || []} />
        <UpcomingSessions items={data?.upcomingSessions || []} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-stretch">
        <StudentsNeedingAttention items={data?.studentsAttention || []} />
        <CurriculumDelivery items={data?.curriculumProgress || []} />
      </div>
    </div>
  );
}
