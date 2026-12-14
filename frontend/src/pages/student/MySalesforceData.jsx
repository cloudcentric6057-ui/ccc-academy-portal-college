import React, { useEffect, useState, useCallback } from 'react';
import { dashboardService, salesforceService, authService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { SkeletonCards } from '../../components/common/Skeleton.jsx';
import { btnClass } from '../../utils/uiClasses.js';
import SalesforceDataHeader from '../../components/salesforce-data/SalesforceDataHeader.jsx';
import SalesforceStatsCards from '../../components/salesforce-data/SalesforceStatsCards.jsx';
import PracticeOrgCard from '../../components/salesforce-data/PracticeOrgCard.jsx';
import RecordsByObject from '../../components/salesforce-data/RecordsByObject.jsx';
import OrgBuildProgress from '../../components/salesforce-data/OrgBuildProgress.jsx';
import {
  INITIAL_SALESFORCE_STATS,
  INITIAL_RECORDS_BY_OBJECT,
  INITIAL_ORG_BUILD_PROGRESS,
  DEFAULT_PRACTICE_ORG,
} from '../../components/salesforce-data/salesforceDataConfig.js';

function formatRelativeSync(syncedAt) {
  if (!syncedAt) return DEFAULT_PRACTICE_ORG.lastSync;
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(syncedAt).getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin === 1) return '1 min ago';
  if (diffMin < 60) return `${diffMin} min ago`;
  const hrs = Math.round(diffMin / 60);
  return hrs === 1 ? '1 hr ago' : `${hrs} hrs ago`;
}

export default function MySalesforceData() {
  const showToast = useToast();
  const [data, setData] = useState(null);
  const [liveRecordTotals, setLiveRecordTotals] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [connectingPkce, setConnectingPkce] = useState(false);
  const [connectingApp, setConnectingApp] = useState(false);
  const [error, setError] = useState('');

  const fetchLiveRecordCounts = useCallback(async () => {
    if (typeof salesforceService.queryRecords !== 'function') return;
    const apiNames = Array.from(
      new Set([
        ...INITIAL_SALESFORCE_STATS.map((s) => s.apiName).filter(Boolean),
        ...INITIAL_RECORDS_BY_OBJECT.map((r) => r.apiName).filter(Boolean),
      ]),
    );
    const settled = await Promise.allSettled(
      apiNames.map((apiName) => salesforceService.queryRecords(apiName, { limit: 1 })),
    );
    const totals = {};
    settled.forEach((res, idx) => {
      if (res.status === 'fulfilled' && typeof res.value?.total === 'number') {
        totals[apiNames[idx]] = res.value.total;
      }
    });
    if (Object.keys(totals).length > 0) {
      setLiveRecordTotals(totals);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const dash = await dashboardService.student();
      setData(dash);
      if (dash?.salesforceSummary?.connected) {
        await fetchLiveRecordCounts();
      }
    } catch (e) {
      setError(e?.message || 'Unable to load Salesforce practice org data.');
    } finally {
      setLoading(false);
    }
  }, [fetchLiveRecordCounts]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRefreshData = async () => {
    setRefreshing(true);
    try {
      if (data?.salesforceSummary?.connected) {
        const overview = await salesforceService.sync();
        setData((prev) =>
          prev
            ? {
                ...prev,
                salesforceSummary: {
                  ...prev.salesforceSummary,
                  connected: true,
                  source: overview.source,
                  syncStatus: overview.syncStatus,
                  syncedAt: overview.syncedAt,
                  counts: overview.counts,
                },
              }
            : prev,
        );
        await fetchLiveRecordCounts();
        showToast('Salesforce practice org data refreshed.');
      } else {
        const dash = await dashboardService.student();
        setData(dash);
        if (dash?.salesforceSummary?.connected) {
          await fetchLiveRecordCounts();
          showToast('Salesforce practice org data refreshed.');
        } else {
          showToast('Practice org status checked. Connect via OAuth PKCE to sync live data.');
        }
      }
    } catch (e) {
      showToast(e?.message || 'Unable to refresh Salesforce data.', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  const student = data?.student;
  const salesforceSummary = data?.salesforceSummary;
  const sandbox = student?.assignedSandbox;
  const instanceUrl = sandbox?.instanceUrl || '';

  const handleOpenPracticeOrg = () => {
    if (!instanceUrl) {
      showToast('No Salesforce practice org URL is linked to your account yet.', 'error');
      return;
    }
    window.open(instanceUrl, '_blank', 'noopener,noreferrer');
  };

  const handleConnectSandbox = async () => {
    setConnectingPkce(true);
    try {
      const res = await authService.connectStudentSandbox();
      window.location.href = res.authorizationUrl;
    } catch (e) {
      showToast(e?.message || 'Unable to start Salesforce Sandbox OAuth.', 'error');
      setConnectingPkce(false);
    }
  };

  const handleVerifySandboxApp = async () => {
    setConnectingApp(true);
    try {
      const res = await authService.connectStudentSandboxApp();
      showToast(`Connected & verified ${res.sandbox?.name || 'Sandbox'} as ${res.verifiedIdentity?.username}.`);
      await load();
    } catch (e) {
      showToast(e?.message || 'Connected App verification failed.', 'error');
    } finally {
      setConnectingApp(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full space-y-5">
        <SalesforceDataHeader refreshing onOpenPracticeOrg={() => {}} onRefreshData={() => {}} />
        <SkeletonCards count={6} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="w-full space-y-5">
        <SalesforceDataHeader onOpenPracticeOrg={handleOpenPracticeOrg} onRefreshData={load} />
        <Card>
          <EmptyState
            icon="alert"
            title="Unable to load Salesforce Data"
            msg={error || 'Verify your active enrollment and Salesforce Sandbox session.'}
          />
          <div className="text-center pb-2">
            <button type="button" className={btnClass('primary')} onClick={load}>
              <Icon name="refresh" size={16} /> Retry
            </button>
          </div>
        </Card>
      </div>
    );
  }

  const hasLiveTotals = Object.keys(liveRecordTotals).length > 0;
  const customApiNames = ['Placement_Drive__c', 'Alumni_Contact__c', 'Training_Feedback__c'];
  const liveCustomRecordsSum = customApiNames.reduce((acc, name) => acc + (liveRecordTotals[name] ?? 0), 0);
  const hasAnyCustomLive = customApiNames.some((name) => liveRecordTotals[name] !== undefined);

  const statsItems = INITIAL_SALESFORCE_STATS.map((item) => {
    if (item.id === 'customObjects') {
      return {
        ...item,
        count: hasAnyCustomLive ? liveCustomRecordsSum : item.count,
      };
    }
    return {
      ...item,
      count: hasLiveTotals && item.apiName && liveRecordTotals[item.apiName] !== undefined
        ? liveRecordTotals[item.apiName]
        : item.count,
    };
  });

  const recordsItems = INITIAL_RECORDS_BY_OBJECT.map((item) => ({
    ...item,
    count:
      hasLiveTotals && item.apiName && liveRecordTotals[item.apiName] !== undefined
        ? liveRecordTotals[item.apiName]
        : item.count,
  }));

  const orgCounts = salesforceSummary?.connected ? salesforceSummary?.counts : null;
  const buildProgressItems = INITIAL_ORG_BUILD_PROGRESS.map((card) => {
    if (!orgCounts) return card;
    if (card.id === 'flows' && typeof orgCounts.flows === 'number') {
      return { ...card, completed: Math.min(card.total, orgCounts.flows) };
    }
    if (card.id === 'permission-sets' && typeof orgCounts.permissionSets === 'number') {
      return { ...card, completed: Math.min(card.total, orgCounts.permissionSets) };
    }
    return card;
  });

  const practiceOrgStatus = salesforceSummary?.connected ? 'Synced' : 'Pending';
  const practiceOrgUsername = student?.salesforceUsername || DEFAULT_PRACTICE_ORG.username;
  const practiceOrgId = sandbox?.orgId || student?.salesforceOrganizationId || DEFAULT_PRACTICE_ORG.orgId;
  const practiceUserId = student?.salesforceUserId || DEFAULT_PRACTICE_ORG.userId;
  const practiceLastSync = salesforceSummary?.syncedAt
    ? formatRelativeSync(salesforceSummary.syncedAt)
    : DEFAULT_PRACTICE_ORG.lastSync;

  return (
    <div className="w-full space-y-5">
      {/* Row 1: Page Header */}
      <SalesforceDataHeader
        instanceUrl={instanceUrl}
        refreshing={refreshing}
        onOpenPracticeOrg={handleOpenPracticeOrg}
        onRefreshData={handleRefreshData}
      />

      {/* Preserved Sandbox OAuth PKCE Verification Banner when disconnected */}
      {!salesforceSummary?.connected && (
        <div className="rounded-[14px] border border-[#f5d089] bg-[#fff9eb] px-5 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3">
            <Icon name="alert" size={20} className="text-[#946200] mt-0.5" />
            <div>
              <div className="text-[14px] font-bold text-[#7d5200]">
                Live Salesforce Practice Org Verification Pending
              </div>
              <p className="text-[13px] text-[#7d5200] mt-0.5">
                {salesforceSummary?.error || 'Authenticate via Salesforce OAuth PKCE to connect and sync your live practice org records.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              className={btnClass('secondary', { sm: true, loading: connectingApp })}
              disabled={connectingApp || connectingPkce}
              onClick={handleVerifySandboxApp}
            >
              <Icon name="check" size={14} /> Verify Sandbox Identity
            </button>
            <button
              type="button"
              className={btnClass('primary', { sm: true, loading: connectingPkce })}
              disabled={connectingPkce || connectingApp}
              onClick={handleConnectSandbox}
            >
              <Icon name="key" size={14} /> Connect via Salesforce PKCE
            </button>
          </div>
        </div>
      )}

      {/* Row 2: Six Salesforce Statistics Cards */}
      <SalesforceStatsCards items={statsItems} />

      {/* Rows 3 & 4: Two-column Layout (33% Left / 67% Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-5 items-stretch">
        <div className="flex flex-col gap-5 min-w-0">
          <PracticeOrgCard
            status={practiceOrgStatus}
            username={practiceOrgUsername}
            orgId={practiceOrgId}
            userId={practiceUserId}
            lastSync={practiceLastSync}
          />
          <RecordsByObject items={recordsItems} />
        </div>

        <OrgBuildProgress items={buildProgressItems} />
      </div>
    </div>
  );
}
