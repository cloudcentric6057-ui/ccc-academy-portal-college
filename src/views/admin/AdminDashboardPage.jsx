import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import KpiCard from '../../components/common/KpiCard.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { Badge, LoginStatusBadge, StatusBadge } from '../../components/common/Badge.jsx';
import BarChart from '../../components/charts/BarChart.jsx';
import DonutChart from '../../components/charts/DonutChart.jsx';
import HorizontalBars from '../../components/charts/HorizontalBars.jsx';
import { Legend, CHART_COLORS } from '../../components/charts/Legend.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { dashboardService } from '../../services/portal.service.js';
import { btnClass, GRID_2, GRID_4, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    dashboardService
      .admin()
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <PageSkeleton />;
  if (error) return <EmptyState title="Could not load dashboard" msg={error} icon="alert" />;

  const t = data.totals;
  const recentInquiries = data.recentInquiries || [];

  return (
    <>
      <PageHeader
        title="Admin Dashboard"
        sub="Centralized overview across partner colleges, cohorts, and Salesforce Sandbox orgs"
        actions={
          <>
            <Link className={btnClass('secondary')} to="/admin/inquiries">
              <Icon name="mail" size={16} /> Inquiries
              {typeof t.totalInquiries === 'number' ? ` (${t.totalInquiries})` : ''}
            </Link>
            <Link className={btnClass('secondary')} to="/admin/sandboxes">
              <Icon name="cloud" size={16} /> Manage Sandboxes
            </Link>
            <Link className={btnClass('primary')} to="/admin/students">
              <Icon name="users" size={16} /> Manage Students
            </Link>
          </>
        }
      />

      <div className={GRID_4}>
        <KpiCard icon="college" label="Total Colleges" value={t.totalColleges} />
        <KpiCard
          icon="users"
          tone="purple"
          label="Total Students"
          value={t.totalStudents}
          sub={`${t.activeStudents} active · ${t.inactiveStudents} inactive`}
        />
        <KpiCard
          icon="user"
          tone="teal"
          label="Trainers & Coordinators"
          value={t.totalTrainers + t.totalCoordinators}
          sub={`${t.totalTrainers} trainers · ${t.totalCoordinators} coordinators`}
        />
        <KpiCard
          icon="cloud"
          tone="green"
          label="Salesforce Sandboxes"
          value={t.totalSandboxes}
          sub={`${t.activeSandboxes} active orgs`}
        />
      </div>

      <div className={`${GRID_4} mt-5`}>
        <KpiCard
          icon="check"
          tone="green"
          label="Verified SF Accounts"
          value={t.verifiedSalesforceStudents ?? 0}
          sub={`${t.unverifiedSalesforceStudents ?? 0} unverified`}
        />
        <KpiCard icon="users" tone="blue" label="Active Students" value={t.activeStudents} />
        <KpiCard icon="lock" tone="orange" label="Inactive Students" value={t.inactiveStudents} />
        <KpiCard icon="alert" tone="red" label="Failed Login Attempts" value={t.failedLoginCount} />
      </div>

      {data.salesforceVerificationSummary ? (
        <div className="mt-5">
          <Card
            title="Salesforce Sandbox Verification Health"
            sub="Only connected & verified student Sandboxes contribute to Salesforce analytics"
            actions={
              <Link className={btnClass('ghost', { sm: true })} to="/admin/sandbox-monitoring">
                Inspect Monitoring
              </Link>
            }
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {[
                { label: 'Verified', val: data.salesforceVerificationSummary.verifiedCount ?? 0, tone: 'green' },
                { label: 'Pending', val: data.salesforceVerificationSummary.pendingCount ?? 0, tone: 'orange' },
                { label: 'Not Connected', val: data.salesforceVerificationSummary.notConnectedCount ?? 0, tone: 'neutral' },
                { label: 'Expired', val: data.salesforceVerificationSummary.expiredCount ?? 0, tone: 'orange' },
                { label: 'Revoked', val: data.salesforceVerificationSummary.revokedCount ?? 0, tone: 'red' },
                { label: 'Failed', val: data.salesforceVerificationSummary.failedCount ?? 0, tone: 'red' },
                { label: 'Error', val: data.salesforceVerificationSummary.errorCount ?? 0, tone: 'red' },
              ].map((item) => (
                <div key={item.label} className="rounded-[12px] border border-[#e7eef2] bg-[#f8fbfd] px-3.5 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={item.tone} plain>{item.label}</Badge>
                    <span className="text-[18px] font-extrabold text-[#1b2124] tabular-nums">{item.val}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {data.trailheadSummary ? (
        <div className="mt-5">
          <Card
            title="Trailhead Learning Overview (All Students)"
            sub="Public Trailblazer metrics synced independently of Salesforce Sandbox verification"
          >
            <div className={GRID_4}>
              <KpiCard icon="users" tone="purple" label="Linked Trailhead Profiles" value={data.trailheadSummary.linkedProfilesCount ?? 0} />
              <KpiCard icon="award" tone="blue" label="Total Trailhead Points" value={(data.trailheadSummary.totalPoints ?? 0).toLocaleString()} />
              <KpiCard icon="check" tone="green" label="Total Badges Earned" value={(data.trailheadSummary.totalBadges ?? 0).toLocaleString()} />
              <KpiCard icon="zap" tone="orange" label="Total Superbadges" value={(data.trailheadSummary.totalSuperbadges ?? 0).toLocaleString()} />
            </div>
          </Card>
        </div>
      ) : null}

      <div className={`${GRID_2} mt-5`}>
        <Card
          title="Students by College"
          actions={
            <Link className={btnClass('ghost', { sm: true })} to="/admin/colleges">
              View all
            </Link>
          }
        >
          {data.studentsByCollege.length ? (
            <>
              <BarChart
                items={data.studentsByCollege.map((c, i) => ({
                  label: c.code,
                  value: c.count,
                  color: CHART_COLORS[i % CHART_COLORS.length],
                }))}
                height={240}
              />
            </>
          ) : (
            <EmptyState title="No colleges yet" msg="Add a college to see enrollment distribution." icon="college" />
          )}
        </Card>

        <Card
          title="Students by Sandbox Org"
          actions={
            <Link className={btnClass('ghost', { sm: true })} to="/admin/sandboxes">
              All Sandboxes
            </Link>
          }
        >
          {data.studentsBySandbox.length ? (
            <div className="flex items-center gap-6 flex-wrap">
              <DonutChart
                items={data.studentsBySandbox.map((s, i) => ({
                  key: s.id || `${s.name}-${i}`,
                  label: s.name,
                  value: s.count,
                  color: CHART_COLORS[i % CHART_COLORS.length],
                }))}
                center={{ value: t.totalStudents, label: 'students' }}
              />
              <Legend
                items={data.studentsBySandbox.map((s, i) => ({
                  key: s.id || `${s.name}-${i}`,
                  label: `${s.name} (${s.verifiedCount ?? 0} verified)`,
                  color: CHART_COLORS[i % CHART_COLORS.length],
                  value: s.count,
                }))}
              />
            </div>
          ) : (
            <EmptyState title="No Sandboxes configured" msg="Add Sandbox orgs to assign students." icon="cloud" />
          )}
        </Card>
      </div>

      <div className={`${GRID_2} mt-5`}>
        <Card
          title="Students by Batch"
          actions={
            <Link className={btnClass('ghost', { sm: true })} to="/admin/batches">
              All batches
            </Link>
          }
        >
          {data.studentsByBatch.length ? (
            <HorizontalBars
              items={data.studentsByBatch.map((b, i) => ({
                key: b.id || `${b.code}-${i}`,
                label: `${b.code} (${b.collegeCode})`,
                value: b.count,
                sub: b.name,
              }))}
            />
          ) : (
            <EmptyState title="No batches yet" msg="Create batches inside a college." icon="layers" />
          )}
        </Card>

        <Card
          title="Failed Login Attempts"
          actions={
            <Link className={btnClass('ghost', { sm: true })} to="/admin/audit-logs">
              Full audit logs
            </Link>
          }
          flush
        >
          {data.failedLoginAttempts.length ? (
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Identifier</th>
                    <th className={TH_CLS}>Flow</th>
                    <th className={TH_CLS}>Reason</th>
                    <th className={TH_CLS}>When</th>
                  </tr>
                </thead>
                <tbody>
                  {data.failedLoginAttempts.map((l) => (
                    <tr key={l.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <b>{l.identifier}</b>
                      </td>
                      <td className={TD_CLS}>{l.authFlow}</td>
                      <td className={`${TD_CLS} text-[#b4232a] text-[12px]`}>{l.failureReason || 'Failed'}</td>
                      <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>
                        {new Date(l.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6">
              <EmptyState title="No failed logins" msg="All authentication attempts succeeded." icon="check" />
            </div>
          )}
        </Card>
      </div>

      <Card title="Recent Login Activity" className="mt-5" flush>
        {data.recentLoginActivity.length ? (
          <div className="overflow-x-auto">
            <table className={TABLE_CLS}>
              <thead>
                <tr>
                  <th className={TH_CLS}>Identifier</th>
                  <th className={TH_CLS}>Student</th>
                  <th className={TH_CLS}>College</th>
                  <th className={TH_CLS}>Salesforce Org</th>
                  <th className={TH_CLS}>Status</th>
                  <th className={TH_CLS}>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {data.recentLoginActivity.map((l) => (
                  <tr key={l.id} className={TBODY_TR_CLS}>
                    <td className={TD_CLS}>
                      <b>{l.identifier}</b>
                    </td>
                    <td className={TD_CLS}>{l.student?.fullName || '—'}</td>
                    <td className={TD_CLS}>{l.college?.code || '—'}</td>
                    <td className={TD_CLS}>{l.salesforceOrg?.name || '—'}</td>
                    <td className={TD_CLS}>
                      <LoginStatusBadge status={l.status} />
                    </td>
                    <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>
                      {new Date(l.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6">
            <EmptyState title="No login activity yet" msg="Login events will appear here." icon="activity" />
          </div>
        )}
      </Card>

      <Card
        title="Recent Academy Inquiries"
        className="mt-5"
        actions={
          <Link className={btnClass('ghost', { sm: true })} to="/admin/inquiries">
            View all{typeof t.totalInquiries === 'number' ? ` (${t.totalInquiries})` : ''}
          </Link>
        }
        flush
      >
        {recentInquiries.length ? (
          <div className="overflow-x-auto">
            <table className={TABLE_CLS}>
              <thead>
                <tr>
                  <th className={TH_CLS}>Lead / Contact</th>
                  <th className={TH_CLS}>University / Organization</th>
                  <th className={TH_CLS}>Enquiring As</th>
                  <th className={TH_CLS}>Track of Interest</th>
                  <th className={TH_CLS}>IP Address</th>
                  <th className={TH_CLS}>Status</th>
                  <th className={TH_CLS}>Cohort Size / Goals</th>
                  <th className={TH_CLS}>Submitted</th>
                </tr>
              </thead>
              <tbody>
                {recentInquiries.map((inq) => (
                  <tr key={inq.id} className={TBODY_TR_CLS}>
                    <td className={TD_CLS}>
                      <b>{inq.fullName}</b>
                      <div className="text-[12px] text-[#1a6fe0]">{inq.email}</div>
                      {inq.phone && inq.phone !== 'Not provided' ? (
                        <div className="text-[11.5px] text-[#4d595e]">{inq.phone}</div>
                      ) : null}
                    </td>
                    <td className={TD_CLS}>{inq.organization}</td>
                    <td className={TD_CLS}>
                      <Badge tone="blue">{inq.inquiryType}</Badge>
                    </td>
                    <td className={TD_CLS}>
                      <Badge tone="purple">{inq.preferredTrack}</Badge>
                    </td>
                    <td className={TD_CLS}>
                      <span className="font-mono text-[12px] px-2 py-0.5 rounded bg-[#f4f8fa] text-[#1b2124]">
                        {inq.ipAddress || '—'}
                      </span>
                    </td>
                    <td className={TD_CLS}>
                      <Badge tone={inq.submissionStatus === 'RESOLVED' ? 'green' : inq.submissionStatus === 'SPAM' ? 'red' : 'blue'}>
                        {inq.submissionStatus || 'RECEIVED'}
                      </Badge>
                    </td>
                    <td className={`${TD_CLS} max-w-[240px] text-[12.5px] text-[#4d595e]`}>
                      {inq.message || '—'}
                    </td>
                    <td className={`${TD_CLS} text-[12px] text-[#4d595e] whitespace-nowrap`}>
                      {new Date(inq.submittedAt || inq.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6">
            <EmptyState
              title="No website inquiries yet"
              msg="Inquiries submitted from the homepage Talk to Our Academy Team form will appear here."
              icon="mail"
            />
          </div>
        )}
      </Card>
    </>
  );
}
