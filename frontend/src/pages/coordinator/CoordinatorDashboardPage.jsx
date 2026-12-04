import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { authService, dashboardService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import KpiCard from '../../components/common/KpiCard.jsx';
import Badge from '../../components/common/Badge.jsx';
import Icon from '../../components/common/Icon.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { SkeletonCards } from '../../components/common/Skeleton.jsx';
import { btnClass, GRID_2, KV_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS, INPUT_CLS } from '../../utils/uiClasses.js';

export default function CoordinatorDashboardPage() {
  const showToast = useToast();
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [connectingSf, setConnectingSf] = useState(false);
  const [error, setError] = useState('');

  const handleVerifySalesforce = async () => {
    setConnectingSf(true);
    try {
      const res = await authService.connectStaffProduction();
      window.location.href = res.authorizationUrl;
    } catch (e) {
      showToast(e?.message || 'Unable to start Salesforce Production OAuth.', 'error');
      setConnectingSf(false);
    }
  };

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await dashboardService.coordinator();
      setData(res);
    } catch (e) {
      setError(e?.message || 'Unable to load coordinator dashboard');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading) {
    return (
      <div className="w-full space-y-5">
        <PageHeader title="Coordinator Workspace" sub="Loading college metrics and cohort assignments..." />
        <SkeletonCards count={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="w-full space-y-5">
        <PageHeader title="Coordinator Workspace" sub="College-scoped oversight" />
        <Card>
          <EmptyState icon="alert" title="Unable to Load Coordinator Dashboard" msg={error || 'Verify your college coordinator scope.'} />
        </Card>
      </div>
    );
  }

  const { coordinator, college, totals = {}, courses = [], batches = [], trainers = [], students = [], assignments = [], recentActivity = [] } = data;
  const filteredStudents = students.filter((s) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      s.fullName?.toLowerCase().includes(term) ||
      s.studentId?.toLowerCase().includes(term) ||
      s.email?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={`${college?.name || 'College'} — Coordinator Portal`}
        sub={`College-scoped administration for ${coordinator?.fullName || 'Coordinator'} (${college?.code || ''})`}
        actions={
          <>
            <button type="button" className={btnClass('secondary')} onClick={load}>
              <Icon name="refresh" size={16} /> Refresh
            </button>
            <Link to="/admin/reports" className={btnClass('secondary')}>
              <Icon name="file" size={16} /> College Reports
            </Link>
            <Link to="/admin/students" className={btnClass('primary')}>
              <Icon name="users" size={16} /> Manage College Students
            </Link>
          </>
        }
      />

      <div className="grid gap-5 grid-cols-2 sm:grid-cols-3 xl:grid-cols-5">
        <KpiCard icon="users" tone="blue" label="Total Students" value={totals.totalStudents ?? 0} sub="In your college" />
        <KpiCard icon="check" tone="green" label="Active Students" value={totals.activeStudents ?? 0} sub="Enabled accounts" />
        <KpiCard icon="layers" tone="purple" label="Batches" value={totals.totalBatches ?? 0} sub="College cohorts" />
        <KpiCard icon="user" tone="teal" label="Trainers" value={totals.totalTrainers ?? 0} sub="Assigned faculty" />
        <KpiCard icon="link" tone="orange" label="Active Sandboxes" value={totals.activeAssignments ?? 0} sub="Student assignments" />
      </div>

      <div className={GRID_2}>
        <Card
          title="College & Coordinator Scope"
          sub="Strictly isolated to your assigned campus"
          actions={
            <button
              type="button"
              className={btnClass('secondary', { sm: true, loading: connectingSf })}
              disabled={connectingSf}
              onClick={handleVerifySalesforce}
            >
              <Icon name="cloud" size={14} />{' '}
              {coordinator?.salesforceUserId ? 'Re-verify SF Production' : 'Verify SF Production (OAuth)'}
            </button>
          }
        >
          <dl className={KV_CLS}>
            <dt>Coordinator</dt>
            <dd>{coordinator?.fullName || '—'}</dd>
            <dt>Coordinator ID</dt>
            <dd className="font-mono text-[#1a6fe0]">{coordinator?.coordinatorCode || coordinator?.coordinatorId || '—'}</dd>
            <dt>SF Prod User</dt>
            <dd className="font-mono text-[12px]">{coordinator?.salesforceUsername || coordinator?.salesforceProductionUsername || '—'}</dd>
            <dt>Assigned College</dt>
            <dd>
              {college?.name} ({college?.code})
            </dd>
            <dt>Courses</dt>
            <dd>{courses.length ? courses.map((c) => c.code).join(', ') : '—'}</dd>
            <dt>Campus Status</dt>
            <dd>
              <Badge tone={college?.status === 'ACTIVE' ? 'green' : 'red'}>{college?.status || 'ACTIVE'}</Badge>
            </dd>
            <dt>Last Login</dt>
            <dd className="text-[12.5px] text-[#4d595e]">
              {coordinator?.lastLoginAt ? new Date(coordinator.lastLoginAt).toLocaleString() : 'Active session'}
            </dd>
          </dl>
        </Card>

        <Card title="College Trainers" sub="Faculty assigned to your campus" flush>
          {trainers.length === 0 ? (
            <EmptyState icon="user" title="No Trainers Yet" msg="No trainers are currently assigned to this college." />
          ) : (
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Trainer</th>
                    <th className={TH_CLS}>Email</th>
                    <th className={TH_CLS}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {trainers.map((t) => (
                    <tr key={t.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <div className="font-bold">{t.fullName}</div>
                        <div className="font-mono text-[11px] text-[#4d595e]">{t.trainerId}</div>
                      </td>
                      <td className={`${TD_CLS} text-[13px]`}>{t.email}</td>
                      <td className={TD_CLS}>
                        <Badge tone={t.status === 'ACTIVE' ? 'green' : 'neutral'}>{t.status}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card title="College Batches & Sandbox Mappings" flush>
        {batches.length === 0 ? (
          <EmptyState icon="layers" title="No Batches" msg="No batches configured for this college yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className={TABLE_CLS}>
              <thead>
                <tr>
                  <th className={TH_CLS}>Batch Name</th>
                  <th className={TH_CLS}>Code</th>
                  <th className={TH_CLS}>Trainer</th>
                  <th className={TH_CLS}>Default Sandbox</th>
                  <th className={TH_CLS}>Enrolled</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id} className={TBODY_TR_CLS}>
                    <td className={`${TD_CLS} font-bold`}>{b.name}</td>
                    <td className={`${TD_CLS} font-mono text-[12px]`}>{b.code}</td>
                    <td className={`${TD_CLS} text-[13px]`}>{b.trainer?.fullName || '—'}</td>
                    <td className={`${TD_CLS} text-[12.5px]`}>{b.sandboxOrg?.name || '—'}</td>
                    <td className={`${TD_CLS} font-bold`}>{b._count?.students ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        title="College Students"
        sub={`${filteredStudents.length} students in ${college?.name || 'college'} (${assignments.length} active Sandbox links)`}
        actions={
          <input
            type="search"
            className={`${INPUT_CLS} !w-64 !min-h-[34px] !py-1.5 text-[13px]`}
            placeholder="Search college students..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        }
        flush
      >
        {filteredStudents.length === 0 ? (
          <EmptyState icon="users" title="No Students Found" msg="Try adjusting your search query." />
        ) : (
          <div className="overflow-x-auto">
            <table className={TABLE_CLS}>
              <thead>
                <tr>
                  <th className={TH_CLS}>Student</th>
                  <th className={TH_CLS}>Batch</th>
                  <th className={TH_CLS}>Trainer</th>
                  <th className={TH_CLS}>Sandbox</th>
                  <th className={TH_CLS}>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredStudents.map((s) => (
                  <tr key={s.id} className={TBODY_TR_CLS}>
                    <td className={TD_CLS}>
                      <div className="font-bold">{s.fullName}</div>
                      <div className="text-[11px] text-[#4d595e]">
                        {s.studentId} · {s.email}
                      </div>
                    </td>
                    <td className={`${TD_CLS} text-[13px]`}>{s.batch?.name || '—'}</td>
                    <td className={`${TD_CLS} text-[13px]`}>{s.trainer?.fullName || '—'}</td>
                    <td className={TD_CLS}>
                      {s.assignedSandbox?.name ? <Badge tone="blue">{s.assignedSandbox.name}</Badge> : '—'}
                    </td>
                    <td className={TD_CLS}>
                      <Badge tone={s.status === 'ACTIVE' ? 'green' : 'red'}>{s.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Recent College Login & Activity" sub={`Authentication events in ${college?.name || 'your college'}`} flush>
        {recentActivity.length === 0 ? (
          <EmptyState icon="activity" title="No Recent Activity" msg="Student and staff logins in your college will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className={TABLE_CLS}>
              <thead>
                <tr>
                  <th className={TH_CLS}>Timestamp</th>
                  <th className={TH_CLS}>User / Identifier</th>
                  <th className={TH_CLS}>Flow</th>
                  <th className={TH_CLS}>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentActivity.map((act) => (
                  <tr key={act.id} className={TBODY_TR_CLS}>
                    <td className={`${TD_CLS} text-[12px]`}>{new Date(act.createdAt).toLocaleString()}</td>
                    <td className={TD_CLS}>
                      <div className="font-semibold">{act.student?.fullName || act.identifier}</div>
                      <div className="font-mono text-[11px] text-[#4d595e]">{act.identifier}</div>
                    </td>
                    <td className={`${TD_CLS} text-[12px]`}>{act.authFlow}</td>
                    <td className={TD_CLS}>
                      <Badge tone={act.status === 'SUCCESS' ? 'green' : 'red'}>{act.status}</Badge>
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
