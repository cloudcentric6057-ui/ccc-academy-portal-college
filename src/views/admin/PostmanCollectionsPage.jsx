import React, { useState, useEffect, useCallback } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import ModalPortal from '../../components/common/ModalPortal.jsx';
import { Badge } from '../../components/common/Badge.jsx';
import { postmanService, sandboxesService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useGuardedDelete } from '../../hooks/useGuardedDelete.js';
import { validators } from '../../utils/formValidators.js';
import { btnClass, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function PostmanCollectionsPage() {
  const showToast = useToast();
  const guardedDelete = useGuardedDelete();

  const [collections, setCollections] = useState([]);
  const [sandboxes, setSandboxes] = useState([]);
  const [filterOrgId, setFilterOrgId] = useState('');
  const [loading, setLoading] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const [selectedEndpoint, setSelectedEndpoint] = useState(null);

  useEffect(() => {
    sandboxesService.list({ limit: 100 }).then((r) => setSandboxes(r.items || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCollections(await postmanService.list(filterOrgId || undefined));
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [filterOrgId, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDelete = (col) =>
    guardedDelete({
      title: 'Delete Postman collection?',
      message: `Remove "${col.name}" and its saved endpoint snapshots?`,
      confirmLabel: 'Delete Collection',
      successMessage: 'Collection removed.',
      onConfirmDelete: () => postmanService.remove(col.id),
      onSuccess: load,
    });

  return (
    <>
      <PageHeader
        title="Postman Collections"
        sub="Upload, parse, version, and inspect Salesforce REST & Tooling API collections per Sandbox"
        actions={
          <button type="button" className={btnClass('primary')} onClick={() => setImportOpen(true)}>
            <Icon name="upload" size={16} /> Import Collection JSON
          </button>
        }
      />

      <div className="flex items-center gap-3 mb-5">
        <SearchableSelect
          className={`${SELECT_CLS} !w-auto min-w-[240px]`}
          value={filterOrgId}
          searchPlaceholder="Search Salesforce org..."
          onChange={(e) => setFilterOrgId(e.target.value)}
        >
          <option value="">All Salesforce Orgs</option>
          {sandboxes.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.orgId})
            </option>
          ))}
        </SearchableSelect>
      </div>

      {loading ? (
        <p className="text-[#4d595e]">Loading collections…</p>
      ) : collections.length ? (
        <div className="space-y-5">
          {collections.map((col) => {
            const latest = col.versions?.[0];
            const endpoints = Array.isArray(latest?.endpoints) ? latest.endpoints : [];
            return (
              <Card
                key={col.id}
                title={col.name}
                sub={`Org: ${col.salesforceOrg?.name} (${col.salesforceOrg?.orgId}) · v${latest?.versionNumber || 1} · ${endpoints.length} endpoints`}
                actions={
                  <button type="button" className={btnClass('ghost', { icon: true })} onClick={() => handleDelete(col)}>
                    <Icon name="trash" size={16} />
                  </button>
                }
                flush
              >
                <div className="overflow-x-auto">
                  <table className={TABLE_CLS}>
                    <thead>
                      <tr>
                        <th className={TH_CLS}>Method</th>
                        <th className={TH_CLS}>Name</th>
                        <th className={TH_CLS}>Category</th>
                        <th className={TH_CLS}>Path / URL</th>
                        <th className={TH_CLS} />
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
                          <td className={`${TD_CLS} text-right`}>
                            <button
                              type="button"
                              className={btnClass('secondary', { sm: true })}
                              onClick={() => setSelectedEndpoint(ep)}
                            >
                              Inspect
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {col.versions?.length > 1 ? (
                  <div className="px-[22px] py-3 bg-[#f8fbfc] border-t border-[#edf2f5] text-[12px] text-[#4d595e]">
                    <b>Version History:</b>{' '}
                    {col.versions
                      .map((v) => `v${v.versionNumber} (${v.fileName}, ${new Date(v.createdAt).toLocaleDateString()})`)
                      .join(' · ')}
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <EmptyState
            title="No Postman collections imported yet"
            msg="Upload your Sandbox Postman collection JSON to parse and bind API templates."
            icon="terminal"
          />
        </Card>
      )}

      {importOpen ? (
        <FormModal
          title="Import Postman Collection JSON"
          submitLabel="Import & Parse"
          fields={[
            {
              name: 'salesforceOrgId',
              label: 'Target Salesforce Org / Sandbox',
              type: 'select',
              required: true,
              requiredMessage: 'Please select a Target Salesforce Org / Sandbox.',
              full: true,
              options: sandboxes.length
                ? sandboxes.map((s) => ({ value: s.id, label: `${s.name} (${s.orgId})` }))
                : [{ value: '', label: 'No Salesforce orgs available' }],
            },
            {
              name: 'file',
              label: 'Postman JSON File',
              type: 'file',
              accept: '.json,application/json',
              required: true,
              requiredMessage: 'Please select a Postman Collection JSON file.',
              hint: 'Upload Postman v2.0 or v2.1 collection (.json)',
              validate: validators.fileExtensions(['.json']),
              full: true,
            },
            { name: 'notes', label: 'Version Notes', placeholder: 'Optional changelog notes', full: true },
          ]}
          onSubmit={async (v) => {
            try {
              const fd = new FormData();
              fd.append('salesforceOrgId', v.salesforceOrgId);
              if (v.notes) fd.append('notes', v.notes);
              fd.append('file', v.file);
              await postmanService.importFile(fd);
              showToast('Postman collection imported successfully.');
              load();
            } catch (e) {
              return e;
            }
          }}
          onClose={() => setImportOpen(false)}
        />
      ) : null}

      {selectedEndpoint ? (
        <ModalPortal onClose={() => setSelectedEndpoint(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={selectedEndpoint.name}
            className="my-auto mx-auto bg-white rounded-[14px] shadow-[var(--shadow-1)] w-full max-w-[680px] max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
          >
            <div className="flex justify-between items-start gap-3 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 border-b border-[#EEF3F6] shrink-0">
              <div className="min-w-0">
                <h3 className="text-[16px] sm:text-[18px] font-extrabold min-w-0 break-words">{selectedEndpoint.name}</h3>
                <p className="text-[12px] text-[#4d595e] mt-0.5">
                  <b>{selectedEndpoint.method}</b> · {selectedEndpoint.category}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close endpoint dialog"
                className={`${btnClass('ghost', { icon: true })} shrink-0`}
                onClick={() => setSelectedEndpoint(null)}
              >
                <Icon name="x" />
              </button>
            </div>
            <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-3 text-[13px]">
              <div>
                <b>Endpoint URL:</b>
                <pre className="mt-1 p-3 bg-[#f4f8fa] rounded-[8px] font-mono text-[12px] overflow-x-auto">
                  {selectedEndpoint.rawUrl}
                </pre>
              </div>
              <div>
                <b>Query Parameters:</b>
                <pre className="mt-1 p-3 bg-[#f4f8fa] rounded-[8px] font-mono text-[12px] overflow-x-auto">
                  {JSON.stringify(selectedEndpoint.queryParams || [], null, 2)}
                </pre>
              </div>
              <div>
                <b>Headers:</b>
                <pre className="mt-1 p-3 bg-[#f4f8fa] rounded-[8px] font-mono text-[12px] overflow-x-auto">
                  {JSON.stringify(selectedEndpoint.headers || [], null, 2)}
                </pre>
              </div>
              {selectedEndpoint.body ? (
                <div>
                  <b>Body:</b>
                  <pre className="mt-1 p-3 bg-[#f4f8fa] rounded-[8px] font-mono text-[12px] overflow-x-auto">
                    {selectedEndpoint.body}
                  </pre>
                </div>
              ) : null}
            </div>
          </div>
        </ModalPortal>
      ) : null}
    </>
  );
}
