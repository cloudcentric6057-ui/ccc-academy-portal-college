import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { adminSalesforceService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import KpiCard from '../../components/common/KpiCard.jsx';
import Badge, { StatusBadge, VerificationBadge } from '../../components/common/Badge.jsx';
import Icon from '../../components/common/Icon.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import { SkeletonTable } from '../../components/common/Skeleton.jsx';
import { btnClass, GRID_4, INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

const CONNECTION_BADGE = {
  CONNECTED: ['green', 'Connected'],
  NEEDS_AUTH: ['orange', 'Needs Auth'],
  FAILED: ['red', 'Failed'],
  NOT_ASSIGNED: ['neutral', 'Not Assigned'],
};

export default function AdminSandboxMonitoringPage() {
  const showToast = useToast();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingRowId, setSyncingRowId] = useState('');

  const [search, setSearch] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [batchId, setBatchId] = useState('');
  const [trainerId, setTrainerId] = useState('');
  const [sandboxId, setSandboxId] = useState('');
  const [connectionStatus, setConnectionStatus] = useState('');
  const [loginStatus, setLoginStatus] = useState('');
  const [accountStatus, setAccountStatus] = useState('');
  const [sortBy, setSortBy] = useState('fullName');
  const [sortDir, setSortDir] = useState('ASC');
  const [page, setPage] = useState(1);

  const load = async (p = page) => {
    setLoading(true);
    try {
      const res = await adminSalesforceService.monitoring({
        search: search.trim() || undefined,
        collegeId: collegeId || undefined,
        batchId: batchId || undefined,
        trainerId: trainerId || undefined,
        sandboxId: sandboxId || undefined,
        connectionStatus: connectionStatus || undefined,
        loginStatus: loginStatus || undefined,
        accountStatus: accountStatus || undefined,
        sortBy,
        sortDir,
        page: p,
        limit: 15,
      });
      setData(res);
    } catch (e) {
      showToast(e?.message || 'Unable to load student Sandbox monitoring data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collegeId, batchId, trainerId, sandboxId, connectionStatus, loginStatus, accountStatus, sortBy, sortDir, page]);

  const handleSyncAll = async () => {
    setSyncingAll(true);
    try {
      const job = await adminSalesforceService.syncAll();
      showToast(`Background sync job queued for ${job.totalOrgs} active Sandbox(es).`);
      await load(page);
    } catch (e) {
      showToast(e?.message || 'Unable to start bulk Sandbox synchronization.', 'error');
    } finally {
      setSyncingAll(false);
    }
  };

  const handleSyncStudent = async (e, row) => {
    e.stopPropagation();
    if (!row.assignedSandboxId) {
      showToast('This student has no assigned Sandbox.', 'error');
      return;
    }
    setSyncingRowId(row.id);
    try {
      const res = await adminSalesforceService.syncStudent(row.id);
      if (res.ok) {
        showToast(`Synced ${row.assignedSandboxName} for ${row.fullName} (${res.overview?.syncStatus}).`);
      } else {
        showToast(res.error || 'Sandbox synchronization failed.', 'error');
      }
      await load(page);
    } catch (err) {
      showToast(err?.message || 'Sandbox synchronization failed.', 'error');
    } finally {
      setSyncingRowId('');
    }
  };

  const summary = data?.summary || {};
  const opts = data?.filterOptions || { colleges: [], batches: [], trainers: [], sandboxes: [] };
  const filteredBatches = collegeId ? opts.batches.filter((b) => b.collegeId === collegeId) : opts.batches;
  const filteredTrainers = collegeId ? opts.trainers.filter((t) => t.collegeId === collegeId) : opts.trainers;

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title="Student Sandbox Monitoring"
        sub="Centralized student-wise visibility across assigned Salesforce Developer Sandboxes, login states, and sync telemetry"
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <Link to="/admin/sandbox-comparison" className={btnClass('secondary')}>
              <Icon name="bars" size={16} /> Sandbox Comparison & Sync Jobs
            </Link>
            <button
              type="button"
              className={btnClass('primary', { loading: syncingAll })}
              disabled={syncingAll}
              onClick={handleSyncAll}
            >
              <Icon name="zap" size={16} /> Sync All Sandboxes
            </button>
          </div>
        }
      />

      <div className={GRID_4}>
        <KpiCard icon="users" tone="blue" label="Monitored Students" value={summary.totalStudents ?? 0} sub={`${summary.connectedCount ?? 0} sandbox connected`} />
        <KpiCard icon="check" tone="green" label="Verified SF Accounts" value={summary.verifiedCount ?? 0} sub={`${summary.unverifiedCount ?? 0} unverified`} />
        <KpiCard icon="clock" tone="orange" label="Pending / Expired" value={(summary.pendingVerificationCount ?? 0) + (summary.expiredCount ?? 0)} sub={`${summary.pendingVerificationCount ?? 0} pending · ${summary.expiredCount ?? 0} expired`} />
        <KpiCard icon="alert" tone="red" label="Revoked / Failed / Error" value={(summary.revokedCount ?? 0) + (summary.failedOrErrorCount ?? 0)} sub={`${summary.revokedCount ?? 0} revoked · ${summary.failedOrErrorCount ?? 0} failed/error`} />
      </div>

      <Card
        title={`Student-Wise Sandbox Telemetry (${data?.total ?? 0})`}
        sub="Click any student row or View Details to open that student's isolated Sandbox dashboard, objects, records, and metadata"
        flush
      >
        <div className="p-4 space-y-3 border-b border-[#edf2f5]">
          <div className="flex gap-2.5 flex-wrap items-center">
            <form
              className="flex gap-2 w-full sm:flex-1 sm:min-w-[240px]"
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                load(1);
              }}
            >
              <input
                type="search"
                className={`${INPUT_CLS} !min-h-[36px] !py-1.5 min-w-0`}
                placeholder="Search student ID, name, email, SF username, Org ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <button type="submit" className={btnClass('primary', { sm: true })}>
                <Icon name="search" size={14} /> Search
              </button>
            </form>
            <SearchableSelect
              className={`${SELECT_CLS} !w-full sm:!w-44 !min-h-[36px] !py-1.5 text-[12.5px]`}
              value={sortBy}
              searchPlaceholder="Search sort..."
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
            >
              <option value="fullName">Sort: Student Name</option>
              <option value="studentId">Sort: Student ID</option>
              <option value="collegeName">Sort: College</option>
              <option value="batchName">Sort: Batch</option>
              <option value="sandboxName">Sort: Sandbox Name</option>
              <option value="lastLoginDate">Sort: Last Login</option>
              <option value="lastSyncedAt">Sort: Last Synced</option>
            </SearchableSelect>
            <SearchableSelect
              className={`${SELECT_CLS} !w-full sm:!w-24 !min-h-[36px] !py-1.5 text-[12.5px]`}
              value={sortDir}
              onChange={(e) => {
                setSortDir(e.target.value);
                setPage(1);
              }}
            >
              <option value="ASC">ASC</option>
              <option value="DESC">DESC</option>
            </SearchableSelect>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={collegeId}
              searchPlaceholder="Search college..."
              onChange={(e) => {
                setCollegeId(e.target.value);
                setBatchId('');
                setTrainerId('');
                setPage(1);
              }}
            >
              <option value="">All Colleges</option>
              {opts.colleges.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={batchId}
              searchPlaceholder="Search batch..."
              onChange={(e) => {
                setBatchId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Batches</option>
              {filteredBatches.map((b) => (
                <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={trainerId}
              searchPlaceholder="Search trainer..."
              onChange={(e) => {
                setTrainerId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Trainers</option>
              {filteredTrainers.map((t) => (
                <option key={t.id} value={t.id}>{t.fullName}</option>
              ))}
            </SearchableSelect>
            <SearchableSelect
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={sandboxId}
              searchPlaceholder="Search sandbox..."
              onChange={(e) => {
                setSandboxId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Sandboxes</option>
              {opts.sandboxes.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </SearchableSelect>
            <select
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={connectionStatus}
              onChange={(e) => {
                setConnectionStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Connection: All</option>
              <option value="CONNECTED">Connected</option>
              <option value="NEEDS_AUTH">Needs Auth</option>
              <option value="FAILED">Failed</option>
              <option value="NOT_ASSIGNED">Not Assigned</option>
            </select>
            <select
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={loginStatus}
              onChange={(e) => {
                setLoginStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Login Status: All</option>
              <option value="VERIFIED">Verified</option>
              <option value="PENDING">Pending</option>
              <option value="INVITED">Invited</option>
            </select>
            <select
              className={`${SELECT_CLS} !min-h-[34px] !py-1 text-[12.5px]`}
              value={accountStatus}
              onChange={(e) => {
                setAccountStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Account: All</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-5">
            <SkeletonTable rows={8} cols={7} />
          </div>
        ) : !data?.items?.length ? (
          <EmptyState icon="users" title="No Students Found" msg="Try clearing your filters or assigning students to Sandboxes." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Student ID</th>
                    <th className={TH_CLS}>Student Name & Email</th>
                    <th className={TH_CLS}>College / Batch</th>
                    <th className={TH_CLS}>Trainer</th>
                    <th className={TH_CLS}>Salesforce Identity</th>
                    <th className={TH_CLS}>Assigned Sandbox & Org ID</th>
                    <th className={TH_CLS}>Connection</th>
                    <th className={TH_CLS}>Verification &amp; OAuth</th>
                    <th className={TH_CLS}>Last Metadata Sync</th>
                    <th className={TH_CLS}>Account</th>
                    <th className={TH_CLS}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => {
                    const [connTone, connLabel] = CONNECTION_BADGE[row.connectionStatus] || ['neutral', row.connectionStatus];
                    return (
                      <tr
                        key={row.id}
                        className={`${TBODY_TR_CLS} cursor-pointer hover:bg-[#f6fafe]`}
                        onClick={() => navigate(`/admin/students/${row.id}/salesforce`)}
                      >
                        <td className={`${TD_CLS} font-mono font-bold text-[#1a6fe0]`}>{row.studentId}</td>
                        <td className={TD_CLS}>
                          <div className="font-bold text-[#1b2124]">{row.fullName}</div>
                          <div className="text-[11.5px] text-[#4d595e]">{row.email}</div>
                        </td>
                        <td className={TD_CLS}>
                          <div className="font-semibold text-[12.5px]">{row.college?.name || '—'}</div>
                          <div className="text-[11.5px] text-[#4d595e]">{row.batch ? `${row.batch.name} (${row.batch.code})` : '—'}</div>
                        </td>
                        <td className={`${TD_CLS} text-[12.5px]`}>{row.trainer?.fullName || 'Unassigned'}</td>
                        <td className={TD_CLS}>
                          <div className="font-mono text-[11.5px]">{row.salesforceUsername || '—'}</div>
                          <div className="font-mono text-[11px] text-[#4d595e]">{row.salesforceUserId || 'Pending SF UID'}</div>
                        </td>
                        <td className={TD_CLS}>
                          <div className="font-semibold text-[12.5px]">{row.assignedSandboxName || 'Not Assigned'}</div>
                          <div className="font-mono text-[11px] text-[#4d595e]">{row.salesforceOrganizationId || '—'}</div>
                        </td>
                        <td className={TD_CLS}>
                          <Badge tone={connTone}>{connLabel}</Badge>
                        </td>
                        <td className={TD_CLS}>
                          <VerificationBadge
                            status={row.salesforceVerificationStatus || row.studentLoginStatus}
                            label={row.salesforceVerificationLabel}
                          />
                          <div className="text-[11px] text-[#4d595e] mt-1">
                            {row.lastVerifiedAt
                              ? `Verified ${new Date(row.lastVerifiedAt).toLocaleString()}`
                              : row.lastLoginDate
                                ? `Login ${new Date(row.lastLoginDate).toLocaleString()}`
                                : 'Not verified yet'}
                          </div>
                          {row.tokenExpiresAt ? (
                            <div className="text-[10.5px] text-[#5c6b73]">
                              Expires {new Date(row.tokenExpiresAt).toLocaleDateString()}
                            </div>
                          ) : null}
                          {row.verificationError ? (
                            <div className="text-[11px] text-[#b4232a] mt-0.5 max-w-[220px] truncate" title={row.verificationError}>
                              {row.verificationError}
                            </div>
                          ) : null}
                        </td>
                        <td className={TD_CLS}>
                          {!row.salesforceVerified ? (
                            <span className="text-[12px] text-[#8c9ba5]">Not Available (Unverified)</span>
                          ) : row.lastSyncedAt ? (
                            <>
                              <div className="text-[11.5px]">{new Date(row.lastSyncedAt).toLocaleString()}</div>
                              <Badge tone={row.lastSyncStatus === 'SUCCESS' ? 'green' : row.lastSyncStatus === 'FAILED' ? 'red' : 'orange'}>
                                {row.lastSyncStatus || 'SYNCED'}
                              </Badge>
                            </>
                          ) : (
                            <span className="text-[12px] text-[#4d595e]">Not synced</span>
                          )}
                        </td>
                        <td className={TD_CLS}>
                          <StatusBadge status={row.accountStatus} />
                        </td>
                        <td className={`${TD_CLS} whitespace-nowrap space-x-1.5`} onClick={(e) => e.stopPropagation()}>
                          <Link to={`/admin/students/${row.id}/salesforce`} className={btnClass('primary', { sm: true })}>
                            View Details
                          </Link>
                          <button
                            type="button"
                            className={btnClass('secondary', { sm: true, loading: syncingRowId === row.id })}
                            disabled={syncingRowId === row.id || !row.assignedSandboxId}
                            onClick={(e) => handleSyncStudent(e, row)}
                          >
                            Sync
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-[#edf2f5]">
              <PaginationBar
                page={data.page}
                pages={data.pages}
                total={data.total}
                limit={data.limit}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
