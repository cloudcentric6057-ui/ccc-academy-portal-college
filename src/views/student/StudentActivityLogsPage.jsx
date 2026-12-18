import React, { useEffect, useState } from 'react';
import { dashboardService, salesforceService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Badge from '../../components/common/Badge.jsx';
import Tabs from '../../components/common/Tabs.jsx';
import Icon from '../../components/common/Icon.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import { SkeletonTable } from '../../components/common/Skeleton.jsx';
import { btnClass, INPUT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function StudentActivityLogsPage({ mode = 'sync-activity' }) {
  const showToast = useToast();
  const isApiLogs = mode === 'api-logs';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const dash = await dashboardService.student();
      setData(dash);
    } catch (e) {
      setError(e?.message || 'Unable to load activity logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setFilterType('all');
    setSearch('');
    setPage(1);
    load();
  }, [mode]);

  const handleRunSync = async () => {
    setSyncing(true);
    try {
      await salesforceService.sync();
      showToast('Sandbox metadata synced live', 'success');
      await load();
    } catch (e) {
      showToast(e?.message || 'Live metadata sync failed', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const sandbox = data?.student?.assignedSandbox;
  const syncHistory = data?.salesforceSummary?.recentSyncs || [];
  const logins = data?.student?.loginHistory || [];
  const apiLogs = data?.salesforceSummary?.recentApiLogs || [];

  const activityRows = [
    ...syncHistory.map((sh) => ({
      id: `sync-${sh.id}`,
      kind: 'sync',
      timestamp: sh.startedAt,
      event: `Metadata Sync (${sh.syncScope || 'FULL'})`,
      details: `${sh.status} · ${sh.durationMs ?? 0} ms${sh.totalObjectsCount ? ` · ${sh.totalObjectsCount} objects` : ''}`,
      tone: sh.status === 'SUCCESS' ? 'green' : 'orange',
      statusText: sh.status,
    })),
    ...logins.map((l) => ({
      id: `login-${l.id}`,
      kind: 'login',
      timestamp: l.createdAt,
      event: l.authFlow || 'Login Event',
      details: l.failureReason || l.ipAddress || l.salesforceOrg?.orgId || 'Authenticated session',
      tone: l.status === 'SUCCESS' ? 'green' : 'red',
      statusText: l.status,
    })),
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const pageSize = 15;

  const filteredActivity = activityRows.filter((row) => {
    if (filterType === 'sync' && row.kind !== 'sync') return false;
    if (filterType === 'login' && row.kind !== 'login') return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return `${row.event} ${row.details} ${row.statusText}`.toLowerCase().includes(q);
  });

  const filteredApiLogs = apiLogs.filter((log) => {
    if (filterType === 'success' && !log.success) return false;
    if (filterType === 'error' && log.success) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return `${log.httpMethod || ''} ${log.endpoint || ''} ${log.statusCode || ''} ${log.errorMessage || ''}`
      .toLowerCase()
      .includes(q);
  });

  const activeList = isApiLogs ? filteredApiLogs : filteredActivity;
  const totalPages = Math.max(1, Math.ceil(activeList.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = activeList.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={isApiLogs ? 'Recent Salesforce API Request Logs' : 'Recent Sync & Login Activity'}
        sub={
          isApiLogs
            ? `Latest REST & Tooling API calls logged for ${sandbox?.name || 'your Sandbox'}`
            : `Metadata sync runs & authentication events for ${sandbox?.name || 'your Sandbox'}`
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" className={btnClass('secondary')} onClick={load} disabled={loading || syncing}>
              <Icon name="refresh" size={16} /> Refresh
            </button>
            <button type="button" className={btnClass('primary', { loading: syncing })} onClick={handleRunSync} disabled={syncing}>
              <Icon name="zap" size={16} /> Run Live Sync
            </button>
          </div>
        }
      />

      <Card
        title={
          isApiLogs
            ? `Recent Salesforce API Request Logs (${filteredApiLogs.length})`
            : `Recent Sync & Login Activity (${filteredActivity.length})`
        }
        sub={sandbox ? `Sandbox: ${sandbox.name} (${sandbox.orgId})` : 'Assigned Salesforce Sandbox'}
        flush
      >
        <div className="p-4 flex items-center justify-between gap-3 flex-wrap border-b border-[#edf2f5]">
          <Tabs
            tabs={
              isApiLogs
                ? [
                    { id: 'all', label: `All (${apiLogs.length})` },
                    { id: 'success', label: `Succeeded (${apiLogs.filter((l) => l.success).length})` },
                    { id: 'error', label: `Errors (${apiLogs.filter((l) => !l.success).length})` },
                  ]
                : [
                    { id: 'all', label: `All (${activityRows.length})` },
                    { id: 'sync', label: `Sync Runs (${syncHistory.length})` },
                    { id: 'login', label: `Login Events (${logins.length})` },
                  ]
            }
            active={filterType}
            onChange={(next) => {
              setFilterType(next);
              setPage(1);
            }}
          />
          <input
            type="search"
            className={`${INPUT_CLS} !w-full sm:!w-72 !min-h-[36px] !py-1.5`}
            placeholder={isApiLogs ? 'Search endpoint or HTTP status...' : 'Search event or status...'}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        {loading ? (
          <div className="p-5">
            <SkeletonTable rows={6} cols={isApiLogs ? 5 : 4} />
          </div>
        ) : error ? (
          <EmptyState icon="alert" title="Unable to Load Logs" msg={error} />
        ) : pagedRows.length === 0 ? (
          <EmptyState
            icon={isApiLogs ? 'terminal' : 'clock'}
            title={isApiLogs ? 'No API Request Logs Found' : 'No Sync or Login Activity Found'}
            msg={isApiLogs ? 'Run a live sync or browse objects to record API calls.' : 'Sync metadata or sign in via OAuth to view activity.'}
          />
        ) : isApiLogs ? (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Timestamp</th>
                    <th className={TH_CLS}>Method</th>
                    <th className={TH_CLS}>Endpoint</th>
                    <th className={TH_CLS}>HTTP</th>
                    <th className={TH_CLS}>Duration</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((log) => (
                    <tr key={log.id} className={TBODY_TR_CLS}>
                      <td className={`${TD_CLS} text-[12px] whitespace-nowrap`}>{new Date(log.createdAt).toLocaleString()}</td>
                      <td className={`${TD_CLS} font-mono text-[12px] font-bold`}>{log.httpMethod || 'GET'}</td>
                      <td className={`${TD_CLS} font-mono text-[12px] max-w-[460px] truncate`} title={log.endpoint}>
                        {log.endpoint}
                      </td>
                      <td className={TD_CLS}>
                        <Badge tone={log.success ? 'green' : 'red'}>{log.statusCode || (log.success ? '200' : 'ERR')}</Badge>
                      </td>
                      <td className={`${TD_CLS} text-[12px] tabular-nums`}>{log.durationMs ?? 0} ms</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-[#edf2f5]">
              <PaginationBar
                page={safePage}
                pages={totalPages}
                total={filteredApiLogs.length}
                limit={pageSize}
                onPageChange={setPage}
              />
            </div>
          </>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Timestamp</th>
                    <th className={TH_CLS}>Event</th>
                    <th className={TH_CLS}>Details</th>
                    <th className={TH_CLS}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRows.map((row) => (
                    <tr key={row.id} className={TBODY_TR_CLS}>
                      <td className={`${TD_CLS} text-[12px] whitespace-nowrap`}>{new Date(row.timestamp).toLocaleString()}</td>
                      <td className={`${TD_CLS} text-[12.5px] font-semibold`}>{row.event}</td>
                      <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>{row.details}</td>
                      <td className={TD_CLS}>
                        <Badge tone={row.tone}>{row.statusText}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-[#edf2f5]">
              <PaginationBar
                page={safePage}
                pages={totalPages}
                total={filteredActivity.length}
                limit={pageSize}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
