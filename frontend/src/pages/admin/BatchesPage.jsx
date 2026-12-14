import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import Modal from '../../components/common/Modal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import { StatusBadge, VerificationBadge } from '../../components/common/Badge.jsx';
import {
  batchesService,
  collegesService,
  coursesService,
  trainersService,
  sandboxesService,
  studentsService,
} from '../../services/portal.service.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useGuardedDelete } from '../../hooks/useGuardedDelete.js';
import { validators } from '../../utils/formValidators.js';
import { btnClass, INPUT_CLS, KV_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function BatchesPage() {
  const { roleCode } = useAuth();
  const showToast = useToast();
  const guardedDelete = useGuardedDelete();

  const canWrite = ['SUPER_ADMIN', 'ADMIN', 'COLLEGE_COORDINATOR'].includes(roleCode);
  const canDelete = ['SUPER_ADMIN', 'ADMIN'].includes(roleCode);

  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, limit: 12 });
  const [colleges, setColleges] = useState([]);
  const [courses, setCourses] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [sandboxes, setSandboxes] = useState([]);
  const [search, setSearch] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalBatch, setModalBatch] = useState(undefined);
  const [detailBatch, setDetailBatch] = useState(null);

  useEffect(() => {
    collegesService.list({ limit: 100 }).then((r) => setColleges(r.items || [])).catch(() => {});
    coursesService.list().then((r) => setCourses(Array.isArray(r) ? r : r.items || [])).catch(() => {});
    trainersService.list({ limit: 100 }).then((r) => setTrainers(r.items || [])).catch(() => {});
    sandboxesService.list({ orgKind: 'SANDBOX', limit: 100 }).then((r) => setSandboxes(r.items || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(
        await batchesService.list({
          search: search || undefined,
          collegeId: collegeId || undefined,
          page,
          limit: 12,
        }),
      );
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, collegeId, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = (b) =>
    guardedDelete({
      title: 'Delete batch?',
      message: `Are you sure you want to delete batch "${b.name}" (${b.code})?`,
      confirmLabel: 'Delete Batch',
      successMessage: 'Batch deleted.',
      onConfirmDelete: () => batchesService.remove(b.id),
      onSuccess: load,
    });

  const openBatchDetails = async (b) => {
    try {
      const full = await batchesService.get(b.id);
      setDetailBatch(full);
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const fields = (b) => [
    {
      name: 'name',
      label: 'Batch Name',
      required: true,
      requiredMessage: 'Batch Name is required.',
      value: b?.name,
      placeholder: 'e.g. COEP Batch 2026-A',
      hint: 'Cohort display name (min 2 characters)',
      validate: validators.minLength(2, 'Batch Name'),
    },
    {
      name: 'code',
      label: 'Batch Code',
      required: true,
      requiredMessage: 'Batch Code is required.',
      value: b?.code,
      placeholder: 'COEP-B1',
      hint: 'Unique alphanumeric code (e.g. COEP-B1)',
      validate: validators.code('Batch Code', 'COEP-B1'),
    },
    {
      name: 'collegeId',
      label: 'College',
      type: 'select',
      required: true,
      requiredMessage: 'Please select a College.',
      disabled: Boolean(b),
      value: b?.collegeId || colleges[0]?.id || '',
      options: colleges.length
        ? colleges.map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` }))
        : [{ value: '', label: 'No active colleges available' }],
    },
    {
      name: 'courseId',
      label: 'Course / Department',
      type: 'select',
      value: b?.courseId || '',
      options: [
        { value: '', label: 'None / General' },
        ...(b ? courses.filter((cr) => cr.collegeId === b.collegeId) : courses).map((cr) => ({
          value: cr.id,
          label: `${cr.code} · ${cr.name}${cr.college ? ` (${cr.college.code})` : ''}`,
        })),
      ],
    },
    {
      name: 'trainerId',
      label: 'Trainer',
      type: 'select',
      value: b?.trainerId || '',
      options: [{ value: '', label: 'Unassigned' }, ...trainers.map((t) => ({ value: t.id, label: t.fullName }))],
    },
    {
      name: 'sandboxOrgId',
      label: 'Default Salesforce Sandbox',
      type: 'select',
      full: true,
      value: b?.sandboxOrgId || '',
      options: [{ value: '', label: 'None' }, ...sandboxes.map((s) => ({ value: s.id, label: `${s.name} (${s.orgId})` }))],
    },
    {
      name: 'startDate',
      label: 'Start Date',
      type: 'date',
      required: true,
      requiredMessage: 'Start Date is required.',
      value: b?.startDate ? b.startDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
      hint: 'Batch commencement date',
    },
    {
      name: 'endDate',
      label: 'End Date',
      type: 'date',
      value: b?.endDate ? b.endDate.slice(0, 10) : '',
      hint: 'Optional completion date (must be on or after Start Date)',
      validate: validators.dateOnOrAfter('startDate', 'Start Date'),
    },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      value: b?.status || 'ACTIVE',
      options: [
        { value: 'ACTIVE', label: 'Active' },
        { value: 'INACTIVE', label: 'Inactive' },
      ],
    },
    { name: 'description', label: 'Description', type: 'textarea', full: true, value: b?.description },
  ];

  return (
    <>
      <PageHeader
        title="Batches"
        sub="Manage college-bound training cohorts, trainer assignments, and default Sandbox mappings"
        actions={
          canWrite ? (
            <button type="button" className={btnClass('primary')} onClick={() => setModalBatch(null)}>
              <Icon name="plus" size={16} /> Add Batch
            </button>
          ) : null
        }
      />

      <Card flush>
        <div className="flex gap-2.5 flex-wrap items-center px-[22px] pt-4 pb-3">
          <div className="relative flex-[1_1_220px] max-w-[320px]">
            <Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4d595e]" />
            <input
              type="search"
              className={`${INPUT_CLS} !pl-9`}
              placeholder="Search batch name or code…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          {roleCode !== 'COLLEGE_COORDINATOR' ? (
            <SearchableSelect
              className={`${SELECT_CLS} !w-auto min-w-[180px]`}
              value={collegeId}
              searchPlaceholder="Search college..."
              onChange={(e) => {
                setCollegeId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Colleges</option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </SearchableSelect>
          ) : null}
        </div>

        {loading ? (
          <p className="p-6 text-[#4d595e]">Loading batches…</p>
        ) : data.items.length ? (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Batch</th>
                    <th className={TH_CLS}>College</th>
                    <th className={TH_CLS}>Course</th>
                    <th className={TH_CLS}>Trainer</th>
                    <th className={TH_CLS}>Default Sandbox</th>
                    <th className={TH_CLS}>Start Date</th>
                    <th className={`${TH_CLS} !text-right`}>Students</th>
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS} />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((b) => (
                    <tr key={b.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <b>{b.code}</b>
                        <div className="text-[12px] text-[#4d595e]">{b.name}</div>
                      </td>
                      <td className={TD_CLS}>
                        {b.college ? (
                          <Link to={`/admin/colleges/${b.college.id}`} className="text-[#0176d3] hover:underline">
                            {b.college.code} · {b.college.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={TD_CLS}>{b.course ? `${b.course.code} · ${b.course.name}` : '—'}</td>
                      <td className={TD_CLS}>{b.trainer?.fullName || '—'}</td>
                      <td className={TD_CLS}>{b.sandboxOrg ? `${b.sandboxOrg.name}` : '—'}</td>
                      <td className={`${TD_CLS} tabular-nums`}>{new Date(b.startDate).toLocaleDateString()}</td>
                      <td className={`${TD_CLS} text-right tabular-nums font-semibold`}>
                        <button
                          type="button"
                          className="text-[#0176d3] hover:underline"
                          onClick={() => openBatchDetails(b)}
                        >
                          {b._count?.students ?? 0}
                        </button>
                      </td>
                      <td className={TD_CLS}>
                        <StatusBadge status={b.status} />
                      </td>
                      <td className={`${TD_CLS} whitespace-nowrap text-right [&_button+button]:ml-1`}>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title="View Batch & Child Students"
                          onClick={() => openBatchDetails(b)}
                        >
                          <Icon name="eye" size={16} />
                        </button>
                        {canWrite ? (
                          <button type="button" className={btnClass('ghost', { icon: true })} onClick={() => setModalBatch(b)}>
                            <Icon name="edit" size={16} />
                          </button>
                        ) : null}
                        {canDelete ? (
                          <button type="button" className={btnClass('ghost', { icon: true })} onClick={() => handleDelete(b)}>
                            <Icon name="trash" size={16} />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState title="No batches found" icon="layers" />
        )}
      </Card>

      {modalBatch !== undefined ? (
        <FormModal
          title={modalBatch ? `Edit Batch · ${modalBatch.code}` : 'Add Batch'}
          submitLabel={modalBatch ? 'Save Changes' : 'Create Batch'}
          wide
          fields={fields(modalBatch)}
          onSubmit={async (v) => {
            try {
              const payload = {
                ...v,
                courseId: v.courseId || null,
                trainerId: v.trainerId || null,
                sandboxOrgId: v.sandboxOrgId || null,
                endDate: v.endDate || null,
              };
              if (modalBatch) {
                await batchesService.update(modalBatch.id, payload);
                showToast('Batch updated.');
              } else {
                await batchesService.create(payload);
                showToast('Batch created.');
              }
              load();
            } catch (e) {
              return e;
            }
          }}
          onClose={() => setModalBatch(undefined)}
        />
      ) : null}

      {detailBatch ? (
        <Modal
          title={`${detailBatch.name} (${detailBatch.code}) — Parent & Child Records`}
          wide
          closeLabel="Close"
          onClose={() => setDetailBatch(null)}
        >
          <div className="space-y-4">
            <dl className={KV_CLS}>
              <dt>Parent College</dt>
              <dd>
                {detailBatch.college ? (
                  <Link
                    to={`/admin/colleges/${detailBatch.college.id}`}
                    className="text-[#0176d3] hover:underline"
                    onClick={() => setDetailBatch(null)}
                  >
                    {detailBatch.college.name} ({detailBatch.college.code})
                  </Link>
                ) : (
                  '—'
                )}
              </dd>
              <dt>Course</dt>
              <dd>{detailBatch.course ? `${detailBatch.course.name} (${detailBatch.course.code})` : '—'}</dd>
              <dt>Trainer</dt>
              <dd>{detailBatch.trainer ? `${detailBatch.trainer.fullName} (${detailBatch.trainer.trainerId})` : '—'}</dd>
              <dt>Assigned Sandbox</dt>
              <dd>
                {detailBatch.sandboxOrg ? (
                  <Link
                    to={`/admin/sandboxes/${detailBatch.sandboxOrg.id}`}
                    className="text-[#0176d3] hover:underline"
                    onClick={() => setDetailBatch(null)}
                  >
                    {detailBatch.sandboxOrg.name} ({detailBatch.sandboxOrg.orgId})
                  </Link>
                ) : (
                  '—'
                )}
              </dd>
            </dl>

            <div>
              <h3 className="text-[13.5px] font-bold mb-2">
                Associated Child Students ({detailBatch.students?.length || 0})
              </h3>
              {detailBatch.students?.length ? (
                <div className="overflow-x-auto border border-[#e3ecef] rounded-[10px]">
                  <table className={TABLE_CLS}>
                    <thead>
                      <tr>
                        <th className={TH_CLS}>Student</th>
                        <th className={TH_CLS}>Sandbox</th>
                        <th className={TH_CLS}>Status</th>
                        {canDelete ? <th className={TH_CLS} /> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {detailBatch.students.map((st) => (
                        <tr key={st.id} className={TBODY_TR_CLS}>
                          <td className={TD_CLS}>
                            <Link
                              to={`/admin/students/${st.id}`}
                              className="text-[#0176d3] hover:underline"
                              onClick={() => setDetailBatch(null)}
                            >
                              <b>{st.fullName}</b>
                            </Link>
                            <div className="text-[12px] text-[#4d595e]">{st.studentId}</div>
                          </td>
                          <td className={TD_CLS}>{st.assignedSandbox?.name || 'Unassigned'}</td>
                          <td className={TD_CLS}>
                            <VerificationBadge status={st.verificationStatus} />
                          </td>
                          {canDelete ? (
                            <td className={`${TD_CLS} text-right`}>
                              <button
                                type="button"
                                className={btnClass('ghost', { icon: true })}
                                title={`Delete student ${st.fullName}`}
                                onClick={() =>
                                  guardedDelete({
                                    title: 'Delete student?',
                                    message: `Delete ${st.fullName} (${st.studentId})? Active sessions will be revoked immediately.`,
                                    confirmLabel: 'Delete Student',
                                    successMessage: 'Student deleted.',
                                    onConfirmDelete: () => studentsService.remove(st.id),
                                    onSuccess: async () => {
                                      await load();
                                      const refreshed = await batchesService.get(detailBatch.id);
                                      setDetailBatch(refreshed);
                                    },
                                  })
                                }
                              >
                                <Icon name="trash" size={16} />
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState title="No child students assigned to this batch" icon="users" />
              )}
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
