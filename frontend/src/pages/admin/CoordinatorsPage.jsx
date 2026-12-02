import React, { useState, useEffect, useCallback } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { coordinatorsService, collegesService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { btnClass, INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function CoordinatorsPage() {
  const showToast = useToast();
  const confirm = useConfirm();

  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, limit: 12 });
  const [colleges, setColleges] = useState([]);
  const [search, setSearch] = useState('');
  const [collegeId, setCollegeId] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalCoord, setModalCoord] = useState(undefined);

  useEffect(() => {
    collegesService.list({ limit: 100 }).then((r) => setColleges(r.items || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(
        await coordinatorsService.list({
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

  const handleToggle = async (c) => {
    const next = c.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await coordinatorsService.toggleStatus(c.id, next);
      showToast(`Coordinator ${next === 'ACTIVE' ? 'activated' : 'deactivated'}.`);
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = async (c) => {
    const ok = await confirm({
      title: 'Delete coordinator?',
      message: `Remove coordinator ${c.fullName}?`,
      confirmLabel: 'Delete Coordinator',
      danger: true,
    });
    if (!ok) return;
    try {
      await coordinatorsService.remove(c.id);
      showToast('Coordinator deleted.');
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const fields = (c) => [
    { name: 'coordinatorCode', label: 'Coordinator Code', required: true, disabled: Boolean(c), value: c?.coordinatorCode, placeholder: 'e.g. CRD-001' },
    { name: 'fullName', label: 'Full Name', required: true, value: c?.fullName },
    { name: 'email', label: 'Email', type: 'email', required: true, value: c?.email },
    { name: 'mobileNumber', label: 'Mobile Number', required: true, value: c?.mobileNumber },
    {
      name: 'salesforceProductionUsername',
      label: 'Salesforce Production Username',
      required: true,
      full: true,
      value: c?.salesforceProductionUsername,
    },
    {
      name: 'collegeId',
      label: 'Assigned College',
      type: 'select',
      required: true,
      value: c?.collegeId || colleges[0]?.id || '',
      options: colleges.map((col) => ({ value: col.id, label: `${col.code} · ${col.name}` })),
    },
    {
      name: 'status',
      label: 'Status',
      type: 'select',
      value: c?.status || 'ACTIVE',
      options: [
        { value: 'ACTIVE', label: 'Active' },
        { value: 'INACTIVE', label: 'Inactive' },
      ],
    },
  ];

  return (
    <>
      <PageHeader
        title="College Coordinators"
        sub="Coordinators sign in with Salesforce Production org credentials and access only their assigned college"
        actions={
          <button type="button" className={btnClass('primary')} onClick={() => setModalCoord(null)}>
            <Icon name="plus" size={16} /> Add Coordinator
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
              placeholder="Search code, name, SF username…"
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
          <p className="p-6 text-[#4d595e]">Loading coordinators…</p>
        ) : data.items.length ? (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Coordinator</th>
                    <th className={TH_CLS}>Production Username</th>
                    <th className={TH_CLS}>Assigned College</th>
                    <th className={`${TH_CLS} !text-right`}>Students</th>
                    <th className={`${TH_CLS} !text-right`}>Batches</th>
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS} />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((c) => (
                    <tr key={c.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <b>{c.fullName}</b>
                        <div className="text-[12px] text-[#4d595e]">
                          {c.coordinatorCode} · {c.email}
                        </div>
                      </td>
                      <td className={TD_CLS}>
                        <code className="font-mono text-[12px]">{c.salesforceProductionUsername}</code>
                      </td>
                      <td className={TD_CLS}>
                        {c.college?.code} · {c.college?.name}
                      </td>
                      <td className={`${TD_CLS} text-right tabular-nums`}>{c.college?._count?.students ?? 0}</td>
                      <td className={`${TD_CLS} text-right tabular-nums`}>{c.college?._count?.batches ?? 0}</td>
                      <td className={TD_CLS}>
                        <StatusBadge status={c.status} />
                      </td>
                      <td className={`${TD_CLS} whitespace-nowrap text-right [&_button+button]:ml-1`}>
                        <button type="button" className={btnClass('ghost', { icon: true })} onClick={() => setModalCoord(c)}>
                          <Icon name="edit" size={16} />
                        </button>
                        <button type="button" className={btnClass('ghost', { icon: true })} onClick={() => handleToggle(c)}>
                          <Icon name={c.status === 'ACTIVE' ? 'lock' : 'check'} size={16} />
                        </button>
                        <button type="button" className={btnClass('ghost', { icon: true })} onClick={() => handleDelete(c)}>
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
          <EmptyState title="No coordinators found" icon="briefcase" />
        )}
      </Card>

      {modalCoord !== undefined ? (
        <FormModal
          title={modalCoord ? 'Edit Coordinator' : 'Add Coordinator'}
          submitLabel={modalCoord ? 'Save Changes' : 'Create Coordinator'}
          fields={fields(modalCoord)}
          onSubmit={async (v) => {
            try {
              if (modalCoord) {
                await coordinatorsService.update(modalCoord.id, v);
                showToast('Coordinator updated.');
              } else {
                await coordinatorsService.create(v);
                showToast('Coordinator created.');
              }
              load();
            } catch (e) {
              return e.message;
            }
          }}
          onClose={() => setModalCoord(undefined)}
        />
      ) : null}
    </>
  );
}
