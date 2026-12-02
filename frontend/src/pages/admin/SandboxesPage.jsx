import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { Badge, StatusBadge } from '../../components/common/Badge.jsx';
import { sandboxesService, collegesService, authService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { btnClass, INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function SandboxesPage() {
  const showToast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, limit: 20 });
  const [colleges, setColleges] = useState([]);
  const [search, setSearch] = useState('');
  const [orgKind, setOrgKind] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [modalOrg, setModalOrg] = useState(undefined);
  const [testingId, setTestingId] = useState(null);

  useEffect(() => {
    collegesService.list({ limit: 100 }).then((r) => setColleges(r.items || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(
        await sandboxesService.list({
          search: search || undefined,
          orgKind: orgKind || undefined,
          page,
          limit: 20,
        }),
      );
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [search, orgKind, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleTest = async (org) => {
    setTestingId(org.id);
    try {
      const res = await sandboxesService.testConnection(org.id);
      showToast(res.message, res.ok ? 'success' : 'error');
      load();
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setTestingId(null);
    }
  };

  const handleAdminPkce = async (org) => {
    try {
      const res = await authService.connectAdminSandbox(org.id);
      window.location.href = res.authorizationUrl;
    } catch (e) {
      showToast(e.message || 'Unable to start Admin PKCE OAuth.', 'error');
    }
  };

  const handleToggle = async (org) => {
    const next = org.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await sandboxesService.toggleStatus(org.id, next);
      showToast(`${org.name} ${next === 'ACTIVE' ? 'activated' : 'deactivated'}.`);
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = async (org) => {
    const ok = await confirm({
      title: 'Delete Salesforce Org?',
      message: `Delete "${org.name}" (${org.orgId})? Active sessions bound to this org will be revoked.`,
      confirmLabel: 'Delete Org',
      danger: true,
    });
    if (!ok) return;
    try {
      await sandboxesService.remove(org.id);
      showToast('Salesforce Org deleted.');
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const defaultCallback = `${window.location.origin.replace(/:\d+$/, ':4000')}/api/auth/salesforce/callback`;

  const fields = (o) => [
    { name: 'name', label: 'Org / Sandbox Name', required: true, value: o?.name, placeholder: 'e.g. COEP2 Sandbox' },
    { name: 'orgId', label: 'Salesforce Organization ID (18-char)', required: true, value: o?.orgId, placeholder: '00D...' },
    {
      name: 'orgKind',
      label: 'Org Kind',
      type: 'select',
      value: o?.orgKind || 'SANDBOX',
      options: [
        { value: 'SANDBOX', label: 'Sandbox Org (Students)' },
        { value: 'PRODUCTION', label: 'Production Org (Trainers & Coordinators)' },
      ],
    },
    {
      name: 'sandboxType',
      label: 'Sandbox Type',
      type: 'select',
      value: o?.sandboxType || 'DEVELOPER',
      options: [
        { value: 'DEVELOPER', label: 'Developer' },
        { value: 'DEVELOPER_PRO', label: 'Developer Pro' },
        { value: 'PARTIAL_COPY', label: 'Partial Copy' },
        { value: 'FULL', label: 'Full Sandbox' },
        { value: 'PRODUCTION', label: 'Production' },
      ],
    },
    {
      name: 'instanceUrl',
      label: 'Salesforce Instance URL',
      required: true,
      value: o?.instanceUrl,
      placeholder: 'https://your-domain.sandbox.my.salesforce.com',
    },
    {
      name: 'loginUrl',
      label: 'Salesforce Login URL',
      required: true,
      value: o?.loginUrl,
      placeholder: 'https://test.salesforce.com or My Domain URL',
    },
    {
      name: 'oauthClientId',
      label: 'Connected App OAuth Client ID',
      required: true,
      value: o?.configuration?.oauthClientId,
    },
    {
      name: 'oauthClientSecret',
      label: o ? 'New OAuth Client Secret (blank to keep)' : 'OAuth Client Secret (Encrypted at rest)',
      type: 'password',
      required: !o,
    },
    {
      name: 'apiVersion',
      label: 'API Version',
      required: true,
      value: o?.configuration?.apiVersion || 'v66.0',
      placeholder: 'v66.0',
    },
    {
      name: 'callbackUrl',
      label: 'OAuth Callback URL (must match Salesforce Connected App exactly)',
      required: true,
      value: o?.configuration?.callbackUrl || defaultCallback,
      placeholder: 'http://localhost:4000/api/auth/salesforce/callback',
    },
    {
      name: 'collegeId',
      label: 'Associated College (Optional)',
      type: 'select',
      value: o?.collegeId || '',
      options: [{ value: '', label: 'Shared across colleges' }, ...colleges.map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` }))],
    },
    {
      name: 'capacity',
      label: 'Student Capacity (Optional)',
      type: 'number',
      min: 1,
      value: o?.capacity || '',
    },
    { name: 'description', label: 'Description', type: 'textarea', full: true, value: o?.description },
  ];

  return (
    <>
      <PageHeader
        title="Salesforce Orgs & Sandboxes"
        sub="Configure the Production org and 30–40 Salesforce Sandbox orgs with encrypted OAuth credentials"
        actions={
          <button type="button" className={btnClass('primary')} onClick={() => setModalOrg(null)}>
            <Icon name="plus" size={16} /> Add Salesforce Org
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
              placeholder="Search Sandbox name, Org ID, URL…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className={`${SELECT_CLS} !w-auto min-w-[160px]`}
            value={orgKind}
            onChange={(e) => {
              setOrgKind(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Org Kinds</option>
            <option value="SANDBOX">Sandboxes</option>
            <option value="PRODUCTION">Production</option>
          </select>
        </div>

        {loading ? (
          <p className="p-6 text-[#4d595e]">Loading Salesforce orgs…</p>
        ) : data.items.length ? (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Org / Sandbox</th>
                    <th className={TH_CLS}>Kind / Type</th>
                    <th className={TH_CLS}>Instance URL</th>
                    <th className={TH_CLS}>API</th>
                    <th className={`${TH_CLS} !text-right`}>Students</th>
                    <th className={TH_CLS}>Connection</th>
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS} />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((o) => (
                    <tr key={o.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <Link to={`/admin/sandboxes/${o.id}`}>
                          <b>{o.name}</b>
                        </Link>
                        <div className="text-[11px] font-mono text-[#4d595e]">{o.orgId}</div>
                      </td>
                      <td className={TD_CLS}>
                        <Badge tone={o.orgKind === 'PRODUCTION' ? 'purple' : 'info'} plain>
                          {o.orgKind}
                        </Badge>
                        <div className="text-[11px] text-[#4d595e] mt-0.5">{o.sandboxType}</div>
                      </td>
                      <td className={TD_CLS}>
                        <span className="text-[12px] break-all">{o.instanceUrl}</span>
                        {o.college ? (
                          <div className="text-[11px] text-[#4d595e]">College: {o.college.code}</div>
                        ) : null}
                      </td>
                      <td className={TD_CLS}>
                        <code className="font-mono text-[12px]">{o.configuration?.apiVersion || 'v66.0'}</code>
                      </td>
                      <td className={`${TD_CLS} text-right tabular-nums`}>
                        {o._count?.assignedStudents ?? 0}
                        {o.capacity ? <span className="text-[#4d595e]"> / {o.capacity}</span> : null}
                      </td>
                      <td className={TD_CLS}>
                        {o.configuration?.lastTestStatus ? (
                          <Badge
                            tone={
                              String(o.configuration.lastTestStatus).toLowerCase().startsWith('connected')
                                ? 'success'
                                : o.configuration.lastTestStatus === 'Configuration Incomplete'
                                ? 'warn'
                                : 'danger'
                            }
                            plain
                          >
                            {o.configuration.lastTestStatus}
                          </Badge>
                        ) : (
                          <span className="text-[12px] text-[#4d595e]">Not tested</span>
                        )}
                      </td>
                      <td className={TD_CLS}>
                        <StatusBadge status={o.status} />
                      </td>
                      <td className={`${TD_CLS} whitespace-nowrap text-right [&_button+button]:ml-1`}>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true, loading: testingId === o.id })}
                          title="Test API Connection"
                          onClick={() => handleTest(o)}
                        >
                          <Icon name="zap" size={16} />
                        </button>
                        {o.orgKind === 'SANDBOX' && (
                          <button
                            type="button"
                            className={btnClass('ghost', { icon: true })}
                            title="Connect Admin PKCE (OAuth)"
                            onClick={() => handleAdminPkce(o)}
                          >
                            <Icon name="key" size={16} />
                          </button>
                        )}
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title="View & Postman"
                          onClick={() => navigate(`/admin/sandboxes/${o.id}`)}
                        >
                          <Icon name="eye" size={16} />
                        </button>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title="Edit"
                          onClick={() => setModalOrg(o)}
                        >
                          <Icon name="edit" size={16} />
                        </button>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title={o.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                          onClick={() => handleToggle(o)}
                        >
                          <Icon name={o.status === 'ACTIVE' ? 'lock' : 'check'} size={16} />
                        </button>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title="Delete"
                          onClick={() => handleDelete(o)}
                        >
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
          <EmptyState title="No Salesforce orgs configured" msg="Add your Production org and Sandbox orgs." icon="cloud" />
        )}
      </Card>

      {modalOrg !== undefined ? (
        <FormModal
          title={modalOrg ? `Edit ${modalOrg.name}` : 'Add Salesforce Org / Sandbox'}
          submitLabel={modalOrg ? 'Save Configuration' : 'Create Org'}
          wide
          fields={fields(modalOrg)}
          onSubmit={async (v) => {
            try {
              const payload = {
                ...v,
                collegeId: v.collegeId || null,
                capacity: v.capacity ? Number(v.capacity) : null,
              };
              if (modalOrg && !payload.oauthClientSecret) {
                delete payload.oauthClientSecret;
              }
              if (modalOrg) {
                await sandboxesService.update(modalOrg.id, payload);
                showToast('Salesforce Org configuration updated.');
              } else {
                await sandboxesService.create(payload);
                showToast('Salesforce Org created.');
              }
              load();
            } catch (e) {
              return e.message;
            }
          }}
          onClose={() => setModalOrg(undefined)}
        />
      ) : null}
    </>
  );
}
