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
import { StatusBadge } from '../../components/common/Badge.jsx';
import { trainersService, collegesService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useGuardedDelete } from '../../hooks/useGuardedDelete.js';
import { validators } from '../../utils/formValidators.js';
import { btnClass, INPUT_CLS, KV_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function TrainersPage() {
  const showToast = useToast();
  const guardedDelete = useGuardedDelete();

  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, limit: 12 });
  const [colleges, setColleges] = useState([]);
  const [search, setSearch] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalTrainer, setModalTrainer] = useState(undefined);
  const [resetPasswordTrainer, setResetPasswordTrainer] = useState(null);
  const [detailTrainer, setDetailTrainer] = useState(null);

  const openTrainerDetails = async (t) => {
    try {
      setDetailTrainer(await trainersService.get(t.id));
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  useEffect(() => {
    collegesService.list({ limit: 100 }).then((r) => setColleges(r.items || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(
        await trainersService.list({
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

  const handleToggle = async (t) => {
    const next = t.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await trainersService.toggleStatus(t.id, next);
      showToast(`Trainer ${next === 'ACTIVE' ? 'activated' : 'deactivated'}.`);
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = (t) =>
    guardedDelete({
      title: 'Delete trainer?',
      message: `Are you sure you want to delete trainer "${t.fullName}" (${t.trainerId})?`,
      confirmLabel: 'Delete Trainer',
      successMessage: 'Trainer deleted.',
      onConfirmDelete: () => trainersService.remove(t.id),
      onSuccess: load,
    });

  const fields = (t) => [
    {
      name: 'trainerId',
      label: 'Trainer ID',
      required: true,
      requiredMessage: 'Trainer ID is required.',
      disabled: Boolean(t),
      value: t?.trainerId,
      placeholder: 'TRN001',
      hint: 'Unique alphanumeric ID (e.g. TRN001)',
      validate: validators.code('Trainer ID', 'TRN001'),
    },
    {
      name: 'fullName',
      label: 'Full Name',
      required: true,
      requiredMessage: 'Full Name is required.',
      value: t?.fullName,
      placeholder: 'Rahul Sharma',
      hint: 'Alphabetic characters and supported punctuation',
      validate: validators.personName('Full Name'),
    },
    {
      name: 'email',
      label: 'Email Address',
      type: 'email',
      required: true,
      requiredMessage: 'Email Address is required.',
      value: t?.email,
      placeholder: 'rahul@example.com',
      hint: 'Valid unique email address',
      validate: validators.email(),
    },
    {
      name: 'mobileNumber',
      label: 'Mobile Number',
      type: 'tel',
      required: true,
      requiredMessage: 'Mobile Number is required.',
      value: t?.mobileNumber,
      placeholder: '+91 9876543210',
      hint: '7–15 digits with optional + country code',
      validate: validators.phone(),
    },
    {
      name: 'salesforceProductionUsername',
      label: 'Salesforce Production Username',
      type: 'email',
      required: true,
      requiredMessage: 'Salesforce Production Username is required.',
      full: true,
      value: t?.salesforceProductionUsername,
      placeholder: 'trainer@example.com',
      hint: 'Valid Salesforce Production login username',
      validate: validators.sfUsername(),
    },
    {
      name: 'password',
      label: t ? 'New Portal Password (Optional)' : 'Password',
      type: 'password',
      required: !t,
      requiredMessage: 'Password is required.',
      autoComplete: 'new-password',
      value: '',
      placeholder: t ? 'Leave blank to keep current password' : 'Min 8 chars (Aa1@...)',
      hint: '8+ chars with uppercase, lowercase, number, and special character',
      validate: validators.complexPassword(),
    },
    {
      name: 'confirmPassword',
      label: t ? 'Confirm New Password' : 'Confirm Password',
      type: 'password',
      required: !t,
      requiredMessage: 'Confirm Password is required.',
      dependsOn: 'password',
      validateWhenEmpty: true,
      autoComplete: 'new-password',
      value: '',
      placeholder: 'Re-enter password',
      hint: 'Must match the password entered above',
      validate: validators.confirmPassword('password', 'Confirm Password'),
    },
    {
      name: 'collegeId',
      label: 'Assigned College',
      type: 'select',
      value: t?.collegeId || '',
      options: [{ value: '', label: 'Unassigned' }, ...colleges.map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` }))],
    },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      value: t?.status || 'ACTIVE',
      options: [
        { value: 'ACTIVE', label: 'Active' },
        { value: 'INACTIVE', label: 'Inactive' },
      ],
    },
  ];

  return (
    <>
      <PageHeader
        title="Trainers"
        sub="Trainers authenticate via the Salesforce Production org and oversee assigned batches & students"
        actions={
          <button type="button" className={btnClass('primary')} onClick={() => setModalTrainer(null)}>
            <Icon name="plus" size={16} /> Add Trainer
          </button>
        }
      />

      <Card flush>
        <div className="flex gap-2.5 flex-wrap items-center px-4 sm:px-[22px] pt-4 pb-3">
          <div className="relative w-full sm:flex-[1_1_220px] sm:max-w-[320px]">
            <Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4d595e]" />
            <input
              type="search"
              className={`${INPUT_CLS} !pl-9`}
              placeholder="Search trainer ID, name, SF username…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <SearchableSelect
            className={`${SELECT_CLS} w-full sm:!w-auto sm:min-w-[180px]`}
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
        </div>

        {loading ? (
          <p className="p-6 text-[#4d595e]">Loading trainers…</p>
        ) : data.items.length ? (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Trainer</th>
                    <th className={TH_CLS}>Production Username</th>
                    <th className={TH_CLS}>Assigned College</th>
                    <th className={TH_CLS}>Batches</th>
                    <th className={`${TH_CLS} !text-right`}>Students</th>
                    <th className={`${TH_CLS} !text-right`}>Children</th>
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS} />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((t) => {
                    const totalChildren = (t._count?.batches ?? t.batches?.length ?? 0) + (t._count?.students ?? 0);
                    return (
                    <tr key={t.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <b>{t.fullName}</b>
                        <div className="text-[12px] text-[#4d595e]">
                          {t.trainerId} · {t.email}
                        </div>
                      </td>
                      <td className={TD_CLS}>
                        <code className="font-mono text-[12px]">{t.salesforceProductionUsername}</code>
                      </td>
                      <td className={TD_CLS}>
                        {t.college ? (
                          <Link to={`/admin/colleges/${t.college.id}`} className="text-[#0176d3] hover:underline">
                            {t.college.code} · {t.college.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className={TD_CLS}>{t.batches?.map((b) => b.code).join(', ') || '—'}</td>
                      <td className={`${TD_CLS} text-right tabular-nums`}>{t._count?.students ?? 0}</td>
                      <td className={`${TD_CLS} text-right tabular-nums font-semibold`}>
                        <button type="button" className="text-[#0176d3] hover:underline" onClick={() => openTrainerDetails(t)}>
                          {totalChildren}
                        </button>
                      </td>
                      <td className={TD_CLS}>
                        <StatusBadge status={t.status} />
                      </td>
                      <td className={`${TD_CLS} whitespace-nowrap text-right [&_button+button]:ml-1`}>
                        <button type="button" className={btnClass('ghost', { icon: true })} title="View Parent & Child Records" onClick={() => openTrainerDetails(t)}>
                          <Icon name="eye" size={16} />
                        </button>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title="Reset Portal Password"
                          onClick={() => setResetPasswordTrainer(t)}
                        >
                          <Icon name="key" size={16} />
                        </button>
                        <button type="button" className={btnClass('ghost', { icon: true })} onClick={() => setModalTrainer(t)}>
                          <Icon name="edit" size={16} />
                        </button>
                        <button type="button" className={btnClass('ghost', { icon: true })} onClick={() => handleToggle(t)}>
                          <Icon name={t.status === 'ACTIVE' ? 'lock' : 'check'} size={16} />
                        </button>
                        <button type="button" className={btnClass('ghost', { icon: true })} onClick={() => handleDelete(t)}>
                          <Icon name="trash" size={16} />
                        </button>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <PaginationBar page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState title="No trainers found" icon="user" />
        )}
      </Card>

      {modalTrainer !== undefined ? (
        <FormModal
          title={modalTrainer ? 'Edit Trainer' : 'Add Trainer'}
          submitLabel={modalTrainer ? 'Save Changes' : 'Create Trainer'}
          fields={fields(modalTrainer)}
          onSubmit={async (v) => {
            try {
              const payload = { ...v, collegeId: v.collegeId || null };
              if (modalTrainer && !payload.password) {
                delete payload.password;
                delete payload.confirmPassword;
              }
              if (modalTrainer) {
                await trainersService.update(modalTrainer.id, payload);
                showToast('Trainer updated.');
              } else {
                await trainersService.create(payload);
                showToast('Trainer created.');
              }
              load();
            } catch (e) {
              return e;
            }
          }}
          onClose={() => setModalTrainer(undefined)}
        />
      ) : null}

      {resetPasswordTrainer ? (
        <FormModal
          title={`Reset Password · ${resetPasswordTrainer.fullName}`}
          submitLabel="Reset Password"
          intro={
            <p className="text-[12.5px] text-[#4d595e] mb-3.5">
              Set a new portal password for{' '}
              <code className="font-mono text-[#1b2124]">{resetPasswordTrainer.salesforceProductionUsername}</code>. Active
              sessions will be signed out.
            </p>
          }
          fields={[
            {
              name: 'password',
              label: 'New Password',
              type: 'password',
              required: true,
              requiredMessage: 'Password is required.',
              full: true,
              autoComplete: 'new-password',
              placeholder: 'Min 8 chars (Aa1@...)',
              hint: '8+ chars with uppercase, lowercase, number, and special character',
              validate: validators.complexPassword(),
            },
            {
              name: 'confirmPassword',
              label: 'Confirm Password',
              type: 'password',
              required: true,
              requiredMessage: 'Confirm Password is required.',
              dependsOn: 'password',
              validateWhenEmpty: true,
              full: true,
              autoComplete: 'new-password',
              placeholder: 'Re-enter new password',
              validate: validators.confirmPassword('password', 'Confirm Password'),
            },
          ]}
          onSubmit={async (v) => {
            try {
              await trainersService.resetPassword(resetPasswordTrainer.id, v);
              showToast(`Portal password reset for ${resetPasswordTrainer.fullName}.`);
              load();
            } catch (e) {
              return e;
            }
          }}
          onClose={() => setResetPasswordTrainer(null)}
        />
      ) : null}

      {detailTrainer ? (
        <Modal
          title={`${detailTrainer.fullName} (${detailTrainer.trainerId}) — Parent & Child Records`}
          wide
          closeLabel="Close"
          onClose={() => setDetailTrainer(null)}
        >
          <div className="space-y-4">
            <dl className={KV_CLS}>
              <dt>Parent College</dt>
              <dd>
                {detailTrainer.college ? (
                  <Link
                    to={`/admin/colleges/${detailTrainer.college.id}`}
                    className="text-[#0176d3] hover:underline"
                    onClick={() => setDetailTrainer(null)}
                  >
                    {detailTrainer.college.name} ({detailTrainer.college.code})
                  </Link>
                ) : (
                  'Unassigned'
                )}
              </dd>
              <dt>Assigned Batches</dt>
              <dd>{detailTrainer.batches?.length || 0}</dd>
              <dt>Assigned Students</dt>
              <dd>{detailTrainer.students?.length || 0}</dd>
            </dl>

            <div>
              <h3 className="text-[13.5px] font-bold mb-1.5">Batches ({detailTrainer.batches?.length || 0})</h3>
              {detailTrainer.batches?.length ? (
                <ul className="list-disc pl-5 text-[13px] space-y-1 text-[#3c4a50]">
                  {detailTrainer.batches.map((b) => (
                    <li key={b.id}>
                      <b>{b.code}</b> — {b.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-[#4d595e]">No batches assigned.</p>
              )}
            </div>

            <div>
              <h3 className="text-[13.5px] font-bold mb-1.5">Students ({detailTrainer.students?.length || 0})</h3>
              {detailTrainer.students?.length ? (
                <ul className="list-disc pl-5 text-[13px] space-y-1 text-[#3c4a50]">
                  {detailTrainer.students.map((s) => (
                    <li key={s.id}>
                      <Link
                        to={`/admin/students/${s.id}`}
                        className="text-[#0176d3] hover:underline"
                        onClick={() => setDetailTrainer(null)}
                      >
                        <b>{s.fullName}</b> ({s.studentId})
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[13px] text-[#4d595e]">No students assigned.</p>
              )}
            </div>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
