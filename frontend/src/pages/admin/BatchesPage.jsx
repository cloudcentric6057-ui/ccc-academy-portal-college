import React, { useState, useEffect, useCallback } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { batchesService, collegesService, trainersService, sandboxesService } from '../../services/portal.service.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { btnClass, INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function BatchesPage() {
  const { roleCode } = useAuth();
  const showToast = useToast();
  const confirm = useConfirm();

  const canWrite = ['SUPER_ADMIN', 'ADMIN', 'COLLEGE_COORDINATOR'].includes(roleCode);
  const canDelete = ['SUPER_ADMIN', 'ADMIN'].includes(roleCode);

  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, limit: 12 });
  const [colleges, setColleges] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [sandboxes, setSandboxes] = useState([]);
  const [search, setSearch] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalBatch, setModalBatch] = useState(undefined);

  useEffect(() => {
    collegesService.list({ limit: 100 }).then((r) => setColleges(r.items || [])).catch(() => {});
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

  const handleDelete = async (b) => {
    const ok = await confirm({
      title: 'Delete batch?',
      message: `Delete batch ${b.name} (${b.code})?`,
      confirmLabel: 'Delete Batch',
      danger: true,
    });
    if (!ok) return;
    try {
      await batchesService.remove(b.id);
      showToast('Batch deleted.');
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const fields = (b) => [
    { name: 'name', label: 'Batch Name', required: true, value: b?.name, placeholder: 'e.g. COEP Batch 2026-A' },
    { name: 'code', label: 'Batch Code', required: true, value: b?.code, placeholder: 'e.g. COEP-B1' },
    {
      name: 'collegeId',
      label: 'College',
      type: 'select',
      required: true,
      disabled: Boolean(b),
      value: b?.collegeId || colleges[0]?.id || '',
      options: colleges.map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` })),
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
      value: b?.startDate ? b.startDate.slice(0, 10) : new Date().toISOString().slice(0, 10),
    },
    {
      name: 'endDate',
      label: 'End Date',
      type: 'date',
      value: b?.endDate ? b.endDate.slice(0, 10) : '',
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
                      <td className={TD_CLS}>{b.college?.code}</td>
                      <td className={TD_CLS}>{b.trainer?.fullName || '—'}</td>
                      <td className={TD_CLS}>{b.sandboxOrg ? `${b.sandboxOrg.name}` : '—'}</td>
                      <td className={`${TD_CLS} tabular-nums`}>{new Date(b.startDate).toLocaleDateString()}</td>
                      <td className={`${TD_CLS} text-right tabular-nums`}>{b._count?.students ?? 0}</td>
                      <td className={TD_CLS}>
                        <StatusBadge status={b.status} />
                      </td>
                      <td className={`${TD_CLS} whitespace-nowrap text-right [&_button+button]:ml-1`}>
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
              return e.message;
            }
          }}
          onClose={() => setModalBatch(undefined)}
        />
      ) : null}
    </>
  );
}
