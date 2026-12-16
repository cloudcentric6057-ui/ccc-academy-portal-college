import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { StatusBadge, VerificationBadge, LoginStatusBadge } from '../../components/common/Badge.jsx';
import { studentsService, authService } from '../../services/portal.service.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { btnClass, GRID_2, KV_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function StudentDetailPage() {
  const { id } = useParams();
  const { roleCode } = useAuth();
  const showToast = useToast();
  const [student, setStudent] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    studentsService
      .get(id)
      .then(setStudent)
      .catch((e) => showToast(e.message, 'error'))
      .finally(() => setLoading(false));
  }, [id, showToast]);

  if (loading) return <PageSkeleton />;
  if (!student) return <EmptyState title="Student not found" icon="users" />;

  const handleRevoke = async () => {
    try {
      await authService.revokeUserSessions(student.userId);
      showToast('All active sessions for this student have been revoked.');
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  return (
    <>
      <Link className="inline-flex items-center gap-1 font-semibold text-[13px] mb-2.5 text-[#4d595e]" to="/admin/students">
        <Icon name="chevL" size={16} /> Back to Students
      </Link>

      <PageHeader
        title={student.fullName}
        sub={
          <span className="inline-flex items-center gap-2 flex-wrap">
            <span>{student.studentId}</span>
            <StatusBadge status={student.status} />
            <VerificationBadge
              status={student.salesforceConnection?.status || student.verificationStatus}
              label={student.salesforceConnection?.statusLabel}
            />
          </span>
        }
        actions={
          ['SUPER_ADMIN', 'ADMIN'].includes(roleCode) ? (
            <div className="flex items-center gap-2 flex-wrap">
              <Link to={`/admin/students/${student.id}/salesforce`} className={btnClass('primary')}>
                <Icon name="database" size={16} /> Inspect Sandbox Data
              </Link>
              <button type="button" className={btnClass('secondary')} onClick={handleRevoke}>
                <Icon name="lock" size={16} /> Revoke Active Sessions
              </button>
            </div>
          ) : null
        }
      />

      <div className={GRID_2}>
        <Card title="Student Information">
          <dl className={KV_CLS}>
            <dt>Email</dt>
            <dd>{student.email}</dd>
            <dt>Mobile</dt>
            <dd>{student.mobileNumber}</dd>
            <dt>College</dt>
            <dd>
              {student.college ? (
                <Link to={`/admin/colleges/${student.college.id}`} className="text-[#0176d3] hover:underline">
                  {student.college.name} ({student.college.code})
                </Link>
              ) : (
                '—'
              )}
            </dd>
            <dt>Course / Batch</dt>
            <dd>
              {student.course?.name || '—'} ·{' '}
              <Link to="/admin/batches" className="text-[#0176d3] hover:underline">
                {student.batch?.name || student.batch?.code || '—'}
              </Link>
            </dd>
            <dt>Trainer</dt>
            <dd>
              {student.trainer ? (
                <Link to="/admin/trainers" className="text-[#0176d3] hover:underline">
                  {student.trainer.fullName}
                </Link>
              ) : (
                'Unassigned'
              )}
            </dd>
            <dt>SF Username</dt>
            <dd>
              <code className="font-mono">{student.salesforceUsername}</code>
            </dd>
            <dt>SF Email</dt>
            <dd>{student.salesforceEmail || student.email}</dd>
            <dt>SF User ID</dt>
            <dd>
              <code className="font-mono">{student.salesforceUserId || 'Verified upon first OAuth sign-in'}</code>
            </dd>
            <dt>SF Org ID</dt>
            <dd>
              <code className="font-mono">{student.salesforceOrganizationId || student.assignedSandbox?.orgId || '—'}</code>
            </dd>
            <dt>Enrolled</dt>
            <dd>{new Date(student.enrollmentDate).toLocaleDateString()}</dd>
            <dt>Last Login</dt>
            <dd>{student.lastSuccessfulLoginAt ? new Date(student.lastSuccessfulLoginAt).toLocaleString() : 'Never'}</dd>
            <dt>Last Attempt</dt>
            <dd>{student.lastLoginAttemptAt ? new Date(student.lastLoginAttemptAt).toLocaleString() : '—'}</dd>
            <dt>Created / Updated</dt>
            <dd className="text-[12px] text-[#4d595e]">
              {new Date(student.createdAt).toLocaleDateString()} · {new Date(student.updatedAt).toLocaleDateString()}
            </dd>
          </dl>
        </Card>

        <Card title="Assigned Salesforce Sandbox">
          {student.assignedSandbox ? (
            <dl className={KV_CLS}>
              <dt>Sandbox Name</dt>
              <dd>
                <b>{student.assignedSandbox.name}</b>
              </dd>
              <dt>Organization ID</dt>
              <dd>
                <code className="font-mono">{student.assignedSandbox.orgId}</code>
              </dd>
              <dt>Instance URL</dt>
              <dd>{student.assignedSandbox.instanceUrl}</dd>
              <dt>API Version</dt>
              <dd>{student.assignedSandbox.configuration?.apiVersion || 'v66.0'}</dd>
              <dt>Status</dt>
              <dd>
                <StatusBadge status={student.assignedSandbox.status} />
              </dd>
            </dl>
          ) : (
            <EmptyState title="No Sandbox Assigned" msg="Assign a Sandbox from Sandbox Assignments." icon="cloud" />
          )}
        </Card>
      </div>

      <Card title="Trailhead Profile" sub="Public Trailblazer metrics synced independently of Salesforce Sandbox verification" className="mt-5">
        {student.trailheadProfile || student.user?.trailblazerUsername ? (
          <dl className={KV_CLS}>
            <dt>Trailblazer</dt>
            <dd>
              {student.trailheadProfile?.profileUrl ? (
                <a
                  href={student.trailheadProfile.profileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#0176d3] font-semibold hover:underline"
                >
                  @{student.trailheadProfile?.trailblazerUsername || student.user?.trailblazerUsername}
                </a>
              ) : (
                `@${student.user?.trailblazerUsername}`
              )}
            </dd>
            <dt>Rank</dt>
            <dd>{student.trailheadProfile?.currentRank || 'Unavailable'}</dd>
            <dt>Points</dt>
            <dd>{student.trailheadProfile?.totalPoints != null ? Number(student.trailheadProfile.totalPoints).toLocaleString() : '--'}</dd>
            <dt>Badges</dt>
            <dd>{student.trailheadProfile?.totalBadges != null ? student.trailheadProfile.totalBadges : '--'}</dd>
            <dt>Superbadges</dt>
            <dd>{student.trailheadProfile?.totalSuperbadges != null ? student.trailheadProfile.totalSuperbadges : '--'}</dd>
            <dt>Trails Completed</dt>
            <dd>{student.trailheadProfile?.totalTrailsCompleted != null ? student.trailheadProfile.totalTrailsCompleted : '--'}</dd>
            <dt>Certifications</dt>
            <dd>{student.trailheadProfile?.certificationCount ?? 0}</dd>
          </dl>
        ) : (
          <EmptyState
            title="Trailhead profile unavailable"
            msg="Student has not linked a Trailblazer username in their Profile yet."
            icon="award"
          />
        )}
      </Card>

      <div className={`${GRID_2} mt-5`}>
        <Card title="Sandbox Assignment History" flush>
          {student.assignments?.length ? (
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Sandbox</th>
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS}>Assigned At</th>
                  </tr>
                </thead>
                <tbody>
                  {student.assignments.map((a) => (
                    <tr key={a.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <b>{a.salesforceOrg.name}</b>
                        <div className="text-[11px] font-mono text-[#4d595e]">{a.salesforceOrg.orgId}</div>
                      </td>
                      <td className={TD_CLS}>
                        <StatusBadge status={a.isActive ? 'ACTIVE' : 'INACTIVE'} />
                      </td>
                      <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>
                        {new Date(a.assignedAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-6">
              <EmptyState title="No assignments yet" icon="link" />
            </div>
          )}
        </Card>

        <Card title="Student Login History" flush>
          {student.loginHistory?.length ? (
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS}>Sandbox</th>
                    <th className={TH_CLS}>Details</th>
                    <th className={TH_CLS}>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {student.loginHistory.map((l) => (
                    <tr key={l.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <LoginStatusBadge status={l.status} />
                      </td>
                      <td className={TD_CLS}>{l.salesforceOrg?.name || '—'}</td>
                      <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>{l.failureReason || 'Verified'}</td>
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
              <EmptyState title="No login attempts yet" icon="activity" />
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
