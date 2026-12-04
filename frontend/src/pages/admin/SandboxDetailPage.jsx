import React, { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import Tabs from '../../components/common/Tabs.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { PageSkeleton } from '../../components/common/Skeleton.jsx';
import { Badge, StatusBadge, VerificationBadge } from '../../components/common/Badge.jsx';
import { sandboxesService, postmanService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useGuardedDelete } from '../../hooks/useGuardedDelete.js';
import { validators } from '../../utils/formValidators.js';
import { btnClass, GRID_2, KV_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function SandboxDetailPage() {
  const { id } = useParams();
  const showToast = useToast();
  const guardedDelete = useGuardedDelete();

  const [org, setOrg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('postman');
  const [testing, setTesting] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setOrg(await sandboxesService.get(id));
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
  if (!org) return <EmptyState title="Salesforce Org not found" icon="cloud" />;

  const handleTest = async () => {
    setTesting(true);
    try {
      const res = await sandboxesService.testConnection(org.id);
      showToast(res.message, res.ok ? 'success' : 'error');
      load();
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const activeCollections = org.postmanCollections || [];

  return (
    <>
      <Link className="inline-flex items-center gap-1 font-semibold text-[13px] mb-2.5 text-[#4d595e]" to="/admin/sandboxes">
        <Icon name="chevL" size={16} /> Back to Salesforce Orgs
      </Link>

      <PageHeader
        title={org.name}
        sub={
          <span className="inline-flex items-center gap-2">
            <code className="font-mono">{org.orgId}</code>
            <StatusBadge status={org.status} />
          </span>
        }
        actions={
          <>
            <button
              type="button"
              className={btnClass('secondary', { loading: testing })}
              disabled={testing}
              onClick={handleTest}
            >
              <Icon name="zap" size={16} /> Test API Connection
            </button>
            <button type="button" className={btnClass('primary')} onClick={() => setImportOpen(true)}>
              <Icon name="upload" size={16} /> Import Postman Collection
            </button>
          </>
        }
      />

      <div className={GRID_2}>
        <Card title="Salesforce Org Configuration">
          <dl className={KV_CLS}>
            <dt>Org Kind / Type</dt>
            <dd>
              {org.orgKind} · {org.sandboxType}
            </dd>
            <dt>Instance URL</dt>
            <dd>{org.instanceUrl}</dd>
            <dt>Login URL</dt>
            <dd>{org.loginUrl}</dd>
            <dt>API Version</dt>
            <dd>{org.configuration?.apiVersion}</dd>
            <dt>OAuth Client ID</dt>
            <dd>
              <code className="font-mono text-[12px] break-all">{org.configuration?.oauthClientId}</code>
            </dd>
            <dt>Client Secret</dt>
            <dd>
              <Badge tone="success" plain>
                {org.configuration?.hasClientSecret ? 'Encrypted at rest (AES-256-GCM)' : 'Not set'}
              </Badge>
            </dd>
            <dt>Callback URL</dt>
            <dd className="text-[12px] break-all">{org.configuration?.callbackUrl}</dd>
          </dl>
        </Card>

        <Card title="Connection Health">
          <dl className={KV_CLS}>
            <dt>Last Test Status</dt>
            <dd>
              {org.configuration?.lastTestStatus ? (
                <Badge
                  tone={
                    ['Connected', 'CONNECTED'].includes(org.configuration.lastTestStatus)
                      ? 'success'
                      : org.configuration.lastTestStatus === 'Configuration Incomplete'
                      ? 'warn'
                      : 'danger'
                  }
                  plain
                >
                  {org.configuration.lastTestStatus}
                </Badge>
              ) : (
                'Never tested'
              )}
            </dd>
            <dt>Last Tested At</dt>
            <dd>
              {org.configuration?.lastTestedAt ? new Date(org.configuration.lastTestedAt).toLocaleString() : '—'}
            </dd>
            <dt>Details</dt>
            <dd>{org.configuration?.lastTestMessage || 'Click "Test API Connection" to verify reachability.'}</dd>
            {org.configuration?.extraConfig?.organizationInfo?.name && (
              <>
                <dt>Verified SF Org</dt>
                <dd>
                  {org.configuration.extraConfig.organizationInfo.name} ·{' '}
                  {org.configuration.extraConfig.organizationInfo.organizationType || 'Org'} (
                  {org.configuration.extraConfig.organizationInfo.instanceName || 'Instance'})
                </dd>
              </>
            )}
            <dt>Assigned College</dt>
            <dd>{org.college ? `${org.college.name} (${org.college.code})` : 'Shared'}</dd>
            <dt>Capacity</dt>
            <dd>
              {org.assignments?.length || 0}
              {org.capacity ? ` / ${org.capacity} students` : ' assigned'}
            </dd>
          </dl>
        </Card>
      </div>

      <Card className="mt-5">
        <Tabs
          tabs={[
            { id: 'postman', label: `Postman Collections (${activeCollections.length})` },
            { id: 'batches', label: `Assigned Batches (${org.batches?.length || 0})` },
            { id: 'students', label: `Assigned Students (${org.assignments?.length || 0})` },
          ]}
          active={tab}
          onChange={setTab}
        />

        <div className="mt-4">
          {tab === 'postman' ? (
            activeCollections.length ? (
              <div className="space-y-5">
                {activeCollections.map((col) => {
                  const latest = col.versions?.[0];
                  const endpoints = Array.isArray(latest?.endpoints) ? latest.endpoints : [];
                  return (
                    <div key={col.id} className="border border-[#dfe8ed] rounded-[12px] overflow-hidden">
                      <div className="px-4 py-3 bg-[#f8fbfc] flex items-center justify-between gap-3 flex-wrap border-b border-[#dfe8ed]">
                        <div>
                          <b>{col.name}</b>
                          <div className="text-[12px] text-[#4d595e]">
                            Version {latest?.versionNumber || 1} · {latest?.endpointCount || 0} API requests · File: {latest?.fileName}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone="info" plain>
                            {col.versions?.length || 1} version(s)
                          </Badge>
                          <button
                            type="button"
                            className={btnClass('ghost', { icon: true })}
                            title={`Delete Postman collection ${col.name}`}
                            onClick={() =>
                              guardedDelete({
                                title: 'Delete Postman collection?',
                                message: `Remove "${col.name}" from ${org.name}?`,
                                confirmLabel: 'Delete Collection',
                                successMessage: 'Collection removed.',
                                onConfirmDelete: () => postmanService.remove(col.id),
                                onSuccess: load,
                              })
                            }
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        </div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className={TABLE_CLS}>
                          <thead>
                            <tr>
                              <th className={TH_CLS}>Method</th>
                              <th className={TH_CLS}>Request Name</th>
                              <th className={TH_CLS}>Category</th>
                              <th className={TH_CLS}>Endpoint</th>
                            </tr>
                          </thead>
                          <tbody>
                            {endpoints.map((ep, idx) => (
                              <tr key={idx} className={TBODY_TR_CLS}>
                                <td className={TD_CLS}>
                                  <Badge tone="info" plain>
                                    {ep.method}
                                  </Badge>
                                </td>
                                <td className={TD_CLS}>
                                  <b>{ep.name}</b>
                                </td>
                                <td className={TD_CLS}>{ep.category}</td>
                                <td className={TD_CLS}>
                                  <code className="font-mono text-[12px] break-all">{ep.rawUrl || ep.path}</code>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <EmptyState
                title="No Postman Collection Imported"
                msg="Import a Postman v2.1 JSON collection for this Sandbox."
                icon="terminal"
              />
            )
          ) : null}

          {tab === 'batches' ? (
            org.batches?.length ? (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Code</th>
                      <th className={TH_CLS}>Batch Name</th>
                      <th className={TH_CLS}>College</th>
                      <th className={TH_CLS}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {org.batches.map((b) => (
                      <tr key={b.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>
                          <Link to="/admin/batches" className="text-[#0176d3] hover:underline">
                            <b>{b.code}</b>
                          </Link>
                        </td>
                        <td className={TD_CLS}>{b.name}</td>
                        <td className={TD_CLS}>{b.college ? `${b.college.code} · ${b.college.name}` : '—'}</td>
                        <td className={TD_CLS}>
                          <StatusBadge status={b.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No batches mapped to this Sandbox" icon="layers" />
            )
          ) : null}

          {tab === 'students' ? (
            org.assignments?.length ? (
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Student</th>
                      <th className={TH_CLS}>College</th>
                      <th className={TH_CLS}>Salesforce Username</th>
                      <th className={TH_CLS}>Verification</th>
                      <th className={TH_CLS}>Assigned At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {org.assignments.map((a) => (
                      <tr key={a.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>
                          <Link to={`/admin/students/${a.student.id}`}>
                            <b>{a.student.fullName}</b>
                          </Link>
                          <div className="text-[12px] text-[#4d595e]">{a.student.studentId}</div>
                        </td>
                        <td className={TD_CLS}>{a.college?.code}</td>
                        <td className={TD_CLS}>
                          <code className="font-mono text-[12px]">{a.student.salesforceUsername}</code>
                        </td>
                        <td className={TD_CLS}>
                          <VerificationBadge status={a.student.verificationStatus} />
                        </td>
                        <td className={TD_CLS}>{new Date(a.assignedAt).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No students assigned" icon="users" />
            )
          ) : null}
        </div>
      </Card>

      {importOpen ? (
        <FormModal
          title={`Import Postman Collection · ${org.name}`}
          submitLabel="Upload & Parse JSON"
          fields={[
            {
              name: 'file',
              label: 'Postman Collection JSON (v2.0 / v2.1)',
              type: 'file',
              accept: '.json,application/json',
              required: true,
              requiredMessage: 'Please select a Postman Collection JSON file.',
              hint: 'Upload a valid .json collection file',
              validate: validators.fileExtensions(['.json']),
              full: true,
            },
            { name: 'notes', label: 'Version Notes (Optional)', placeholder: 'Optional version notes', full: true },
          ]}
          onSubmit={async (v) => {
            try {
              const fd = new FormData();
              fd.append('salesforceOrgId', org.id);
              if (v.notes) fd.append('notes', v.notes);
              fd.append('file', v.file);
              await postmanService.importFile(fd);
              showToast('Postman collection imported and parsed.');
              load();
            } catch (e) {
              return e;
            }
          }}
          onClose={() => setImportOpen(false)}
        />
      ) : null}
    </>
  );
}
