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
import SalesforceVerificationBanner from '../../components/common/SalesforceVerificationBanner.jsx';
import { isSfVerified, normalizeSfConnection } from '../../utils/salesforceVerification.js';
import {
  SALESFORCE_STAT_DEFS,
  SALESFORCE_OBJECT_DEFS,
  ORG_BUILD_CURRICULUM_ITEMS,
} from '../../components/salesforce-data/salesforceDataConfig.js';

function formatRelativeSync(syncedAt) {
  if (!syncedAt) return 'Not synced yet';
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
        ...SALESFORCE_STAT_DEFS.map((s) => s.apiName).filter(Boolean),
        ...SALESFORCE_OBJECT_DEFS.map((r) => r.apiName).filter(Boolean),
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
      if (isSfVerified(dash?.salesforceConnection || dash?.salesforceSummary)) {
        await fetchLiveRecordCounts();
      } else {
        setLiveRecordTotals({});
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
  const sfConn = normalizeSfConnection(data?.salesforceConnection || salesforceSummary || student);
  const verified = sfConn.verified && isSfVerified(sfConn);

  const backendItems = Array.isArray(data?.practiceOrgRecords?.items) ? data.practiceOrgRecords.items : [];
  const backendMap = {};
  for (const b of backendItems) {
    if (b?.apiName) backendMap[b.apiName] = b.count;
  }

  const resolveObjCount = (apiName) => {
    if (!verified || !apiName) return null;
    if (hasLiveTotals && liveRecordTotals[apiName] !== undefined) return liveRecordTotals[apiName];
    if (backendMap[apiName] !== undefined) return backendMap[apiName];
    return salesforceSummary?.counts ? 0 : null;
  };

  const customApiNames = ['Placement_Drive__c', 'Alumni_Contact__c', 'Training_Feedback__c'];
  const resolvedCustomCounts = customApiNames.map((n) => resolveObjCount(n)).filter((v) => v !== null);
  const liveCustomRecordsSum = resolvedCustomCounts.reduce((acc, v) => acc + Number(v || 0), 0);

  const statsItems = SALESFORCE_STAT_DEFS.map((item) => {
    if (!verified) return { ...item, count: '--' };
    if (item.id === 'customObjects') {
      return {
        ...item,
        count: resolvedCustomCounts.length > 0 ? liveCustomRecordsSum : '--',
      };
    }
    const c = resolveObjCount(item.apiName);
    return {
      ...item,
      count: c !== null ? c : '--',
    };
  });

  const recordsItems = verified
    ? SALESFORCE_OBJECT_DEFS.map((item) => ({
        ...item,
        count: resolveObjCount(item.apiName) ?? 0,
      }))
    : [];

  const orgCounts = verified ? salesforceSummary?.counts : null;
  const buildProgressItems = verified && orgCounts
    ? ORG_BUILD_CURRICULUM_ITEMS.map((card) => {
        if (card.id === 'custom-objects' && typeof orgCounts.customObjects === 'number') {
          return { ...card, completed: Math.min(card.total, orgCounts.customObjects) };
        }
        if (card.id === 'flows' && typeof orgCounts.flows === 'number') {
          return { ...card, completed: Math.min(card.total, orgCounts.flows) };
        }
        if (card.id === 'permission-sets' && typeof orgCounts.permissionSets === 'number') {
          return { ...card, completed: Math.min(card.total, orgCounts.permissionSets) };
        }
        if (card.id === 'reports' && typeof orgCounts.customTabs === 'number') {
          return { ...card, completed: Math.min(card.total, orgCounts.customTabs) };
        }
        return { ...card, completed: 0 };
      })
    : [];

  const practiceOrgStatus = sfConn.status;
  const practiceOrgStatusLabel = sfConn.statusLabel;
  const practiceOrgUsername = verified
    ? sfConn.salesforceUsername || student?.salesforceUsername || '--'
    : student?.salesforceUsername || '--';
  const practiceOrgId = verified
    ? sfConn.orgId || sandbox?.orgId || student?.salesforceOrganizationId || '--'
    : sandbox?.orgId || student?.salesforceOrganizationId || '--';
  const practiceUserId = verified
    ? sfConn.salesforceUserId || student?.salesforceUserId || '--'
    : student?.salesforceUserId || '--';
  const practiceLastSync = verified && (salesforceSummary?.syncedAt || sfConn.lastSyncedAt)
    ? formatRelativeSync(salesforceSummary?.syncedAt || sfConn.lastSyncedAt)
    : '--';

  return (
    <div className="w-full space-y-5">
      {/* Row 1: Page Header */}
      <SalesforceDataHeader
        instanceUrl={verified ? sfConn.instanceUrl || instanceUrl : ''}
        refreshing={refreshing}
        onOpenPracticeOrg={handleOpenPracticeOrg}
        onRefreshData={handleRefreshData}
      />

      {/* Sandbox OAuth PKCE Verification Banner when not verified */}
      {!verified && (
        <SalesforceVerificationBanner
          connection={sfConn}
          connectingApp={connectingApp}
          connectingPkce={connectingPkce}
          onVerifyIdentity={handleVerifySandboxApp}
          onConnectPkce={handleConnectSandbox}
        />
      )}

      {/* Row 2: Six Salesforce Statistics Cards */}
      <SalesforceStatsCards items={statsItems} verified={verified} />

      {/* Rows 3 & 4: Two-column Layout (33% Left / 67% Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-5 items-stretch">
        <div className="flex flex-col gap-5 min-w-0">
          <PracticeOrgCard
            status={practiceOrgStatus}
            statusLabel={practiceOrgStatusLabel}
            verified={verified}
            username={practiceOrgUsername}
            orgId={practiceOrgId}
            userId={practiceUserId}
            lastSync={practiceLastSync}
          />
          <RecordsByObject items={recordsItems} verified={verified} />
        </div>

        <OrgBuildProgress items={buildProgressItems} verified={verified} />
      </div>
    </div>
  );
}
