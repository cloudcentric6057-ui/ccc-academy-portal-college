import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dashboardService, authService, salesforceService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import KpiCard from '../../components/common/KpiCard.jsx';
import Badge from '../../components/common/Badge.jsx';
import Icon from '../../components/common/Icon.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { SkeletonCards } from '../../components/common/Skeleton.jsx';
import { btnClass, GRID_2, GRID_3, GRID_4, KV_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function StudentDashboardPage() {
  const showToast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connectingPkce, setConnectingPkce] = useState(false);
  const [connectingApp, setConnectingApp] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const dash = await dashboardService.student();
      setData(dash);
    } catch (e) {
      setError(e?.message || 'Unable to load student workspace');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSyncLive = async () => {
    setSyncing(true);
    try {
      const overview = await salesforceService.sync();
      setData((prev) =>
        prev
          ? {
              ...prev,
              salesforceSummary: {
                connected: true,
                source: overview.source,
                syncStatus: overview.syncStatus,
                syncedAt: overview.syncedAt,
                durationMs: overview.durationMs,
                totalObjects: overview.counts.totalObjects,
                customObjectsCount: overview.counts.customObjects,
                standardObjectsCount: overview.counts.standardObjects,
                counts: overview.counts,
                failedModules: overview.failedModules,
                sampleObjects: overview.sampleObjects,
                recentSyncs: overview.recentSyncs,
                recentApiLogs: overview.recentApiLogs,
              },
            }
          : prev,
      );
      showToast(`Live Sandbox metadata synced (${overview.syncStatus}).`);
    } catch (e) {
      showToast(e?.message || 'Unable to refresh live Sandbox metadata.', 'error');
    } finally {
      setSyncing(false);
    }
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
        <PageHeader title="Student Sandbox Workspace" sub="Loading your assigned Salesforce Sandbox environment..." />
        <SkeletonCards count={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="w-full space-y-5">
        <PageHeader title="Student Sandbox Workspace" sub="Your isolated Salesforce Sandbox environment" />
        <Card>
          <EmptyState
            icon="alert"
            title="Unable to load Sandbox Dashboard"
            msg={error || 'Verify your active enrollment and Salesforce OAuth session.'}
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

  const { student, salesforceSummary } = data;
  const sandbox = student?.assignedSandbox;
  const counts = salesforceSummary?.counts || {};
  const sampleObjects = salesforceSummary?.sampleObjects || [];
  const logins = student?.loginHistory || [];
  const failedEntries = Object.entries(salesforceSummary?.failedModules || {});

  const metadataCards = [
    { label: 'Total Objects', val: counts.totalObjects ?? salesforceSummary?.totalObjects ?? '—', icon: 'database', tone: 'blue', to: '/student/objects' },
    { label: 'Standard Objects', val: counts.standardObjects ?? salesforceSummary?.standardObjectsCount ?? '—', icon: 'layers', tone: 'teal', to: '/student/objects' },
    { label: 'Custom Objects', val: counts.customObjects ?? salesforceSummary?.customObjectsCount ?? '—', icon: 'star', tone: 'purple', to: '/student/objects' },
    { label: counts.sampleObjectName ? `${counts.sampleObjectName} Fields` : 'Object Fields', val: counts.sampleObjectFields ?? '—', icon: 'bars', tone: 'green', to: `/student/objects?view=fields${counts.sampleObjectName ? `&select=${encodeURIComponent(counts.sampleObjectName)}` : ''}` },
    { label: 'Apex Classes', val: counts.apexClasses ?? '—', icon: 'code', tone: 'blue', to: '/student/metadata?tab=apex-classes' },
    { label: 'Apex Triggers', val: counts.apexTriggers ?? '—', icon: 'zap', tone: 'orange', to: '/student/metadata?tab=apex-triggers' },
    { label: 'Validation Rules', val: counts.validationRules ?? '—', icon: 'shield', tone: 'red', to: '/student/metadata?tab=validation-rules' },
    { label: 'Flows', val: counts.flows ?? '—', icon: 'activity', tone: 'green', to: '/student/metadata?tab=flows' },
    { label: 'Record Types', val: counts.recordTypes ?? '—', icon: 'sliders', tone: 'purple', to: '/student/metadata?tab=record-types' },
    { label: 'Profiles', val: counts.profiles ?? '—', icon: 'user', tone: 'teal', to: '/student/metadata?tab=profiles' },
    { label: 'Permission Sets', val: counts.permissionSets ?? '—', icon: 'key', tone: 'blue', to: '/student/metadata?tab=permission-sets' },
    { label: 'Custom Tabs', val: counts.customTabs ?? '—', icon: 'briefcase', tone: 'orange', to: '/student/metadata?tab=custom-tabs' },
    { label: 'Aura Components', val: counts.auraComponents ?? '—', icon: 'terminal', tone: 'purple', to: '/student/metadata?tab=aura' },
    { label: 'LWC Components', val: counts.lwcComponents ?? '—', icon: 'cloud', tone: 'green', to: '/student/metadata?tab=lwc' },
  ];

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={`Welcome, ${student?.fullName || 'Student'}`}
        sub={
          salesforceSummary?.connected
            ? `Synced ${salesforceSummary.source === 'LIVE' ? 'live' : 'from cache'} · Last updated ${new Date(salesforceSummary.syncedAt).toLocaleString()}`
            : 'Centralized access to your assigned Salesforce Sandbox org, live objects, records, and metadata.'
        }
        actions={
          <>
            {salesforceSummary?.connected ? (
              <button
                type="button"
                className={btnClass('secondary', { loading: syncing })}
                disabled={syncing}
                onClick={handleSyncLive}
              >
                <Icon name="refresh" size={16} /> Refresh Live Metadata
              </button>
            ) : (
              <button type="button" className={btnClass('secondary')} onClick={load}>
                <Icon name="refresh" size={16} /> Refresh Sandbox
              </button>
            )}
            <Link to="/student/objects" className={btnClass('primary')}>
              <Icon name="database" size={16} /> Open Object Explorer
            </Link>
          </>
        }
      />

      <div className={GRID_4}>
        <KpiCard
          icon="cloud"
          tone={salesforceSummary?.connected ? 'green' : 'orange'}
          label="Assigned Sandbox"
          value={sandbox?.name || 'Not Assigned'}
          sub={sandbox?.orgId ? `Org: ${sandbox.orgId}` : 'Contact Admin if missing'}
        />
        <KpiCard
          icon="database"
          tone="blue"
          label="Available Objects"
          value={salesforceSummary?.totalObjects ?? '—'}
          sub={`${salesforceSummary?.standardObjectsCount ?? 0} standard · ${salesforceSummary?.customObjectsCount ?? 0} custom`}
        />
        <KpiCard
          icon="shield"
          tone={student?.verificationStatus === 'VERIFIED' ? 'green' : 'orange'}
          label="Verification Status"
          value={student?.verificationStatus || 'PENDING'}
          sub={`Account: ${student?.status || 'ACTIVE'}`}
        />
        <KpiCard
          icon="layers"
          tone="purple"
          label="Cohort / Batch"
          value={student?.batch?.code || 'Unassigned'}
          sub={student?.batch?.name || student?.college?.name || 'No cohort linked'}
        />
      </div>

      {!salesforceSummary?.connected && (
        <div className="rounded-[12px] border border-[#f5d089] bg-[#fff9eb] px-5 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3">
            <Icon name="alert" size={20} className="text-[#946200] mt-0.5" />
            <div>
              <div className="text-[14px] font-bold text-[#7d5200]">
                {salesforceSummary?.errorCode === 'CONNECTION_EXPIRED'
                  ? 'Salesforce Connection Expired'
                  : salesforceSummary?.errorCode === 'INSUFFICIENT_PERMISSIONS'
                  ? 'Insufficient Salesforce Permissions'
                  : salesforceSummary?.errorCode === 'NOT_ASSIGNED'
                  ? 'Student Is Not Assigned to a Sandbox'
                  : salesforceSummary?.errorCode === 'IDENTITY_MISMATCH'
                  ? 'Salesforce User Identity Validation Failed'
                  : 'Live Sandbox API Connection Pending Verification'}
              </div>
              <p className="text-[13px] text-[#7d5200] mt-0.5">
                {salesforceSummary?.error || 'Authenticate via Salesforce Sandbox OAuth to verify your identity and load live Sandbox metadata.'}
              </p>
              {salesforceSummary?.correlationId && (
                <div className="text-[11px] font-mono text-[#946200] mt-1">
                  Trace ID: {salesforceSummary.correlationId} · Status: {salesforceSummary.errorCode || 'PENDING'}
                </div>
              )}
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

      {salesforceSummary?.connected && (
        <Card
          title="Live Salesforce Sandbox Metadata Summary"
          sub={`Isolated telemetry from ${sandbox?.name || 'Sandbox'} (${sandbox?.orgId || ''})`}
          actions={
            <div className="flex items-center gap-2">
              <Badge tone={salesforceSummary.source === 'LIVE' ? 'success' : 'info'}>
                {salesforceSummary.source === 'LIVE' ? 'Live API' : 'Cached'}
              </Badge>
              <Badge tone={salesforceSummary.syncStatus === 'SUCCESS' ? 'success' : 'warn'}>
                {salesforceSummary.syncStatus || 'CONNECTED'}
              </Badge>
            </div>
          }
        >
          <div className="grid gap-3.5 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7">
            {metadataCards.map((m) => (
              <Link
                key={m.label}
                to={m.to}
                className="rounded-[12px] border border-[#e7eef2] bg-[#fafcfd] px-3.5 py-3 hover:border-[#3385f0] hover:bg-[#f2f7fe] transition-colors !no-underline"
              >
                <div className="flex items-center justify-between gap-2 text-[#4d595e] text-[11.5px] font-semibold">
                  <span className="truncate">{m.label}</span>
                  <Icon name={m.icon} size={14} className="text-[#1a6fe0] flex-none" />
                </div>
                <div className="text-[22px] font-extrabold text-[#1b2124] tabular-nums mt-1">{m.val}</div>
              </Link>
            ))}
          </div>

          {failedEntries.length > 0 && (
            <div className="mt-4 rounded-[10px] border border-[#f5d089] bg-[#fff9eb] px-4 py-3 text-[12px] text-[#7d5200]">
              <b>Some metadata queries reported warnings:</b>{' '}
              {failedEntries.map(([k, v]) => `${k}: ${v}`).join(' · ')}
            </div>
          )}
        </Card>
      )}

      <div className={GRID_2}>
        <Card title="Student & Enrollment Profile" sub="Verified college, batch, trainer, and Salesforce user mapping">
          <dl className={KV_CLS}>
            <dt>Student ID</dt>
            <dd className="font-mono text-[#1a6fe0]">{student?.studentId || '—'}</dd>
            <dt>Full Name</dt>
            <dd>{student?.fullName || '—'}</dd>
            <dt>Email Address</dt>
            <dd>{student?.email || '—'}</dd>
            <dt>College</dt>
            <dd>
              {student?.college?.name ? `${student.college.name} (${student.college.code})` : '—'}
            </dd>
            <dt>Course / Dept</dt>
            <dd>{student?.course?.name || '—'}</dd>
            <dt>Batch</dt>
            <dd>{student?.batch?.name ? `${student.batch.name} (${student.batch.code})` : '—'}</dd>
            <dt>Assigned Trainer</dt>
            <dd>
              {student?.trainer?.fullName
                ? `${student.trainer.fullName} (${student.trainer.email})`
                : 'Not Assigned'}
            </dd>
            <dt>Salesforce User</dt>
            <dd className="font-mono text-[12px]">{student?.salesforceUsername || '—'}</dd>
          </dl>
        </Card>

        <Card title="Isolated Sandbox Environment" sub="Strictly scoped to your single assigned Salesforce Sandbox org">
          <dl className={KV_CLS}>
            <dt>Sandbox Name</dt>
            <dd>{sandbox?.name || '—'}</dd>
            <dt>Sandbox Type</dt>
            <dd className="font-mono">{sandbox?.sandboxType || '—'}</dd>
            <dt>Sandbox Org ID</dt>
            <dd className="font-mono text-[12px]">{sandbox?.orgId || '—'}</dd>
            <dt>Instance URL</dt>
            <dd className="font-mono text-[12px] break-all">{sandbox?.instanceUrl || '—'}</dd>
            <dt>API Version</dt>
            <dd>{sandbox?.configuration?.apiVersion || '—'}</dd>
            <dt>OAuth Session</dt>
            <dd>
              <Badge tone={salesforceSummary?.connected ? 'green' : 'orange'}>
                {salesforceSummary?.connected ? 'Connected & Verified' : 'Needs OAuth Refresh'}
              </Badge>
            </dd>
            <dt>Last Synced</dt>
            <dd>{salesforceSummary?.syncedAt ? new Date(salesforceSummary.syncedAt).toLocaleString() : '—'}</dd>
            <dt>Last Login</dt>
            <dd>{logins[0]?.createdAt ? new Date(logins[0].createdAt).toLocaleString() : 'Current Session'}</dd>
          </dl>
          <div className="mt-5 pt-4 border-t border-[#edf2f5] flex gap-2.5 flex-wrap">
            <Link to="/student/objects" className={btnClass('secondary', { sm: true })}>
              <Icon name="database" size={14} /> Explore Objects
            </Link>
            <Link to="/student/records" className={btnClass('secondary', { sm: true })}>
              <Icon name="file" size={14} /> Browse Records
            </Link>
            <Link to="/student/metadata" className={btnClass('secondary', { sm: true })}>
              <Icon name="code" size={14} /> Metadata & Apex
            </Link>
          </div>
        </Card>
      </div>

      <Card
        title="Quick Sandbox Explorer Shortcuts"
        sub="Inspect your live Sandbox schema, records, Apex code, Flows, and LWC components"
      >
        <div className={GRID_3}>
          <Link
            to="/student/objects"
            className="block rounded-[12px] border border-[#e3edf2] p-4 bg-[#fafcfd] hover:border-[#3385f0] hover:bg-[#f2f7fe] transition-colors !no-underline"
          >
            <div className="flex items-center gap-2.5 font-bold text-[#1b2124]">
              <span className="w-8 h-8 rounded-[8px] bg-[#e6f0fe] text-[#1a6fe0] grid place-items-center">
                <Icon name="database" size={16} />
              </span>
              Object Schema Explorer
            </div>
            <p className="text-[12.5px] text-[#4d595e] mt-2">
              Browse standard and custom sObjects, inspect field metadata, picklist values, relationships, and Record Types.
            </p>
          </Link>
          <Link
            to="/student/records"
            className="block rounded-[12px] border border-[#e3edf2] p-4 bg-[#fafcfd] hover:border-[#3385f0] hover:bg-[#f2f7fe] transition-colors !no-underline"
          >
            <div className="flex items-center gap-2.5 font-bold text-[#1b2124]">
              <span className="w-8 h-8 rounded-[8px] bg-[#e1f5ec] text-[#0b7a50] grid place-items-center">
                <Icon name="file" size={16} />
              </span>
              Records Explorer
            </div>
            <p className="text-[12.5px] text-[#4d595e] mt-2">
              Query live records across any queryable object in your Sandbox with search, filters, sorting, and detail view.
            </p>
          </Link>
          <Link
            to="/student/metadata"
            className="block rounded-[12px] border border-[#e3edf2] p-4 bg-[#fafcfd] hover:border-[#3385f0] hover:bg-[#f2f7fe] transition-colors !no-underline"
          >
            <div className="flex items-center gap-2.5 font-bold text-[#1b2124]">
              <span className="w-8 h-8 rounded-[8px] bg-[#efeaff] text-[#5a3fd6] grid place-items-center">
                <Icon name="code" size={16} />
              </span>
              Metadata & Dev Components
            </div>
            <p className="text-[12.5px] text-[#4d595e] mt-2">
              Inspect Apex Classes, Triggers, Flows, Validation Rules, Profiles, Permission Sets, Aura, and LWC bundles.
            </p>
          </Link>
        </div>
      </Card>

      <Card title="Sample Salesforce Objects in Your Sandbox" sub="Priority objects detected via live Describe Global" flush>
        {sampleObjects.length === 0 ? (
          <EmptyState
            icon="database"
            title="No object preview available"
            msg="Connect your Sandbox OAuth session to load live sObjects."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className={TABLE_CLS}>
              <thead>
                <tr>
                  <th className={TH_CLS}>Object Label</th>
                  <th className={TH_CLS}>API Name</th>
                  <th className={TH_CLS}>Type</th>
                </tr>
              </thead>
              <tbody>
                {sampleObjects.map((obj) => (
                  <tr key={obj.name} className={TBODY_TR_CLS}>
                    <td className={TD_CLS}>
                      <Link
                        to={`/student/objects?select=${encodeURIComponent(obj.name)}&view=fields`}
                        className="font-bold text-[#1a6fe0] hover:underline"
                      >
                        {obj.label}
                      </Link>
                    </td>
                    <td className={`${TD_CLS} font-mono text-[12px]`}>{obj.name}</td>
                    <td className={TD_CLS}>
                      <Badge tone={obj.custom ? 'purple' : 'blue'}>{obj.custom ? 'Custom' : 'Standard'}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
