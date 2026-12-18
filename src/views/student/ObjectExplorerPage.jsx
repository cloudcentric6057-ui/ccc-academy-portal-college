import React, { useEffect, useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { salesforceService } from '../../services/portal.service.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Badge from '../../components/common/Badge.jsx';
import Tabs from '../../components/common/Tabs.jsx';
import Icon from '../../components/common/Icon.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import { SkeletonTable } from '../../components/common/Skeleton.jsx';
import { btnClass, INPUT_CLS, SELECT_CLS, KV_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

const COUNT_COLUMNS = [
  {
    key: 'fieldsCount',
    label: 'Fields',
    to: (name) => `/student/objects?view=fields&select=${encodeURIComponent(name)}`,
  },
  {
    key: 'recordTypesCount',
    label: 'Record Types',
    to: (name) => `/student/metadata?tab=record-types&object=${encodeURIComponent(name)}`,
  },
  {
    key: 'apexClassesCount',
    label: 'Apex Classes',
    to: (name) => `/student/metadata?tab=apex-classes&object=${encodeURIComponent(name)}`,
  },
  {
    key: 'apexTriggersCount',
    label: 'Apex Triggers',
    to: (name) => `/student/metadata?tab=apex-triggers&object=${encodeURIComponent(name)}`,
  },
  {
    key: 'flowsCount',
    label: 'Flows',
    to: (name) => `/student/metadata?tab=flows&object=${encodeURIComponent(name)}`,
  },
  {
    key: 'validationRulesCount',
    label: 'Validation Rules',
    to: (name) => `/student/metadata?tab=validation-rules&object=${encodeURIComponent(name)}`,
  },
];

export default function ObjectExplorerPage() {
  const [searchParams] = useSearchParams();
  const viewParam = searchParams.get('view');
  const preselected = searchParams.get('select') || '';
  const viewMode = viewParam === 'details' || viewParam === 'fields' ? viewParam : 'all';

  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('label');
  const [sortDir, setSortDir] = useState('ASC');
  const [objPage, setObjPage] = useState(1);

  const [objectsData, setObjectsData] = useState({ sandbox: null, total: 0, totalObjects: 0, objects: [], source: 'CACHE', syncedAt: null });
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState('');
  const [countsByObject, setCountsByObject] = useState({});
  const [loadingCounts, setLoadingCounts] = useState(false);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const forceCountsRefreshRef = useRef(false);

  const [selectedName, setSelectedName] = useState(preselected);
  const [describe, setDescribe] = useState(null);
  const [loadingDescribe, setLoadingDescribe] = useState(false);
  const [describeError, setDescribeError] = useState('');

  const [fieldSearch, setFieldSearch] = useState('');
  const [fieldTypeFilter, setFieldTypeFilter] = useState('');
  const [fieldPage, setFieldPage] = useState(1);

  useEffect(() => {
    if (preselected) setSelectedName(preselected);
  }, [preselected]);

  const loadObjects = async (t = typeFilter, q = search, refresh = false) => {
    setLoadingList(true);
    setListError('');
    if (refresh) {
      forceCountsRefreshRef.current = true;
      setCountsByObject({});
      setRefreshNonce((n) => n + 1);
    }
    try {
      const res = await salesforceService.listObjects({
        type: t === 'all' ? undefined : t,
        search: q.trim() || undefined,
        sortBy,
        sortDir,
        refresh: refresh ? 'true' : undefined,
      });
      setObjectsData(res);
      if (!selectedName && res?.objects?.length > 0) {
        const preferred =
          res.objects.find((o) => o.name === 'Student__c') ||
          res.objects.find((o) => o.custom) ||
          res.objects[0];
        setSelectedName(preferred.name);
      }
    } catch (e) {
      setListError(e?.message || 'Unable to load Salesforce objects for your Sandbox');
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    loadObjects(typeFilter, search, false);
    setObjPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, sortBy, sortDir]);

  const loadDescribe = async (name, refresh = false) => {
    if (!name) return;
    setLoadingDescribe(true);
    setDescribeError('');
    setFieldPage(1);
    try {
      const res = await salesforceService.describeObject(name, refresh);
      setDescribe(res);
    } catch (e) {
      setDescribe(null);
      setDescribeError(e?.message || `Failed to describe ${name}`);
    } finally {
      setLoadingDescribe(false);
    }
  };

  useEffect(() => {
    if (viewMode !== 'all' && selectedName) {
      loadDescribe(selectedName, false);
    }
  }, [selectedName, viewMode]);

  const objPageSize = 25;
  const objTotalPages = Math.max(1, Math.ceil((objectsData.objects?.length || 0) / objPageSize));
  const safeObjPage = Math.min(objPage, objTotalPages);
  const pagedObjects = (objectsData.objects || []).slice((safeObjPage - 1) * objPageSize, safeObjPage * objPageSize);
  const pagedNamesKey = pagedObjects.map((o) => o.name).join(',');
  const activeSandboxId = objectsData?.sandbox?.id || '';

  useEffect(() => {
    setCountsByObject({});
  }, [activeSandboxId]);

  useEffect(() => {
    if (viewMode !== 'all' || !pagedNamesKey || typeof salesforceService.objectCounts !== 'function') {
      return undefined;
    }
    let cancelled = false;
    const names = pagedNamesKey.split(',').filter(Boolean);
    const shouldRefresh = forceCountsRefreshRef.current;
    forceCountsRefreshRef.current = false;

    setLoadingCounts(true);
    salesforceService
      .objectCounts(names, shouldRefresh)
      .then((res) => {
        if (cancelled) return;
        if (res?.counts) {
          setCountsByObject((prev) => ({ ...prev, ...res.counts }));
        }
      })
      .catch(() => {
        // Keep table usable even if counts request fails transiently
      })
      .finally(() => {
        if (!cancelled) setLoadingCounts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [viewMode, pagedNamesKey, activeSandboxId, refreshNonce]);

  const uniqueFieldTypes = Array.from(new Set((describe?.fields || []).map((f) => f.type))).sort();
  const filteredFields = (describe?.fields || []).filter((f) => {
    if (fieldTypeFilter && f.type !== fieldTypeFilter) return false;
    if (!fieldSearch.trim()) return true;
    const term = fieldSearch.toLowerCase();
    return (
      f.name?.toLowerCase().includes(term) ||
      f.label?.toLowerCase().includes(term) ||
      f.type?.toLowerCase().includes(term)
    );
  });

  const fieldPageSize = 25;
  const fieldTotalPages = Math.max(1, Math.ceil(filteredFields.length / fieldPageSize));
  const safeFieldPage = Math.min(fieldPage, fieldTotalPages);
  const pagedFields = filteredFields.slice((safeFieldPage - 1) * fieldPageSize, safeFieldPage * fieldPageSize);

  const headerTitle =
    viewMode === 'details' ? 'Object Details' : viewMode === 'fields' ? 'Object Fields' : 'All Objects';

  const headerSub =
    viewMode === 'all'
      ? `Total Objects: ${objectsData.totalObjects || 0} (${objectsData.standardObjectsCount || 0} Standard · ${objectsData.customObjectsCount || 0} Custom)`
      : viewMode === 'details'
      ? `EntityDefinition & object properties for ${selectedName || 'selected object'}`
      : `Field definitions, data types, and flags for ${selectedName || 'selected object'}`;

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title={headerTitle}
        sub={headerSub}
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            {objectsData?.source && (
              <Badge tone={objectsData.source === 'LIVE' ? 'success' : 'info'}>
                {objectsData.source === 'LIVE' ? 'Live' : 'Cached'}
              </Badge>
            )}
            <button
              type="button"
              className={btnClass('secondary')}
              onClick={() => {
                loadObjects(typeFilter, search, true);
                if (viewMode !== 'all' && selectedName) loadDescribe(selectedName, true);
              }}
            >
              <Icon name="refresh" size={16} /> Refresh {headerTitle}
            </button>
          </div>
        }
      />

      {viewMode === 'all' ? (
        <Card
          title={`All Objects (${objectsData.total || 0})`}
          sub={`${objectsData.standardObjectsCount || 0} standard · ${objectsData.customObjectsCount || 0} custom`}
          flush
        >
          <div className="p-4 flex gap-3 flex-wrap items-center justify-between border-b border-[#edf2f5]">
            <div className="flex gap-2.5 flex-wrap items-center">
              <Tabs
                tabs={[
                  { id: 'all', label: `All (${objectsData.totalObjects || 0})` },
                  { id: 'standard', label: `Standard (${objectsData.standardObjectsCount || 0})` },
                  { id: 'custom', label: `Custom (${objectsData.customObjectsCount || 0})` },
                ]}
                active={typeFilter}
                onChange={setTypeFilter}
              />
              <form
                className="flex gap-2 w-full sm:w-auto flex-wrap"
                onSubmit={(e) => {
                  e.preventDefault();
                  setObjPage(1);
                  loadObjects(typeFilter, search, false);
                }}
              >
                <input
                  type="search"
                  className={`${INPUT_CLS} !w-full sm:!w-64 !min-h-[36px] !py-1.5`}
                  placeholder="Search object name or label..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button type="submit" className={btnClass('primary', { sm: true })}>
                  <Icon name="search" size={14} /> Search
                </button>
              </form>
            </div>
            <div className="flex gap-2 items-center flex-wrap w-full sm:w-auto">
              <SearchableSelect className={`${SELECT_CLS} !w-full sm:!w-auto !min-h-[36px] !py-1.5 text-[12.5px]`} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                <option value="label">Sort by Label</option>
                <option value="name">Sort by API Name</option>
                <option value="custom">Sort by Type</option>
              </SearchableSelect>
              <SearchableSelect className={`${SELECT_CLS} !w-full sm:!w-auto !min-h-[36px] !py-1.5 text-[12.5px]`} value={sortDir} onChange={(e) => setSortDir(e.target.value)}>
                <option value="ASC">ASC</option>
                <option value="DESC">DESC</option>
              </SearchableSelect>
            </div>
          </div>

          {loadingList ? (
            <div className="p-5">
              <SkeletonTable rows={8} cols={9} />
            </div>
          ) : listError ? (
            <EmptyState icon="alert" title="Object List Unavailable" msg={listError} />
          ) : pagedObjects.length === 0 ? (
            <EmptyState icon="database" title="No Matching Objects" msg="Try clearing your search or changing filter tabs." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Object Label</th>
                      <th className={TH_CLS}>API Name</th>
                      <th className={TH_CLS}>Type</th>
                      {COUNT_COLUMNS.map((col) => (
                        <th key={col.key} className={`${TH_CLS} uppercase whitespace-nowrap`}>
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pagedObjects.map((obj) => {
                      const rowCounts = countsByObject[obj.name];
                      return (
                        <tr key={obj.name} className={TBODY_TR_CLS}>
                          <td className={`${TD_CLS} font-bold`}>{obj.label}</td>
                          <td className={`${TD_CLS} font-mono text-[12px]`}>{obj.name}</td>
                          <td className={TD_CLS}>
                            <Badge tone={obj.custom ? 'purple' : 'blue'}>{obj.custom ? 'Custom' : 'Standard'}</Badge>
                          </td>
                          {COUNT_COLUMNS.map((col) => {
                            const val = rowCounts?.[col.key] ?? obj[col.key];
                            return (
                              <td key={col.key} className={TD_CLS}>
                                {val === undefined && loadingCounts ? (
                                  <span
                                    className="inline-block w-6 h-4 rounded bg-[#edf2f5] animate-pulse align-middle"
                                    aria-label={`Loading ${col.label} count`}
                                  />
                                ) : (
                                  <Link
                                    to={col.to(obj.name)}
                                    className="text-[#1a6fe0] font-semibold hover:underline inline-flex items-center px-1.5 py-0.5 rounded hover:bg-[#e6f0fe]/60 transition-colors"
                                    title={`View ${col.label} for ${obj.name}`}
                                  >
                                    {val ?? 0}
                                  </Link>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-5 py-3 border-t border-[#edf2f5]">
                <PaginationBar
                  page={safeObjPage}
                  pages={objTotalPages}
                  total={objectsData.objects?.length || 0}
                  limit={objPageSize}
                  onPageChange={setObjPage}
                />
              </div>
            </>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-5 items-start">
          <Card title={`Select sObject (${objectsData.total || 0})`} flush>
            <div className="p-4 space-y-3 border-b border-[#edf2f5]">
              <Tabs
                tabs={[
                  { id: 'all', label: 'All' },
                  { id: 'standard', label: 'Std' },
                  { id: 'custom', label: 'Custom' },
                ]}
                active={typeFilter}
                onChange={setTypeFilter}
              />
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  loadObjects(typeFilter, search, false);
                }}
              >
                <input
                  type="search"
                  className={INPUT_CLS}
                  placeholder="Filter by API name or label..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <button type="submit" className={btnClass('primary', { icon: true })} aria-label="Search objects">
                  <Icon name="search" size={16} />
                </button>
              </form>
            </div>

            {loadingList ? (
              <div className="p-4">
                <SkeletonTable rows={6} cols={2} />
              </div>
            ) : listError ? (
              <EmptyState icon="alert" title="Object List Unavailable" msg={listError} />
            ) : (
              <div className="max-h-[620px] overflow-y-auto divide-y divide-[#edf2f5]">
                {(objectsData.objects || []).slice(0, 250).map((obj) => {
                  const active = obj.name === selectedName;
                  return (
                    <button
                      key={obj.name}
                      type="button"
                      onClick={() => setSelectedName(obj.name)}
                      className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 transition-colors border-0 ${
                        active ? 'bg-[#e6f0fe] text-[#1259b8]' : 'bg-white hover:bg-[#f7fafc] text-[#1b2124]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold truncate">{obj.label}</div>
                        <div className="text-[11px] font-mono text-[#4d595e] truncate">{obj.name}</div>
                      </div>
                      <Badge tone={obj.custom ? 'purple' : 'neutral'}>{obj.custom ? 'Custom' : 'Std'}</Badge>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          <div className="space-y-5 min-w-0">
            {!selectedName ? (
              <Card>
                <EmptyState icon="database" title="Select an Object" msg="Choose a Salesforce object on the left to inspect its metadata and fields." />
              </Card>
            ) : loadingDescribe ? (
              <Card>
                <SkeletonTable rows={8} cols={4} />
              </Card>
            ) : describeError ? (
              <Card>
                <EmptyState icon="alert" title="Describe Failed" msg={describeError} />
              </Card>
            ) : describe ? (
              <>
                {viewMode === 'details' && (
                  <Card
                    title={`${describe.label} (${describe.name})`}
                    sub={`Plural: ${describe.labelPlural || '—'} · Key Prefix: ${describe.keyPrefix || 'N/A'} · DurableId: ${describe.durableId || '—'}`}
                  >
                    <dl className={KV_CLS}>
                      <dt>Object Label</dt>
                      <dd>{describe.label}</dd>
                      <dt>API Name</dt>
                      <dd className="font-mono">{describe.name}</dd>
                      <dt>Durable ID</dt>
                      <dd className="font-mono text-[12px]">{describe.durableId || '—'}</dd>
                      <dt>Key Prefix</dt>
                      <dd className="font-mono">{describe.keyPrefix || '—'}</dd>
                      <dt>Category</dt>
                      <dd>
                        <Badge tone={describe.custom ? 'purple' : 'blue'}>
                          {describe.custom ? 'Custom Object' : 'Standard Object'}
                        </Badge>
                      </dd>
                      <dt>Total Fields</dt>
                      <dd>{describe.fields?.length || 0}</dd>
                      <dt>Capabilities</dt>
                      <dd className="flex flex-wrap gap-1.5">
                        {describe.queryable ? <Badge tone="green">Queryable</Badge> : null}
                        {describe.createable ? <Badge tone="blue">Createable</Badge> : null}
                        {describe.updateable ? <Badge tone="teal">Updateable</Badge> : null}
                      </dd>
                      <dt>Record Types</dt>
                      <dd>{describe.recordTypes?.length || 0}</dd>
                    </dl>
                  </Card>
                )}

                {viewMode === 'fields' && (
                  <Card
                    title={`${describe.label} (${describe.name}) — Object Fields (${filteredFields.length})`}
                    sub="Field metadata, API types, Required/Nullable/Unique/ExternalID flags, relationships, and picklists"
                    actions={
                      <div className="flex gap-2 flex-wrap w-full sm:w-auto">
                        <SearchableSelect
                          className={`${SELECT_CLS} !w-full sm:!w-44 !min-h-[34px] !py-1.5 text-[12.5px]`}
                          value={fieldTypeFilter}
                          searchPlaceholder="Search data type..."
                          onChange={(e) => {
                            setFieldTypeFilter(e.target.value);
                            setFieldPage(1);
                          }}
                        >
                          <option value="">All Data Types</option>
                          {uniqueFieldTypes.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </SearchableSelect>
                        <input
                          type="search"
                          className={`${INPUT_CLS} !w-full sm:!w-56 !min-h-[34px] !py-1.5 text-[13px]`}
                          placeholder="Filter fields..."
                          value={fieldSearch}
                          onChange={(e) => {
                            setFieldSearch(e.target.value);
                            setFieldPage(1);
                          }}
                        />
                      </div>
                    }
                    flush
                  >
                    <div className="overflow-x-auto">
                      <table className={TABLE_CLS}>
                        <thead>
                          <tr>
                            <th className={TH_CLS}>Field Label</th>
                            <th className={TH_CLS}>API Name</th>
                            <th className={TH_CLS}>Type / Length</th>
                            <th className={TH_CLS}>Flags</th>
                            <th className={TH_CLS}>Relationship / Picklist</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pagedFields.map((f) => (
                            <tr key={f.name} className={TBODY_TR_CLS}>
                              <td className={`${TD_CLS} font-semibold`}>{f.label}</td>
                              <td className={`${TD_CLS} font-mono text-[12px]`}>{f.name}</td>
                              <td className={TD_CLS}>
                                <Badge tone={f.custom ? 'purple' : 'blue'}>
                                  {f.type}
                                  {f.length ? ` (${f.length})` : ''}
                                </Badge>
                              </td>
                              <td className={`${TD_CLS} text-[12px]`}>
                                <div className="flex flex-wrap gap-1">
                                  {f.required ? <Badge tone="red">Required</Badge> : null}
                                  {!f.nillable ? <Badge tone="orange">Not Null</Badge> : <Badge tone="neutral">Nullable</Badge>}
                                  {f.unique ? <Badge tone="purple">Unique</Badge> : null}
                                  {f.externalId ? <Badge tone="teal">External ID</Badge> : null}
                                </div>
                              </td>
                              <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>
                                {f.relationshipName || f.referenceTo?.length ? (
                                  <div className="font-mono text-[11.5px]">
                                    {f.relationshipName ? `${f.relationshipName} → ` : ''}
                                    {f.referenceTo?.join(', ')}
                                  </div>
                                ) : null}
                                {f.picklistValues?.length ? (
                                  <div title={f.picklistValues.map((p) => p.label).join(', ')}>
                                    Picklist ({f.picklistValues.length}):{' '}
                                    {f.picklistValues
                                      .slice(0, 3)
                                      .map((p) => p.label)
                                      .join(', ')}
                                    {f.picklistValues.length > 3 ? '...' : ''}
                                  </div>
                                ) : !f.relationshipName && !f.referenceTo?.length ? (
                                  '—'
                                ) : null}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="px-5 py-3 border-t border-[#edf2f5]">
                      <PaginationBar
                        page={safeFieldPage}
                        pages={fieldTotalPages}
                        total={filteredFields.length}
                        limit={fieldPageSize}
                        onPageChange={setFieldPage}
                      />
                    </div>
                  </Card>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
