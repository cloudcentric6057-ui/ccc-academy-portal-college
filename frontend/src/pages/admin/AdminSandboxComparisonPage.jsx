import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminSalesforceService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Badge, { VerificationBadge } from '../../components/common/Badge.jsx';
import Tabs from '../../components/common/Tabs.jsx';
import Icon from '../../components/common/Icon.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import { SkeletonTable } from '../../components/common/Skeleton.jsx';
import { btnClass, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

const MODULE_FILTER_COLUMNS = {
  all: [
    ['totalObjects', 'Total Objects'],
    ['standardObjects', 'Standard'],
    ['customObjects', 'Custom'],
    ['totalFields', 'Fields'],
    ['apexClasses', 'Apex Classes'],
    ['apexTriggers', 'Triggers'],
    ['flows', 'Flows'],
    ['validationRules', 'Rules'],
    ['recordTypes', 'Record Types'],
    ['profiles', 'Profiles'],
    ['permissionSets', 'Perm Sets'],
    ['auraComponents', 'Aura'],
    ['lwcComponents', 'LWC'],
  ],
  objects: [
    ['totalObjects', 'Total Objects'],
    ['standardObjects', 'Standard'],
    ['customObjects', 'Custom'],
    ['totalFields', 'Total Fields'],
    ['recordTypes', 'Record Types'],
  ],
  apex: [
    ['apexClasses', 'Apex Classes'],
    ['apexTriggers', 'Apex Triggers'],
  ],
  automation: [
    ['flows', 'Flows'],
    ['validationRules', 'Validation Rules'],
  ],
  security: [
    ['profiles', 'Profiles'],
    ['permissionSets', 'Permission Sets'],
  ],
  ui: [
    ['customTabs', 'Custom Tabs'],
    ['auraComponents', 'Aura Components'],
    ['lwcComponents', 'LWC Components'],
  ],
};

export default function AdminSandboxComparisonPage() {
  const showToast = useToast();
  const [activeTab, setActiveTab] = useState('sandboxes');
  const [compData, setCompData] = useState({ sandboxes: [], students: [] });
  const [filterOpts, setFilterOpts] = useState({ colleges: [], batches: [], trainers: [], sandboxes: [] });
  const [jobsData, setJobsData] = useState({ jobs: [], history: [], failedApiLogs: [] });
  const [loading, setLoading] = useState(true);
  const [syncingAll, setSyncingAll] = useState(false);
  const [busyId, setBusyId] = useState('');

  const [collegeId, setCollegeId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [trainerId, setTrainerId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [sandboxId, setSandboxId] = useState('');
  const [connectionStatus, setConnectionStatus] = useState('');
  const [moduleGroup, setModuleGroup] = useState('all');

  const loadComparison = async () => {
    setLoading(true);
    try {
      const [comp, mon, jobs] = await Promise.all([
        adminSalesforceService.comparison({
          collegeId: collegeId || undefined,
          batchId: batchId || undefined,
          trainerId: trainerId || undefined,
          studentId: studentId || undefined,
          sandboxId: sandboxId || undefined,
          connectionStatus: connectionStatus || undefined,
        }),
        adminSalesforceService.monitoring({ limit: 50 }),
        adminSalesforceService.syncJobs({ sandboxId: sandboxId || undefined, studentId: studentId || undefined }),
      ]);
      setCompData(comp || { sandboxes: [], students: [] });
      if (mon?.filterOptions) setFilterOpts(mon.filterOptions);
      setJobsData(jobs || { jobs: [], history: [], failedApiLogs: [] });
    } catch (e) {
      showToast(e?.message || 'Unable to load Sandbox comparison data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadComparison();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collegeId, batchId, trainerId, studentId, sandboxId, connectionStatus]);

  const handleSyncAll = async () => {
    setSyncingAll(true);
    try {
      const job = await adminSalesforceService.syncAll(sandboxId ? [sandboxId] : undefined);
      showToast(`Queued background sync job (${job.totalOrgs} Sandbox orgs).`);
      await loadComparison();
    } catch (e) {
      showToast(e?.message || 'Failed to enqueue synchronization job.', 'error');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleSyncOneSandbox = async (sbxId, label) => {
    setBusyId(sbxId);
    try {
      const res = await adminSalesforceService.syncSandbox(sbxId);
      if (res.ok) {
        showToast(`Synced ${label} (${res.overview?.syncStatus}).`);
      } else {
        showToast(res.error || `Sync failed for ${label}`, 'error');
      }
      await loadComparison();
    } catch (e) {
      showToast(e?.message || 'Synchronization error', 'error');
    } finally {
      setBusyId('');
    }
  };

  const handleRetrySync = async (syncId) => {
    setBusyId(syncId);
    try {
      const res = await adminSalesforceService.retrySyncRun(syncId);
      if (res.ok) {
        showToast(`Retry succeeded (${res.overview?.syncStatus}).`);
      } else {
        showToast(res.error || 'Retry failed.', 'error');
      }
      await loadComparison();
    } catch (e) {
      showToast(e?.message || 'Retry failed.', 'error');
    } finally {
      setBusyId('');
    }
  };

  const cols = MODULE_FILTER_COLUMNS[moduleGroup] || MODULE_FILTER_COLUMNS.all;

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title="Sandbox Metadata Comparison & Centralized Sync"
        sub="Compare metadata inventory across Sandboxes & students, manage background sync jobs, and retry failed API runs"
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Link to="/admin/sandbox-monitoring" className={btnClass('secondary')}>
              <Icon name="users" size={16} /> Student Monitoring
            </Link>
            <button type="button" className={btnClass('secondary')} onClick={loadComparison}>
              <Icon name="refresh" size={16} /> Refresh Status
            </button>
            <button
              type="button"
              className={btnClass('primary', { loading: syncingAll })}
              disabled={syncingAll}
              onClick={handleSyncAll}
            >
              <Icon name="zap" size={16} /> {sandboxId ? 'Sync Selected Sandbox' : 'Sync All Configured Sandboxes'}
            </button>
          </div>
        }
      />

      <Card>
        <div className="space-y-3">
          <Tabs
            tabs={[
              { id: 'sandboxes', label: `Sandbox Comparison (${compData.sandboxes?.length || 0})` },
              { id: 'students', label: `Student-Wise Counts (${compData.students?.length || 0})` },
              { id: 'jobs', label: `Sync Jobs & Failures (${jobsData.jobs?.length || 0})` },
            ]}
            active={activeTab}
            onChange={setActiveTab}
          />
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={collegeId}
              searchPlaceholder="Search college..."
              onChange={(e) => {
                setCollegeId(e.target.value);
                setBatchId('');
                setTrainerId('');
              }}
            >
              <option value="">All Colleges</option>
              {filterOpts.colleges.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={batchId}
              searchPlaceholder="Search batch..."
              onChange={(e) => setBatchId(e.target.value)}
            >
              <option value="">All Batches</option>
              {filterOpts.batches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={trainerId}
              searchPlaceholder="Search trainer..."
              onChange={(e) => setTrainerId(e.target.value)}
            >
              <option value="">All Trainers</option>
              {filterOpts.trainers.map((t) => (
                <option key={t.id} value={t.id}>{t.fullName}</option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={studentId}
              searchPlaceholder="Search student..."
              onChange={(e) => setStudentId(e.target.value)}
            >
              <option value="">All Students</option>
              {(compData.students || []).map((st) => (
                <option key={st.id} value={st.id}>{st.fullName} ({st.studentId})</option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={sandboxId}
              searchPlaceholder="Search sandbox..."
              onChange={(e) => setSandboxId(e.target.value)}
            >
              <option value="">All Sandboxes</option>
              {filterOpts.sandboxes.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={connectionStatus}
              onChange={(e) => setConnectionStatus(e.target.value)}
            >
              <option value="">Connection: All</option>
              <option value="CONNECTED">Connected</option>
              <option value="NEEDS_AUTH">Needs Auth</option>
              <option value="FAILED">Failed</option>
            </SearchableSelect>
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={moduleGroup}
              searchPlaceholder="Search module..."
              onChange={(e) => setModuleGroup(e.target.value)}
            >
              <option value="all">Module: All Counts</option>
              <option value="objects">Module: Objects & Fields</option>
              <option value="apex">Module: Apex Classes & Triggers</option>
              <option value="automation">Module: Flows & Validation Rules</option>
              <option value="security">Module: Profiles & Perm Sets</option>
              <option value="ui">Module: Tabs, Aura & LWC</option>
            </SearchableSelect>
          </div>
        </div>
      </Card>

      {loading ? (
        <Card>
          <SkeletonTable rows={6} cols={8} />
        </Card>
      ) : activeTab === 'sandboxes' ? (
        <Card title="Metadata Counts Across Salesforce Sandbox Orgs" flush>
          {!compData.sandboxes?.length ? (
            <EmptyState icon="cloud" title="No Sandboxes Match Filters" msg="Adjust filters or sync your Sandbox orgs." />
          ) : (
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Sandbox Name</th>
                    <th className={TH_CLS}>Org ID</th>
                    <th className={TH_CLS}>Students</th>
                    <th className={TH_CLS}>Status</th>
                    {cols.map(([, label]) => (
                      <th key={label} className={`${TH_CLS} text-right`}>{label}</th>
                    ))}
                    <th className={TH_CLS}>Last Synced</th>
                    <th className={TH_CLS}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {compData.sandboxes.map((row) => (
                    <tr key={row.sandboxId} className={TBODY_TR_CLS}>
                      <td className={`${TD_CLS} font-bold`}>{row.sandboxName}</td>
                      <td className={`${TD_CLS} font-mono text-[11.5px]`}>{row.orgId}</td>
                      <td className={`${TD_CLS} tabular-nums`}>{row.assignedStudentCount}</td>
                      <td className={TD_CLS}>
                        <Badge tone={row.connectionStatus === 'CONNECTED' ? 'green' : row.connectionStatus === 'FAILED' ? 'red' : 'orange'}>
                          {row.connectionStatus}
                        </Badge>
                      </td>
                      {cols.map(([key]) => (
                        <td key={key} className={`${TD_CLS} text-right font-mono text-[12.5px] tabular-nums`}>
                          {row.counts?.[key] ?? 0}
                        </td>
                      ))}
                      <td className={`${TD_CLS} text-[11.5px] whitespace-nowrap`}>
                        {row.lastSyncedAt ? new Date(row.lastSyncedAt).toLocaleString() : 'Never'}
                      </td>
                      <td className={`${TD_CLS} whitespace-nowrap`}>
                        <button
                          type="button"
                          className={btnClass('secondary', { sm: true, loading: busyId === row.sandboxId })}
                          disabled={busyId === row.sandboxId}
                          onClick={() => handleSyncOneSandbox(row.sandboxId, row.sandboxName)}
                        >
                          Sync Now
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : activeTab === 'students' ? (
        <Card title="Student-Wise Sandbox Metadata Comparison" flush>
          {!compData.students?.length ? (
            <EmptyState icon="users" title="No Students Match Filters" msg="Adjust filters to compare student Sandbox metrics." />
          ) : (
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Student</th>
                    <th className={TH_CLS}>College / Batch</th>
                    <th className={TH_CLS}>Assigned Sandbox</th>
                    <th className={TH_CLS}>Status</th>
                    {cols.map(([, label]) => (
                      <th key={label} className={`${TH_CLS} text-right`}>{label}</th>
                    ))}
                    <th className={TH_CLS}>Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {compData.students.map((st) => (
                    <tr key={st.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <div className="font-bold">{st.fullName}</div>
                        <div className="font-mono text-[11px] text-[#4d595e]">{st.studentId} · {st.salesforceUsername}</div>
                      </td>
                      <td className={`${TD_CLS} text-[12px]`}>
                        {st.college?.code || '—'} · {st.batch?.code || '—'}
                      </td>
                      <td className={TD_CLS}>
                        <div className="font-semibold text-[12.5px]">{st.sandboxName}</div>
                        <div className="font-mono text-[11px] text-[#4d595e]">{st.orgId || '—'}</div>
                      </td>
                      <td className={TD_CLS}>
                        <VerificationBadge
                          status={st.salesforceVerificationStatus || st.connectionStatus}
                          label={st.salesforceVerificationLabel}
                        />
                        {st.verificationError ? (
                          <div className="text-[10.5px] text-[#b4232a] mt-0.5 max-w-[180px] truncate" title={st.verificationError}>
                            {st.verificationError}
                          </div>
                        ) : null}
                      </td>
                      {cols.map(([key]) => (
                        <td key={key} className={`${TD_CLS} text-right font-mono text-[12.5px] tabular-nums`}>
                          {st.salesforceVerified === false || !st.counts
                            ? '--'
                            : st.counts?.[key] ?? 0}
                        </td>
                      ))}
                      <td className={TD_CLS}>
                        <Link to={`/admin/students/${st.id}/salesforce`} className={btnClass('primary', { sm: true })}>
                          Open Dashboard
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <div className="space-y-5">
          <Card title="Background Batch Synchronization Jobs" flush>
            {!jobsData.jobs?.length ? (
              <EmptyState icon="clock" title="No Batch Sync Jobs Yet" msg="Click Sync All Configured Sandboxes to enqueue a background job." />
            ) : (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Job ID</th>
                      <th className={TH_CLS}>Scope</th>
                      <th className={TH_CLS}>Status</th>
                      <th className={TH_CLS}>Progress</th>
                      <th className={TH_CLS}>Created</th>
                      <th className={TH_CLS}>Completed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobsData.jobs.map((job) => (
                      <tr key={job.id} className={TBODY_TR_CLS}>
                        <td className={`${TD_CLS} font-mono text-[12px]`}>{job.id}</td>
                        <td className={TD_CLS}>{job.scope}</td>
                        <td className={TD_CLS}>
                          <Badge tone={job.status === 'SUCCESS' ? 'green' : job.status === 'FAILED' ? 'red' : job.status === 'PARTIAL' ? 'orange' : 'blue'}>
                            {job.status}
                          </Badge>
                        </td>
                        <td className={`${TD_CLS} text-[12.5px]`}>
                          {job.completedOrgs} succeeded · {job.failedOrgs} failed / {job.totalOrgs} total
                        </td>
                        <td className={`${TD_CLS} text-[12px]`}>{new Date(job.createdAt).toLocaleString()}</td>
                        <td className={`${TD_CLS} text-[12px]`}>{job.completedAt ? new Date(job.completedAt).toLocaleString() : 'Running...'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="Sandbox Synchronization History & Retries" flush>
            {!jobsData.history?.length ? (
              <EmptyState icon="clock" title="No Synchronization History" msg="Sync runs will appear here." />
            ) : (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Timestamp</th>
                      <th className={TH_CLS}>Sandbox</th>
                      <th className={TH_CLS}>Org ID</th>
                      <th className={TH_CLS}>Mode</th>
                      <th className={TH_CLS}>Status</th>
                      <th className={TH_CLS}>Summary / Error</th>
                      <th className={TH_CLS}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobsData.history.map((h) => (
                      <tr key={h.id} className={TBODY_TR_CLS}>
                        <td className={`${TD_CLS} text-[12px]`}>{new Date(h.startedAt).toLocaleString()}</td>
                        <td className={`${TD_CLS} font-semibold`}>{h.salesforceOrg?.name || 'Sandbox'}</td>
                        <td className={`${TD_CLS} font-mono text-[11.5px]`}>{h.salesforceOrganizationId}</td>
                        <td className={`${TD_CLS} font-mono text-[11.5px]`}>{h.triggerMode}</td>
                        <td className={TD_CLS}>
                          <Badge tone={h.status === 'SUCCESS' ? 'green' : h.status === 'FAILED' ? 'red' : 'orange'}>{h.status}</Badge>
                        </td>
                        <td className={`${TD_CLS} text-[12px] max-w-[320px] truncate`}>
                          {h.errorMessage || `${h.totalObjectsCount} objects · ${h.apexClassesCount} Apex · ${h.durationMs ?? 0} ms`}
                        </td>
                        <td className={TD_CLS}>
                          {(h.status === 'FAILED' || h.status === 'PARTIAL') && (
                            <button
                              type="button"
                              className={btnClass('secondary', { sm: true, loading: busyId === h.id })}
                              disabled={busyId === h.id}
                              onClick={() => handleRetrySync(h.id)}
                            >
                              Retry Sync
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {jobsData.failedApiLogs?.length > 0 && (
            <Card title="Recent Salesforce API Failures" flush>
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Timestamp</th>
                      <th className={TH_CLS}>Sandbox</th>
                      <th className={TH_CLS}>Endpoint</th>
                      <th className={TH_CLS}>HTTP</th>
                      <th className={TH_CLS}>Error Message</th>
                    </tr>
                  </thead>
                  <tbody>
                    {jobsData.failedApiLogs.map((log) => (
                      <tr key={log.id} className={TBODY_TR_CLS}>
                        <td className={`${TD_CLS} text-[12px]`}>{new Date(log.createdAt).toLocaleString()}</td>
                        <td className={TD_CLS}>{log.salesforceOrg?.name || log.salesforceOrganizationId || '—'}</td>
                        <td className={`${TD_CLS} font-mono text-[12px]`}>{log.endpoint}</td>
                        <td className={TD_CLS}><Badge tone="red">{log.statusCode || 'ERR'}</Badge></td>
                        <td className={`${TD_CLS} text-[12px] text-[#9b1c1c]`}>{log.errorMessage}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
