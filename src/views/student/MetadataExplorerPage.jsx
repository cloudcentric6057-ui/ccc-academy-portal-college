import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { salesforceService } from '../../services/portal.service.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Badge from '../../components/common/Badge.jsx';
import Icon from '../../components/common/Icon.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import Modal from '../../components/common/Modal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import { SkeletonTable } from '../../components/common/Skeleton.jsx';
import { btnClass, INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

const METADATA_TABS = [
  { id: 'apex-classes', label: 'Apex Classes', cols: ['Name', 'Id', 'ApiVersion', 'Status'] },
  { id: 'apex-triggers', label: 'Apex Triggers', cols: ['Name', 'Id', 'TableEnumOrId', 'Status', 'ApiVersion'] },
  { id: 'flows', label: 'Flows', cols: ['Label', 'ApiName', 'ProcessType', 'TriggerType', 'IsActive', 'VersionNumber'] },
  { id: 'validation-rules', label: 'Validation Rules', cols: ['ValidationName', 'EntityDefinitionId', 'Active', 'ErrorMessage'] },
  { id: 'record-types', label: 'Record Types', cols: ['Name', 'Id', 'SobjectType', 'IsActive'] },
  { id: 'profiles', label: 'Profiles', cols: ['Name', 'Id', 'UserLicense.Name'] },
  { id: 'permission-sets', label: 'Permission Sets', cols: ['Label', 'Name', 'Id', 'ProfileId', 'IsOwnedByProfile'] },
  { id: 'custom-tabs', label: 'Custom Tabs', cols: ['DeveloperName', 'Id', 'Description'] },
  { id: 'aura', label: 'Aura Components', cols: ['DeveloperName', 'MasterLabel', 'NamespacePrefix', 'ApiVersion', 'Description'] },
  { id: 'lwc', label: 'LWC Components', cols: ['DeveloperName', 'MasterLabel', 'NamespacePrefix', 'ApiVersion', 'IsExposed', 'Description'] },
];

const OBJECT_FILTER_TABS = new Set(['apex-classes', 'apex-triggers', 'flows', 'validation-rules', 'record-types']);

function getNestedValue(obj, path) {
  return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

export default function MetadataExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') || 'apex-classes';
  const activeTab = METADATA_TABS.some((t) => t.id === tabParam) ? tabParam : 'apex-classes';
  const objectParam = (searchParams.get('object') || '').trim();
  const supportsObjectFilter = OBJECT_FILTER_TABS.has(activeTab);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [objectFilterInput, setObjectFilterInput] = useState(objectParam);
  const [sortCol, setSortCol] = useState('');
  const [sortDir, setSortDir] = useState('ASC');
  const [page, setPage] = useState(1);

  const [result, setResult] = useState({ records: [], totalSize: 0, source: 'LIVE', syncedAt: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [inspectRow, setInspectRow] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadMetadata = async (kind = activeTab, refresh = false, objFilter = objectParam) => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (refresh) params.refresh = 'true';
      if (OBJECT_FILTER_TABS.has(kind) && objFilter.trim()) {
        params.object = objFilter.trim();
        if (kind === 'record-types') params.sobjectType = objFilter.trim();
      }
      const res = await salesforceService.metadata(kind, params);
      setResult(res || { records: [], totalSize: 0 });
    } catch (e) {
      setError(e?.message || 'Unable to fetch Salesforce Tooling metadata from your Sandbox');
      setResult({ records: [], totalSize: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setObjectFilterInput(objectParam);
  }, [objectParam]);

  useEffect(() => {
    setSearch('');
    setStatusFilter('all');
    setPage(1);
    setSortCol('');
    loadMetadata(activeTab, false, objectParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, objectParam]);

  const applyObjectFilter = (nextObj) => {
    const trimmed = String(nextObj || '').trim();
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', activeTab);
    if (trimmed) {
      nextParams.set('object', trimmed);
    } else {
      nextParams.delete('object');
    }
    setSearchParams(nextParams);
  };

  const openInspectModal = async (row) => {
    setInspectRow(row);
    if ((activeTab === 'apex-classes' || activeTab === 'validation-rules') && row.Id) {
      setLoadingDetail(true);
      try {
        const detail = await salesforceService.metadataDetail(activeTab, row.Id);
        if (detail) setInspectRow(detail);
      } catch {
        // Keep summary payload visible even if detailed Metadata/Body lacks permission
      } finally {
        setLoadingDetail(false);
      }
    }
  };

  const currentTabMeta = METADATA_TABS.find((t) => t.id === activeTab) || METADATA_TABS[0];

  const filtered = (result?.records || []).filter((r) => {
    if (statusFilter !== 'all') {
      const activeFlag = r.IsActive ?? r.Active ?? (r.Status ? r.Status === 'Active' : undefined);
      if (activeFlag !== undefined) {
        if (statusFilter === 'active' && !activeFlag) return false;
        if (statusFilter === 'inactive' && activeFlag) return false;
      }
    }
    if (!search.trim()) return true;
    return JSON.stringify(r).toLowerCase().includes(search.toLowerCase());
  });

  const sorted = [...filtered];
  if (sortCol) {
    const dir = sortDir === 'DESC' ? -1 : 1;
    sorted.sort((a, b) => {
      const av = String(getNestedValue(a, sortCol) ?? '').toLowerCase();
      const bv = String(getNestedValue(b, sortCol) ?? '').toLowerCase();
      return av.localeCompare(bv) * dir;
    });
  }

  const pageSize = 25;
  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, pages);
  const pagedRecords = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const formatCell = (val) => {
    if (val === null || val === undefined || val === '') return '—';
    if (typeof val === 'boolean') {
      return <Badge tone={val ? 'green' : 'neutral'}>{val ? 'Yes' : 'No'}</Badge>;
    }
    if (typeof val === 'object') return JSON.stringify(val);
    return String(val);
  };

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={currentTabMeta.label}
        sub={
          result?.syncedAt
            ? `${result.source === 'LIVE' ? 'Live' : 'Cached'} Sandbox metadata · Updated ${new Date(result.syncedAt).toLocaleString()}`
            : `Live ${currentTabMeta.label} retrieved from your assigned Sandbox`
        }
        actions={
          <div className="flex items-center gap-2">
            {result?.source && (
              <Badge tone={result.source === 'LIVE' ? 'success' : 'info'}>
                {result.source === 'LIVE' ? 'Live' : 'Cached'}
              </Badge>
            )}
            <button
              type="button"
              className={btnClass('secondary')}
              onClick={() => loadMetadata(activeTab, true, objectParam)}
            >
              <Icon name="refresh" size={16} /> Refresh {currentTabMeta.label}
            </button>
          </div>
        }
      />

      <Card
        title={`${currentTabMeta.label} (${result?.totalSize ?? result?.records?.length ?? 0})`}
        sub={
          supportsObjectFilter && objectParam
            ? `Filtered by Object: ${objectParam} · Showing ${sorted.length} of ${result?.totalSize ?? result?.records?.length ?? 0} components`
            : `Showing ${sorted.length} of ${result?.totalSize ?? result?.records?.length ?? 0} components`
        }
        flush
      >
        <div className="p-4 flex items-center justify-between gap-3 flex-wrap border-b border-[#edf2f5]">
          <div className="flex items-center gap-2.5 flex-wrap w-full">
            <input
              type="search"
              className={`${INPUT_CLS} !w-full sm:!w-72 !min-h-[36px] !py-1.5`}
              placeholder={`Search ${currentTabMeta.label}...`}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <SearchableSelect
              className={`${SELECT_CLS} !w-full sm:!w-36 !min-h-[36px] !py-1.5 text-[12.5px]`}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </SearchableSelect>
            {supportsObjectFilter && (
              <form
                className="flex gap-1.5 items-center flex-wrap w-full sm:w-auto"
                onSubmit={(e) => {
                  e.preventDefault();
                  setPage(1);
                  applyObjectFilter(objectFilterInput);
                }}
              >
                <input
                  className={`${INPUT_CLS} !w-full sm:!w-44 !min-h-[36px] !py-1.5`}
                  placeholder="Object e.g. Student__c"
                  value={objectFilterInput}
                  onChange={(e) => setObjectFilterInput(e.target.value)}
                />
                <button type="submit" className={btnClass('secondary', { sm: true })}>
                  Filter Object
                </button>
                {objectParam ? (
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#e6f0fe] text-[#1a6fe0] text-[12px] font-bold border-0 hover:bg-[#d5e5fd]"
                    onClick={() => {
                      setObjectFilterInput('');
                      applyObjectFilter('');
                    }}
                    title="Clear object filter"
                  >
                    <span>Object: {objectParam}</span>
                    <Icon name="x" size={12} />
                  </button>
                ) : null}
              </form>
            )}
            <SearchableSelect
              className={`${SELECT_CLS} !w-full sm:!w-40 !min-h-[36px] !py-1.5 text-[12.5px]`}
              value={sortCol}
              searchPlaceholder="Search column..."
              onChange={(e) => setSortCol(e.target.value)}
            >
              <option value="">Default Order</option>
              {currentTabMeta.cols.map((c) => (
                <option key={c} value={c}>
                  Sort: {c}
                </option>
              ))}
            </SearchableSelect>
            {sortCol && (
              <SearchableSelect className={`${SELECT_CLS} !w-full sm:!w-24 !min-h-[36px] !py-1.5 text-[12.5px]`} value={sortDir} onChange={(e) => setSortDir(e.target.value)}>
                <option value="ASC">ASC</option>
                <option value="DESC">DESC</option>
              </SearchableSelect>
            )}
          </div>
        </div>
        {loading ? (
          <div className="p-5">
            <SkeletonTable rows={8} cols={4} />
          </div>
        ) : error ? (
          <EmptyState icon="alert" title="Metadata Query Failed" msg={error} />
        ) : pagedRecords.length === 0 ? (
          <EmptyState
            icon="code"
            title="No Components Found"
            msg={
              supportsObjectFilter && objectParam
                ? `No ${currentTabMeta.label} associated with ${objectParam} in this Sandbox.`
                : `No ${currentTabMeta.label} matched your filter in this Sandbox.`
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    {currentTabMeta.cols.map((col) => (
                      <th key={col} className={TH_CLS}>
                        {col}
                      </th>
                    ))}
                    <th className={TH_CLS}>Inspect</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRecords.map((row, idx) => (
                    <tr key={row.Id || row.ApiName || idx} className={TBODY_TR_CLS}>
                      {currentTabMeta.cols.map((col) => (
                        <td key={col} className={`${TD_CLS} text-[13px] max-w-[280px] truncate`}>
                          {formatCell(getNestedValue(row, col))}
                        </td>
                      ))}
                      <td className={TD_CLS}>
                        <button
                          type="button"
                          className={btnClass('secondary', { sm: true })}
                          onClick={() => openInspectModal(row)}
                        >
                          <Icon name="code" size={14} /> View Source / JSON
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-[#edf2f5]">
              <PaginationBar
                page={safePage}
                pages={pages}
                total={sorted.length}
                limit={pageSize}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </Card>

      {inspectRow && (
        <Modal
          title={inspectRow.Name || inspectRow.Label || inspectRow.DeveloperName || inspectRow.ValidationName || 'Component Details'}
          wide
          closeLabel="Close"
          onClose={() => setInspectRow(null)}
        >
          <div className="space-y-4">
            {loadingDetail ? <div className="text-[12.5px] text-[#4d595e]">Fetching live component source / formula...</div> : null}
            {inspectRow.Body ? (
              <div>
                <div className="text-[12px] font-bold text-[#4d595e] mb-1.5">Apex Source Code</div>
                <pre className="p-4 rounded-[10px] bg-[#0f172a] text-[#e2e8f0] text-[12px] font-mono overflow-x-auto max-h-[380px]">
                  {inspectRow.Body}
                </pre>
              </div>
            ) : null}
            {inspectRow.Metadata ? (
              <div>
                <div className="text-[12px] font-bold text-[#4d595e] mb-1.5">Metadata Definition</div>
                <pre className="p-4 rounded-[10px] bg-[#f8fbfc] border border-[#dce6ec] text-[#1b2124] text-[12px] font-mono overflow-x-auto max-h-[260px]">
                  {JSON.stringify(inspectRow.Metadata, null, 2)}
                </pre>
              </div>
            ) : null}
            <div>
              <div className="text-[12px] font-bold text-[#4d595e] mb-1.5">Full Metadata Payload</div>
              <pre className="p-4 rounded-[10px] bg-[#f8fbfc] border border-[#dce6ec] text-[#1b2124] text-[12px] font-mono overflow-x-auto max-h-[260px]">
                {JSON.stringify(inspectRow, null, 2)}
              </pre>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
