import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import KpiCard from '../../components/common/KpiCard.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import Tabs from '../../components/common/Tabs.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { StatusBadge, VerificationBadge } from '../../components/common/Badge.jsx';
import { collegesService, coursesService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useGuardedDelete } from '../../hooks/useGuardedDelete.js';
import { validators } from '../../utils/formValidators.js';
import { btnClass, GRID_4, KV_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function CollegeDetailPage() {
  const { id } = useParams();
  const showToast = useToast();
  const guardedDelete = useGuardedDelete();

  const [college, setCollege] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('students');
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCollege(await collegesService.get(id));
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <PageSkeleton />;
  if (!college) return <EmptyState title="College not found" icon="college" />;

  const tabs = [
    { id: 'students', label: `Students (${college.students?.length || 0})` },
    { id: 'batches', label: `Batches (${college.batches?.length || 0})` },
    { id: 'trainers', label: `Trainers (${college.trainers?.length || 0})` },
    { id: 'coordinators', label: `Coordinators (${college.coordinators?.length || 0})` },
    { id: 'orgs', label: `Sandboxes (${college.salesforceOrgs?.length || 0})` },
    { id: 'sandboxes', label: `Sandbox Assignments (${college.assignments?.length || 0})` },
    { id: 'courses', label: `Courses (${college.courses?.length || 0})` },
  ];

  return (
    <>
      <Link className="inline-flex items-center gap-1 font-semibold text-[13px] mb-2.5 text-[#4d595e]" to="/admin/colleges">
        <Icon name="chevL" size={16} /> Back to Colleges
      </Link>

      <PageHeader
        title={college.name}
        sub={
          <span className="inline-flex items-center gap-2">
            <span>{college.code}</span>
            <StatusBadge status={college.status} />
          </span>
        }
        actions={
          <button type="button" className={btnClass('primary')} onClick={() => setCourseModalOpen(true)}>
            <Icon name="plus" size={16} /> Add Course / Dept
          </button>
        }
      />

      <div className={GRID_4}>
        <KpiCard icon="users" label="Students" value={college.students?.length || 0} />
        <KpiCard icon="layers" tone="purple" label="Batches" value={college.batches?.length || 0} />
        <KpiCard icon="user" tone="teal" label="Trainers" value={college.trainers?.length || 0} />
        <KpiCard icon="cloud" tone="green" label="Assigned Sandboxes" value={college.assignments?.length || 0} />
      </div>

      <Card title="College Profile" className="mt-5">
        <dl className={KV_CLS}>
          <dt>Email</dt>
          <dd>{college.email}</dd>
          <dt>Contact Number</dt>
          <dd>{college.contactNumber}</dd>
          <dt>Coordinator</dt>
          <dd>{college.coordinatorName}</dd>
          <dt>Address</dt>
          <dd>{college.address}</dd>
          <dt>Created Date</dt>
          <dd>{new Date(college.createdAt).toLocaleDateString()}</dd>
        </dl>
      </Card>

      <Card className="mt-5">
        <Tabs tabs={tabs} active={tab} onChange={setTab} />
        <div className="mt-4">
          {tab === 'students' ? (
            college.students?.length ? (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Student ID</th>
                      <th className={TH_CLS}>Name</th>
                      <th className={TH_CLS}>Batch</th>
                      <th className={TH_CLS}>Assigned Sandbox</th>
                      <th className={TH_CLS}>Verification</th>
                      <th className={TH_CLS}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {college.students.map((s) => (
                      <tr key={s.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>{s.studentId}</td>
                        <td className={TD_CLS}>
                          <Link to={`/admin/students/${s.id}`}>
                            <b>{s.fullName}</b>
                          </Link>
                          <div className="text-[12px] text-[#4d595e]">{s.email}</div>
                        </td>
                        <td className={TD_CLS}>{s.batch?.code || '—'}</td>
                        <td className={TD_CLS}>{s.assignedSandbox?.name || 'Unassigned'}</td>
                        <td className={TD_CLS}>
                          <VerificationBadge status={s.verificationStatus} />
                        </td>
                        <td className={TD_CLS}>
                          <StatusBadge status={s.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No students enrolled" icon="users" />
            )
          ) : null}

          {tab === 'batches' ? (
            college.batches?.length ? (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Code</th>
                      <th className={TH_CLS}>Name</th>
                      <th className={TH_CLS}>Trainer</th>
                      <th className={TH_CLS}>Default Sandbox</th>
                      <th className={`${TH_CLS} !text-right`}>Students</th>
                    </tr>
                  </thead>
                  <tbody>
                    {college.batches.map((b) => (
                      <tr key={b.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>
                          <b>{b.code}</b>
                        </td>
                        <td className={TD_CLS}>{b.name}</td>
                        <td className={TD_CLS}>{b.trainer?.fullName || '—'}</td>
                        <td className={TD_CLS}>{b.sandboxOrg?.name || '—'}</td>
                        <td className={`${TD_CLS} text-right tabular-nums`}>{b._count?.students ?? 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No batches yet" icon="layers" />
            )
          ) : null}

          {tab === 'trainers' ? (
            college.trainers?.length ? (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Trainer ID</th>
                      <th className={TH_CLS}>Name</th>
                      <th className={TH_CLS}>Production Username</th>
                      <th className={TH_CLS}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {college.trainers.map((t) => (
                      <tr key={t.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>{t.trainerId}</td>
                        <td className={TD_CLS}>
                          <b>{t.fullName}</b>
                        </td>
                        <td className={TD_CLS}>{t.salesforceProductionUsername}</td>
                        <td className={TD_CLS}>
                          <StatusBadge status={t.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No trainers assigned" icon="user" />
            )
          ) : null}

          {tab === 'coordinators' ? (
            college.coordinators?.length ? (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Code</th>
                      <th className={TH_CLS}>Name</th>
                      <th className={TH_CLS}>Email</th>
                      <th className={TH_CLS}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {college.coordinators.map((co) => (
                      <tr key={co.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>{co.coordinatorCode}</td>
                        <td className={TD_CLS}>
                          <b>{co.fullName}</b>
                        </td>
                        <td className={TD_CLS}>{co.email}</td>
                        <td className={TD_CLS}>
                          <StatusBadge status={co.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No coordinators assigned" icon="briefcase" />
            )
          ) : null}

          {tab === 'orgs' ? (
            college.salesforceOrgs?.length ? (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Sandbox Name</th>
                      <th className={TH_CLS}>Org ID</th>
                      <th className={TH_CLS}>Instance URL</th>
                      <th className={TH_CLS}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {college.salesforceOrgs.map((org) => (
                      <tr key={org.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>
                          <Link to={`/admin/sandboxes/${org.id}`}>
                            <b>{org.name}</b>
                          </Link>
                        </td>
                        <td className={TD_CLS}>
                          <code className="font-mono text-[12px]">{org.orgId}</code>
                        </td>
                        <td className={TD_CLS}>{org.instanceUrl}</td>
                        <td className={TD_CLS}>
                          <StatusBadge status={org.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No Salesforce orgs assigned" icon="cloud" />
            )
          ) : null}

          {tab === 'sandboxes' ? (
            college.assignments?.length ? (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Student</th>
                      <th className={TH_CLS}>Sandbox</th>
                      <th className={TH_CLS}>Org ID</th>
                      <th className={TH_CLS}>Assigned At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {college.assignments.map((a) => (
                      <tr key={a.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>
                          <b>{a.student.fullName}</b> ({a.student.studentId})
                        </td>
                        <td className={TD_CLS}>{a.salesforceOrg.name}</td>
                        <td className={TD_CLS}>
                          <code className="font-mono text-[12px]">{a.salesforceOrg.orgId}</code>
                        </td>
                        <td className={TD_CLS}>{new Date(a.assignedAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No active sandbox assignments" icon="cloud" />
            )
          ) : null}

          {tab === 'courses' ? (
            college.courses?.length ? (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Code</th>
                      <th className={TH_CLS}>Name</th>
                      <th className={TH_CLS}>Description</th>
                      <th className={TH_CLS}>Status</th>
                      <th className={TH_CLS} />
                    </tr>
                  </thead>
                  <tbody>
                    {college.courses.map((cr) => (
                      <tr key={cr.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>
                          <b>{cr.code}</b>
                        </td>
                        <td className={TD_CLS}>{cr.name}</td>
                        <td className={TD_CLS}>{cr.description || '—'}</td>
                        <td className={TD_CLS}>
                          <StatusBadge status={cr.status} />
                        </td>
                        <td className={`${TD_CLS} text-right whitespace-nowrap [&_button+button]:ml-1`}>
                          <button
                            type="button"
                            className={btnClass('ghost', { icon: true })}
                            title={`Edit course ${cr.name}`}
                            aria-label={`Edit course ${cr.name}`}
                            onClick={() => setEditingCourse(cr)}
                          >
                            <Icon name="edit" size={16} />
                          </button>
                          <button
                            type="button"
                            className={btnClass('ghost', { icon: true })}
                            title={`Delete course ${cr.name}`}
                            aria-label={`Delete course ${cr.name}`}
                            onClick={() =>
                              guardedDelete({
                                title: 'Delete course?',
                                message: `Are you sure you want to delete course "${cr.name}" (${cr.code})?`,
                                confirmLabel: 'Delete Course',
                                successMessage: 'Course deleted.',
                                onConfirmDelete: () => coursesService.remove(cr.id),
                                onSuccess: load,
                              })
                            }
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No courses added" msg="Add courses/departments for this college." icon="book" />
            )
          ) : null}
        </div>
      </Card>

      {courseModalOpen || editingCourse ? (
        <FormModal
          title={editingCourse ? `Edit Course · ${editingCourse.code}` : `Add Course · ${college.code}`}
          submitLabel={editingCourse ? 'Save Changes' : 'Add Course'}
          fields={[
            {
              name: 'name',
              label: 'Course / Department Name',
              required: true,
              requiredMessage: 'Course Name is required.',
              value: editingCourse?.name || '',
              placeholder: 'e.g. Computer Engineering',
              hint: 'Full department or course name (min 2 characters)',
              validate: validators.minLength(2, 'Course Name'),
            },
            {
              name: 'code',
              label: 'Course Code',
              required: true,
              requiredMessage: 'Course Code is required.',
              value: editingCourse?.code || '',
              placeholder: 'COMP',
              hint: 'Unique code within college (e.g. COMP, IT01)',
              validate: validators.code('Course Code', 'COMP'),
            },
            {
              name: 'description',
              label: 'Description',
              type: 'textarea',
              full: true,
              placeholder: 'Optional course overview',
              value: editingCourse?.description || '',
            },
          ]}
          onSubmit={async (v) => {
            try {
              if (editingCourse) {
                await coursesService.update(editingCourse.id, v);
                showToast('Course updated.');
              } else {
                await coursesService.create({ collegeId: college.id, ...v });
                showToast('Course added.');
              }
              load();
            } catch (e) {
              return e;
            }
          }}
          onClose={() => {
            setCourseModalOpen(false);
            setEditingCourse(null);
          }}
        />
      ) : null}
    </>
  );
}
