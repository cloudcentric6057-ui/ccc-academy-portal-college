import React, { useState, useEffect, useCallback } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { trainersService, collegesService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { btnClass, INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function TrainersPage() {
  const showToast = useToast();
  const confirm = useConfirm();

  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, limit: 12 });
  const [colleges, setColleges] = useState([]);
  const [search, setSearch] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalTrainer, setModalTrainer] = useState(undefined);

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

  const handleDelete = async (t) => {
    const ok = await confirm({
      title: 'Delete trainer?',
      message: `Remove trainer ${t.fullName} (${t.trainerId})?`,
      confirmLabel: 'Delete Trainer',
      danger: true,
    });
    if (!ok) return;
    try {
      await trainersService.remove(t.id);
      showToast('Trainer deleted.');
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const fields = (t) => [
    { name: 'trainerId', label: 'Trainer ID', required: true, disabled: Boolean(t), value: t?.trainerId, placeholder: 'e.g. TRN-001' },
    { name: 'fullName', label: 'Full Name', required: true, value: t?.fullName },
    { name: 'email', label: 'Email', type: 'email', required: true, value: t?.email },
    { name: 'mobileNumber', label: 'Mobile Number', required: true, value: t?.mobileNumber },
    {
      name: 'salesforceProductionUsername',
      label: 'Salesforce Production Username',
      required: true,
      full: true,
      value: t?.salesforceProductionUsername,
      placeholder: 'trainer@cloudcentric.com',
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
        <div className="flex gap-2.5 flex-wrap items-center px-[22px] pt-4 pb-3">
          <div className="relative flex-[1_1_220px] max-w-[320px]">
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
          <select
            className={`${SELECT_CLS} !w-auto min-w-[180px]`}
            value={collegeId}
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
          </select>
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
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS} />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((t) => (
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
                      <td className={TD_CLS}>{t.college ? `${t.college.code} · ${t.college.name}` : '—'}</td>
                      <td className={TD_CLS}>{t.batches?.map((b) => b.code).join(', ') || '—'}</td>
                      <td className={`${TD_CLS} text-right tabular-nums`}>{t._count?.students ?? 0}</td>
                      <td className={TD_CLS}>
                        <StatusBadge status={t.status} />
                      </td>
                      <td className={`${TD_CLS} whitespace-nowrap text-right [&_button+button]:ml-1`}>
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
                  ))}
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
              if (modalTrainer) {
                await trainersService.update(modalTrainer.id, payload);
                showToast('Trainer updated.');
              } else {
                await trainersService.create(payload);
                showToast('Trainer created.');
              }
              load();
            } catch (e) {
              return e.message;
            }
          }}
          onClose={() => setModalTrainer(undefined)}
        />
      ) : null}
    </>
  );
}
