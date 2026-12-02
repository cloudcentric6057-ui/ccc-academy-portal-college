import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { collegesService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { btnClass, INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function CollegesPage() {
  const showToast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, limit: 12 });
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalCollege, setModalCollege] = useState(undefined);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await collegesService.list({
        search: search || undefined,
        status: statusFilter || undefined,
        page,
        limit: 12,
      });
      setData(res);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggleStatus = async (c) => {
    const next = c.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await collegesService.toggleStatus(c.id, next);
      showToast(`College ${next === 'ACTIVE' ? 'activated' : 'deactivated'}.`);
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = async (c) => {
    const ok = await confirm({
      title: 'Delete college?',
      message: `Are you sure you want to delete "${c.name}" (${c.code})? Active student sessions for this college will be revoked.`,
      confirmLabel: 'Delete college',
      danger: true,
    });
    if (!ok) return;
    try {
      await collegesService.remove(c.id);
      showToast('College deleted.');
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const fields = (c) => [
    { name: 'name', label: 'College Name', required: true, full: true, value: c?.name },
    { name: 'code', label: 'College Code', required: true, value: c?.code, placeholder: 'e.g. COEP-PUN' },
    { name: 'email', label: 'Email Address', type: 'email', required: true, value: c?.email },
    { name: 'contactNumber', label: 'Contact Number', required: true, value: c?.contactNumber },
    { name: 'coordinatorName', label: 'Coordinator Name', required: true, value: c?.coordinatorName },
    { name: 'address', label: 'Address', type: 'textarea', required: true, full: true, value: c?.address },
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
        title="Colleges"
        sub="Manage partner colleges, courses, cohorts, and Sandbox allocations"
        actions={
          <button type="button" className={btnClass('primary')} onClick={() => setModalCollege(null)}>
            <Icon name="plus" size={16} /> Add College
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
              placeholder="Search college name, code, coordinator…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className={`${SELECT_CLS} !w-auto min-w-[160px]`}
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>

        {loading ? (
          <p className="p-6 text-[#4d595e]">Loading colleges…</p>
        ) : data.items.length ? (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>College</th>
                    <th className={TH_CLS}>Contact</th>
                    <th className={TH_CLS}>Coordinator</th>
                    <th className={`${TH_CLS} !text-right`}>Batches</th>
                    <th className={`${TH_CLS} !text-right`}>Students</th>
                    <th className={`${TH_CLS} !text-right`}>Sandboxes</th>
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS} />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((c) => (
                    <tr key={c.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <Link to={`/admin/colleges/${c.id}`}>
                          <b>{c.name}</b>
                        </Link>
                        <div className="text-[12px] text-[#4d595e]">{c.code}</div>
                      </td>
                      <td className={TD_CLS}>
                        <div>{c.email}</div>
                        <div className="text-[12px] text-[#4d595e]">{c.contactNumber}</div>
                      </td>
                      <td className={TD_CLS}>{c.coordinatorName}</td>
                      <td className={`${TD_CLS} text-right tabular-nums`}>{c._count?.batches ?? 0}</td>
                      <td className={`${TD_CLS} text-right tabular-nums`}>{c._count?.students ?? 0}</td>
                      <td className={`${TD_CLS} text-right tabular-nums`}>{c._count?.salesforceOrgs ?? 0}</td>
                      <td className={TD_CLS}>
                        <StatusBadge status={c.status} />
                      </td>
                      <td className={`${TD_CLS} whitespace-nowrap text-right [&_button+button]:ml-1`}>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title="View Details"
                          onClick={() => navigate(`/admin/colleges/${c.id}`)}
                        >
                          <Icon name="eye" size={16} />
                        </button>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title="Edit"
                          onClick={() => setModalCollege(c)}
                        >
                          <Icon name="edit" size={16} />
                        </button>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title={c.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          onClick={() => handleToggleStatus(c)}
                        >
                          <Icon name={c.status === 'ACTIVE' ? 'lock' : 'check'} size={16} />
                        </button>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title="Delete"
                          onClick={() => handleDelete(c)}
                        >
                          <Icon name="trash" size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={data.page}
              pages={data.pages}
              total={data.total}
              limit={data.limit}
              onPageChange={setPage}
            />
          </>
        ) : (
          <EmptyState title="No colleges found" msg="Add your first partner college to get started." icon="college" />
        )}
      </Card>

      {modalCollege !== undefined ? (
        <FormModal
          title={modalCollege ? 'Edit College' : 'Add College'}
          submitLabel={modalCollege ? 'Save Changes' : 'Create College'}
          fields={fields(modalCollege)}
          onSubmit={async (values) => {
            try {
              if (modalCollege) {
                await collegesService.update(modalCollege.id, values);
                showToast('College updated.');
              } else {
                await collegesService.create(values);
                showToast('College created.');
              }
              load();
            } catch (e) {
              return e.message;
            }
          }}
          onClose={() => setModalCollege(undefined)}
        />
      ) : null}
    </>
  );
}
