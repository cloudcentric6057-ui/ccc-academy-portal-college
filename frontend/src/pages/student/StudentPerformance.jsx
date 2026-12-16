import React, { useCallback, useEffect, useState } from 'react';
import { performanceService } from '../../services/performance/performanceService.js';
import { useToast } from '../../context/ToastContext.jsx';
import Card from '../../components/common/Card.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import Icon from '../../components/common/Icon.jsx';
import { SkeletonCards } from '../../components/common/Skeleton.jsx';
import { btnClass } from '../../utils/uiClasses.js';
import PerformanceHeader from '../../components/student-performance/PerformanceHeader.jsx';
import PerformanceStats from '../../components/student-performance/PerformanceStats.jsx';
import WeeklySandboxLogins from '../../components/student-performance/WeeklySandboxLogins.jsx';
import BatchAverageComparison from '../../components/student-performance/BatchAverageComparison.jsx';
import SandboxLoginHeatmap from '../../components/student-performance/SandboxLoginHeatmap.jsx';
import TrailheadPointsTrend from '../../components/student-performance/TrailheadPointsTrend.jsx';
import RecentTrailheadBadges from '../../components/student-performance/RecentTrailheadBadges.jsx';
import SalesforceVerificationBanner, { SalesforceLockedCard } from '../../components/common/SalesforceVerificationBanner.jsx';
import { isSfVerified, normalizeSfConnection } from '../../utils/salesforceVerification.js';

export default function StudentPerformance() {
  const showToast = useToast();
  const [perf, setPerf] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (forceRefresh = false) => {
    if (forceRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const res = await performanceService.getStudentPerformance(forceRefresh);
      setPerf(res);
      if (forceRefresh) {
        showToast('Performance data refreshed.');
      }
    } catch (e) {
      const msg = e?.message || 'Unable to load student performance metrics.';
      if (forceRefresh) {
        showToast(msg, 'error');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [showToast]);

  useEffect(() => {
    load(false);
  }, [load]);

  if (loading) {
    return (
      <div className="w-full space-y-5">
        <PerformanceHeader />
        <SkeletonCards count={5} />
      </div>
    );
  }

  if (error || !perf) {
    return (
      <div className="w-full space-y-5">
        <PerformanceHeader />
        <Card>
          <EmptyState
            icon="alert"
            title="Unable to load Performance"
            msg={error || 'Could not retrieve your performance data right now.'}
          />
          <div className="text-center pb-2">
            <button type="button" className={btnClass('primary')} onClick={() => load(false)}>
              <Icon name="refresh" size={16} /> Retry
            </button>
          </div>
        </Card>
      </div>
    );
  }

  const firstName = perf.student?.firstName || 'You';
  const sfConn = normalizeSfConnection(perf.salesforceConnection);
  const verified =
    perf.verified !== undefined
      ? Boolean(perf.verified)
      : perf.salesforceConnection
        ? isSfVerified(perf.salesforceConnection)
        : true;

  const comparisonItems = Array.isArray(perf.batchComparison?.items)
    ? perf.batchComparison.items
    : [
        {
          id: 'trailheadPoints',
          label: 'Trailhead points',
          student: perf.batchComparison?.trailheadPoints?.student ?? null,
          batchAvg: perf.batchComparison?.trailheadPoints?.batchAvg ?? null,
        },
        {
          id: 'sandboxLogins30d',
          label: 'Sandbox logins (30d)',
          student: perf.batchComparison?.sandboxLogins30d?.student ?? null,
          batchAvg: perf.batchComparison?.sandboxLogins30d?.batchAvg ?? null,
        },
        {
          id: 'attendancePct',
          label: 'Attendance %',
          student: perf.batchComparison?.attendancePct?.student ?? null,
          batchAvg: perf.batchComparison?.attendancePct?.batchAvg ?? null,
          unit: '%',
        },
      ];

  return (
    <div className="w-full space-y-5">
      {/* Row 1: Header */}
      <PerformanceHeader refreshing={refreshing} onRefresh={() => load(true)} />

      {!verified && (
        <SalesforceVerificationBanner
          connection={sfConn}
          onVerified={() => load(true)}
        />
      )}

      {/* Row 2: Five Performance Statistics Cards */}
      <PerformanceStats
        sandboxLogins={perf.sandboxLogins}
        batchComparison={perf.batchComparison}
        verified={verified}
      />

      {/* Row 3: Weekly Sandbox Logins (gated on Sandbox) + You vs Batch Average */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] gap-5 items-stretch">
        {!verified ? (
          <SalesforceLockedCard
            title="Weekly Sandbox logins locked"
            connection={sfConn}
          />
        ) : (
          <WeeklySandboxLogins data={perf.sandboxLogins?.weekly} />
        )}
        <BatchAverageComparison items={comparisonItems} />
      </div>

      {/* Row 4: Sandbox Login Heatmap (gated on Sandbox) + Trailhead Points Trend (always visible) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {!verified ? (
          <SalesforceLockedCard
            title="Sandbox login heatmap locked"
            connection={sfConn}
          />
        ) : (
          <SandboxLoginHeatmap days={perf.sandboxLogins?.heatmap90Days} />
        )}
        <TrailheadPointsTrend
          data={perf.pointsTrend}
          studentName={firstName}
          trailheadConfigured={Boolean(perf.trailhead?.configured)}
        />
      </div>

      {/* Row 5: Full-Width Recent Trailhead Badges (always independent of Sandbox verification) */}
      <RecentTrailheadBadges
        trailhead={perf.trailhead}
        onRetry={() => load(true)}
      />
    </div>
  );
}
