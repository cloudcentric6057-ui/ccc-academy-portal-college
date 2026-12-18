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
import { btnClass, INPUT_CLS, GRID_2, GRID_4, KV_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function TrainerDashboardPage() {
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
      const res = await dashboardService.trainer();
      setData(res);
    } catch (e) {
      setError(e?.message || 'Unable to load trainer dashboard');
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
        <PageHeader title="Trainer Dashboard" sub="Loading assigned colleges, cohorts, and student roster..." />
        <SkeletonCards count={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="w-full space-y-5">
        <PageHeader title="Trainer Dashboard" sub="Cohort overview & Sandbox assignments" />
        <Card>
          <EmptyState icon="alert" title="Unable to Load Trainer Workspace" msg={error || 'Verify your trainer assignment.'} />
        </Card>
      </div>
    );
  }

  const { trainer, assignedColleges = [], assignedBatches = [], assignedCourses = [], totalStudents = 0, students = [], recentActivity = [] } = data;
  const filteredStudents = students.filter((s) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      s.fullName?.toLowerCase().includes(term) ||
      s.studentId?.toLowerCase().includes(term) ||
      s.email?.toLowerCase().includes(term) ||
      s.batch?.code?.toLowerCase().includes(term)
    );
  });

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={`Trainer Workspace — ${trainer?.fullName || ''}`}
        sub="Monitor your assigned colleges, batches, and students' Salesforce Sandbox access."
        actions={
          <>
            <button type="button" className={btnClass('secondary')} onClick={load}>
              <Icon name="refresh" size={16} /> Refresh
            </button>
            <Link to="/admin/reports" className={btnClass('primary')}>
              <Icon name="file" size={16} /> Batch Reports
            </Link>
          </>
        }
      />

      <div className={GRID_4}>
        <KpiCard icon="college" tone="blue" label="Assigned Colleges" value={assignedColleges.length} sub="Campus scope" />
        <KpiCard icon="layers" tone="purple" label="Assigned Batches" value={assignedBatches.length} sub="Active training cohorts" />
        <KpiCard icon="users" tone="green" label="Assigned Students" value={totalStudents} sub="Scoped to your batches" />
        <KpiCard
          icon="cloud"
          tone="teal"
          label="Verified Students"
          value={students.filter((s) => s.verificationStatus === 'VERIFIED').length}
          sub="OAuth Sandbox verified"
        />
      </div>

      <div className={GRID_2}>
        <Card
          title="Trainer Profile"
          sub="Portal session & Salesforce Production identity"
          actions={
            <button
              type="button"
              className={btnClass('secondary', { sm: true, loading: connectingSf })}
              disabled={connectingSf}
              onClick={handleVerifySalesforce}
            >
              <Icon name="cloud" size={14} />{' '}
              {trainer?.salesforceUserId ? 'Re-verify SF Production' : 'Verify SF Production (OAuth)'}
            </button>
          }
        >
          <dl className={KV_CLS}>
            <dt>Trainer ID</dt>
            <dd className="font-mono text-[#1a6fe0]">{trainer?.trainerId || '—'}</dd>
            <dt>Full Name</dt>
            <dd>{trainer?.fullName || '—'}</dd>
            <dt>Email</dt>
            <dd>{trainer?.email || '—'}</dd>
            <dt>SF Prod Username</dt>
            <dd className="font-mono text-[12px]">{trainer?.salesforceUsername || trainer?.salesforceProductionUsername || '—'}</dd>
            <dt>Primary College</dt>
            <dd>{trainer?.college?.name || 'Multi-College'}</dd>
            <dt>Assigned Courses</dt>
            <dd>
              {assignedCourses.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {assignedCourses.map((c) => (
                    <Badge key={c.id} tone="blue">
                      {c.code} · {c.name}
                    </Badge>
                  ))}
                </div>
              ) : (
                '—'
              )}
            </dd>
            <dt>Last Login</dt>
            <dd className="text-[12.5px] text-[#4d595e]">
              {trainer?.lastLoginAt ? new Date(trainer.lastLoginAt).toLocaleString() : 'Active session'}
            </dd>
          </dl>
        </Card>

        <Card title="Assigned Batches & Courses" sub="Training cohorts, courses & linked Sandboxes" flush>
          {assignedBatches.length === 0 ? (
            <EmptyState icon="layers" title="No Assigned Batches" msg="Ask an administrator to assign you to a cohort." />
          ) : (
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Batch</th>
                    <th className={TH_CLS}>Course</th>
                    <th className={TH_CLS}>College</th>
                    <th className={TH_CLS}>Sandbox</th>
                    <th className={TH_CLS}>Students</th>
                  </tr>
                </thead>
                <tbody>
                  {assignedBatches.map((b) => (
                    <tr key={b.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <div className="font-bold">{b.name}</div>
                        <div className="font-mono text-[11px] text-[#4d595e]">{b.code}</div>
                      </td>
                      <td className={`${TD_CLS} text-[12.5px]`}>{b.course ? `${b.course.code} · ${b.course.name}` : '—'}</td>
                      <td className={`${TD_CLS} text-[13px]`}>{b.college?.name || '—'}</td>
                      <td className={`${TD_CLS} text-[12px]`}>{b.sandboxOrg?.name || 'Mixed'}</td>
                      <td className={`${TD_CLS} font-bold`}>{b._count?.students ?? 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <Card
        title="Assigned Students"
        sub="Students under your training batches and their Sandbox verification status"
        actions={
          <input
            type="search"
            className={`${INPUT_CLS} !w-full sm:!w-64 !min-h-[34px] !py-1.5 text-[13px]`}
            placeholder="Search students..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        }
        flush
      >
        {filteredStudents.length === 0 ? (
          <EmptyState icon="users" title="No Students Found" msg="No assigned students match your search." />
        ) : (
          <div className="overflow-x-auto">
            <table className={TABLE_CLS}>
              <thead>
                <tr>
                  <th className={TH_CLS}>Student</th>
                  <th className={TH_CLS}>College & Batch</th>
                  <th className={TH_CLS}>Assigned Sandbox</th>
                  <th className={TH_CLS}>Verification</th>
                  <th className={TH_CLS}>Last Login</th>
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
                    <td className={`${TD_CLS} text-[13px]`}>
                      <div>{s.college?.code || '—'}</div>
                      <div className="text-[11px] text-[#4d595e]">{s.batch?.name || '—'}</div>
                    </td>
                    <td className={`${TD_CLS} text-[12.5px]`}>
                      {s.assignedSandbox?.name ? (
                        <Badge tone="blue">{s.assignedSandbox.name}</Badge>
                      ) : (
                        <span className="text-[#4d595e]">Unassigned</span>
                      )}
                    </td>
                    <td className={TD_CLS}>
                      <Badge tone={s.verificationStatus === 'VERIFIED' ? 'green' : 'orange'}>
                        {s.verificationStatus}
                      </Badge>
                    </td>
                    <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>
                      {s.loginHistory?.[0]?.createdAt ? new Date(s.loginHistory[0].createdAt).toLocaleString() : 'Never'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Recent Student Login Activity" sub="Latest Sandbox authentication events from your cohorts" flush>
        {recentActivity.length === 0 ? (
          <EmptyState icon="activity" title="No Recent Logins" msg="Student Sandbox logins will appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className={TABLE_CLS}>
              <thead>
                <tr>
                  <th className={TH_CLS}>Timestamp</th>
                  <th className={TH_CLS}>Student</th>
                  <th className={TH_CLS}>Sandbox</th>
                  <th className={TH_CLS}>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentActivity.map((act) => (
                  <tr key={act.id} className={TBODY_TR_CLS}>
                    <td className={`${TD_CLS} text-[12px]`}>{new Date(act.createdAt).toLocaleString()}</td>
                    <td className={`${TD_CLS} font-semibold`}>
                      {act.student?.fullName || '—'} ({act.student?.studentId || '—'})
                    </td>
                    <td className={`${TD_CLS} text-[12.5px]`}>{act.salesforceOrg?.name || '—'}</td>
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
