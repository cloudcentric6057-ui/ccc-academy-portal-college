import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { adminSalesforceService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Badge, { StatusBadge, VerificationBadge } from '../../components/common/Badge.jsx';
import Tabs from '../../components/common/Tabs.jsx';
import Icon from '../../components/common/Icon.jsx';
import Modal from '../../components/common/Modal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import { SkeletonCards, SkeletonTable } from '../../components/common/Skeleton.jsx';
import { btnClass, GRID_2, INPUT_CLS, KV_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

const META_MODULES = [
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

const ALL_TABS = [
  { id: 'overview', label: 'Dashboard Overview' },
  { id: 'objects', label: 'Objects, Details & Fields' },
  { id: 'records', label: 'Salesforce Records' },
  ...META_MODULES.map((m) => ({ id: m.id, label: m.label })),
];

const getNested = (obj, path) =>
  path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);

export default function AdminStudentSandboxPage() {
  const { id: studentId } = useParams();
  const navigate = useNavigate();
  const showToast = useToast();

  const [section, setSection] = useState('overview');
  const [studentList, setStudentList] = useState([]);
  const [overviewData, setOverviewData] = useState(null);
  const [loadingOverview, setLoadingOverview] = useState(true);
  const [syncing, setSyncing] = useState(false);

  // Objects & Fields state
  const [objType, setObjType] = useState('all');
  const [objSearch, setObjSearch] = useState('');
  const [objPage, setObjPage] = useState(1);
  const [objectsData, setObjectsData] = useState({ objects: [], total: 0, totalObjects: 0 });
  const [loadingObjects, setLoadingObjects] = useState(false);
  const [selectedObj, setSelectedObj] = useState('Student__c');
  const [describeData, setDescribeData] = useState(null);
  const [loadingDescribe, setLoadingDescribe] = useState(false);
  const [fieldSearch, setFieldSearch] = useState('');
  const [fieldType, setFieldType] = useState('');
  const [fieldPage, setFieldPage] = useState(1);

  // Records state
  const [recObj, setRecObj] = useState('');
  const [recSearch, setRecSearch] = useState('');
  const [recFilterField, setRecFilterField] = useState('');
  const [recFilterValue, setRecFilterValue] = useState('');
  const [recSortDir, setRecSortDir] = useState('DESC');
  const [recPage, setRecPage] = useState(1);
  const [recordsData, setRecordsData] = useState(null);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [recordError, setRecordError] = useState('');
  const [recordModal, setRecordModal] = useState(null);

  // Metadata module state
  const [metaSearch, setMetaSearch] = useState('');
  const [metaStatus, setMetaStatus] = useState('all');
  const [metaRtObj, setMetaRtObj] = useState('');
  const [metaPage, setMetaPage] = useState(1);
  const [metaData, setMetaData] = useState({ records: [], totalSize: 0 });
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [metaError, setMetaError] = useState('');
  const [metaModal, setMetaModal] = useState(null);

  useEffect(() => {
    adminSalesforceService
      .monitoring({ limit: 100 })
      .then((res) => setStudentList(res?.items || []))
      .catch(() => {});
  }, []);

  const loadOverview = async (refresh = false) => {
    setLoadingOverview(true);
    try {
      const res = await adminSalesforceService.studentOverview(studentId, refresh);
      setOverviewData(res);
      if (res?.salesforceSummary?.counts?.sampleObjectName) {
        setSelectedObj(res.salesforceSummary.counts.sampleObjectName);
      }
      if (refresh) {
        showToast(`Synced live Sandbox metadata for ${res?.student?.fullName || 'Student'}.`);
      }
    } catch (e) {
      showToast(e?.message || 'Unable to load student Sandbox overview.', 'error');
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    setSection('overview');
    setDescribeData(null);
    setRecordsData(null);
    loadOverview(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  const loadObjects = async (refresh = false) => {
    setLoadingObjects(true);
    try {
      const res = await adminSalesforceService.studentObjects(studentId, {
        type: objType === 'all' ? undefined : objType,
        search: objSearch.trim() || undefined,
        sortBy: 'label',
        sortDir: 'ASC',
        refresh: refresh ? 'true' : undefined,
      });
      setObjectsData(res || { objects: [], total: 0 });
      const objs = res?.objects || [];
      if (objs.length > 0 && !objs.some((o) => o.name === selectedObj)) {
        const pref = objs.find((o) => o.name === 'Student__c') || objs.find((o) => o.custom) || objs[0];
        setSelectedObj(pref.name);
      }
      if (!recObj && objs.length > 0) {
        const q = objs.filter((o) => o.queryable);
        const pref = q.find((o) => o.name === 'Student__c') || q.find((o) => o.custom) || q.find((o) => o.name === 'Account') || q[0];
        if (pref) setRecObj(pref.name);
      }
    } catch (e) {
      showToast(e?.message || 'Unable to load Sandbox objects.', 'error');
    } finally {
      setLoadingObjects(false);
    }
  };

  const loadDescribe = async (apiName, refresh = false) => {
    if (!apiName) return;
    setLoadingDescribe(true);
    setFieldPage(1);
    try {
      const res = await adminSalesforceService.studentObjectDescribe(studentId, apiName, refresh);
      setDescribeData(res);
    } catch (e) {
      setDescribeData(null);
      showToast(e?.message || `Failed to describe ${apiName}`, 'error');
    } finally {
      setLoadingDescribe(false);
    }
  };

  const loadRecords = async (obj = recObj, p = recPage) => {
    if (!obj) return;
    setLoadingRecords(true);
    setRecordError('');
    try {
      const res = await adminSalesforceService.studentRecords(studentId, obj, {
        search: recSearch.trim() || undefined,
        filterField: recFilterField || undefined,
        filterValue: recFilterValue.trim() || undefined,
        sortDir: recSortDir,
        page: p,
        limit: 20,
      });
      setRecordsData(res);
    } catch (e) {
      setRecordsData(null);
      setRecordError(e?.message || `Unable to query records for ${obj}`);
    } finally {
      setLoadingRecords(false);
    }
  };

  const loadMetadata = async (kind, refresh = false) => {
    setLoadingMeta(true);
    setMetaError('');
    setMetaPage(1);
    try {
      const params = {};
      if (refresh) params.refresh = 'true';
      if (kind === 'record-types' && metaRtObj.trim()) params.sobjectType = metaRtObj.trim();
      const res = await adminSalesforceService.studentMetadata(studentId, kind, params);
      setMetaData(res || { records: [], totalSize: 0 });
    } catch (e) {
      setMetaData({ records: [], totalSize: 0 });
      setMetaError(e?.message || `Failed to query ${kind}`);
    } finally {
      setLoadingMeta(false);
    }
  };

  useEffect(() => {
    if (section === 'objects') {
      loadObjects(false);
    } else if (section === 'records') {
      if (!objectsData?.objects?.length) loadObjects(false);
      else if (recObj) loadRecords(recObj, recPage);
    } else if (META_MODULES.some((m) => m.id === section)) {
      loadMetadata(section, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, objType]);

  useEffect(() => {
    if (section === 'objects' && selectedObj) {
      loadDescribe(selectedObj, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedObj, section]);

  useEffect(() => {
    if (section === 'records' && recObj) {
      loadRecords(recObj, recPage);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recObj, recPage, recSortDir]);

  if (loadingOverview) {
    return (
      <div className="w-full space-y-5">
        <PageHeader title="Student Sandbox Inspector" sub="Loading student Sandbox dashboard..." />
        <SkeletonCards count={4} />
      </div>
    );
  }

  const student = overviewData?.student;
  const sfConn = overviewData?.salesforceConnection || overviewData?.salesforceSummary?.salesforceConnection || {};
  const sf = overviewData?.salesforceSummary || {};
  const sfVerified = sfConn.verified ?? sf.verified ?? sf.connected ?? false;
  const counts = sfVerified && sf.counts ? sf.counts : {};
  const sandbox = student?.assignedSandbox;

  const displayCount = (v) => (sfVerified ? v ?? 0 : '--');

  const kpiCards = [
    { label: 'Total Objects', val: displayCount(counts.totalObjects), toTab: 'objects' },
    { label: 'Standard Objects', val: displayCount(counts.standardObjects), toTab: 'objects' },
    { label: 'Custom Objects', val: displayCount(counts.customObjects), toTab: 'objects' },
    { label: counts.sampleObjectName ? `${counts.sampleObjectName} Fields` : 'Total Fields', val: displayCount(counts.totalFields ?? counts.sampleObjectFields), toTab: 'objects' },
    { label: 'Apex Classes', val: displayCount(counts.apexClasses), toTab: 'apex-classes' },
    { label: 'Apex Triggers', val: displayCount(counts.apexTriggers), toTab: 'apex-triggers' },
    { label: 'Flows', val: displayCount(counts.flows), toTab: 'flows' },
    { label: 'Validation Rules', val: displayCount(counts.validationRules), toTab: 'validation-rules' },
    { label: 'Record Types', val: displayCount(counts.recordTypes), toTab: 'record-types' },
    { label: 'Profiles', val: displayCount(counts.profiles), toTab: 'profiles' },
    { label: 'Permission Sets', val: displayCount(counts.permissionSets), toTab: 'permission-sets' },
    { label: 'Custom Tabs', val: displayCount(counts.customTabs), toTab: 'custom-tabs' },
    { label: 'Aura Components', val: displayCount(counts.auraComponents), toTab: 'aura' },
    { label: 'LWC Components', val: displayCount(counts.lwcComponents), toTab: 'lwc' },
  ];

  // Pagination & filtering helpers for Objects, Fields, and Metadata
  const objPageSize = 15;
  const objTotalPages = Math.max(1, Math.ceil((objectsData.objects?.length || 0) / objPageSize));
  const safeObjPage = Math.min(objPage, objTotalPages);
  const pagedObjs = (objectsData.objects || []).slice((safeObjPage - 1) * objPageSize, safeObjPage * objPageSize);

  const uniqueFieldTypes = Array.from(new Set((describeData?.fields || []).map((f) => f.type))).sort();
  const filteredFields = (describeData?.fields || []).filter((f) => {
    if (fieldType && f.type !== fieldType) return false;
    if (!fieldSearch.trim()) return true;
    const q = fieldSearch.toLowerCase();
    return f.name?.toLowerCase().includes(q) || f.label?.toLowerCase().includes(q) || f.type?.toLowerCase().includes(q);
  });
  const fieldPageSize = 20;
  const fieldTotalPages = Math.max(1, Math.ceil(filteredFields.length / fieldPageSize));
  const safeFieldPage = Math.min(fieldPage, fieldTotalPages);
  const pagedFields = filteredFields.slice((safeFieldPage - 1) * fieldPageSize, safeFieldPage * fieldPageSize);

  const activeMetaDef = META_MODULES.find((m) => m.id === section);
  const filteredMeta = (metaData?.records || []).filter((r) => {
    if (metaStatus !== 'all') {
      const flag = r.IsActive ?? r.Active ?? (r.Status ? r.Status === 'Active' : undefined);
      if (flag !== undefined) {
        if (metaStatus === 'active' && !flag) return false;
        if (metaStatus === 'inactive' && flag) return false;
      }
    }
    if (!metaSearch.trim()) return true;
    return JSON.stringify(r).toLowerCase().includes(metaSearch.toLowerCase());
  });
  const metaPageSize = 25;
  const metaTotalPages = Math.max(1, Math.ceil(filteredMeta.length / metaPageSize));
  const safeMetaPage = Math.min(metaPage, metaTotalPages);
  const pagedMeta = filteredMeta.slice((safeMetaPage - 1) * metaPageSize, safeMetaPage * metaPageSize);

  const queryableObjects = (objectsData.objects || []).filter((o) => o.queryable);

  return (
    <div className="w-full space-y-5">
      <Link className="inline-flex items-center gap-1 font-semibold text-[13px] text-[#4d595e]" to="/admin/sandbox-monitoring">
        <Icon name="chevL" size={16} /> Back to Student Sandbox Monitoring
      </Link>

      <PageHeader
        title={`${student?.fullName || 'Student'} — Sandbox Inspector`}
        sub={
          sandbox
            ? `Isolated Sandbox: ${sandbox.name} (${sandbox.orgId}) · SF User: ${student?.salesforceUsername || '—'}`
            : 'No Sandbox Assigned'
        }
        actions={
          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            {studentList.length > 0 && (
              <SearchableSelect
                aria-label="Switch Student"
                className={`${SELECT_CLS} !w-full sm:!w-56 !min-h-[38px] !py-1.5 text-[12.5px]`}
                value={studentId}
                searchPlaceholder="Search student..."
                onChange={(e) => navigate(`/admin/students/${e.target.value}/salesforce`)}
              >
                {studentList.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.fullName} ({st.studentId})
                  </option>
                ))}
              </SearchableSelect>
            )}
            <button
              type="button"
              className={btnClass('primary', { loading: syncing })}
              disabled={syncing || !sandbox}
              onClick={async () => {
                setSyncing(true);
                await loadOverview(true);
                setSyncing(false);
              }}
            >
              <Icon name="refresh" size={16} /> Sync Student Sandbox
            </button>
          </div>
        }
      />

      <Card>
        <Tabs tabs={ALL_TABS} active={section} onChange={setSection} />
      </Card>

      {section === 'overview' && (
        <div className="space-y-5">
          {sf.error && (
            <div className="rounded-[12px] border border-[#f5d089] bg-[#fff9eb] px-5 py-4 text-[13px] text-[#7d5200]">
              <b>Sandbox Notice:</b> {sf.error}
            </div>
          )}

          <Card
            title="Salesforce Sandbox Metadata Summary"
            sub={
              sfVerified
                ? sf.syncedAt
                  ? `Source: ${sf.source || 'CACHE'} · Last Synced ${new Date(sf.syncedAt).toLocaleString()}`
                  : 'Click Sync Student Sandbox to fetch live counts'
                : 'Metadata withheld until the student connects and verifies their Salesforce Sandbox'
            }
            actions={
              <VerificationBadge
                status={sfConn.status || (sfVerified ? 'VERIFIED' : 'PENDING_VERIFICATION')}
                label={sfConn.statusLabel}
              />
            }
          >
            <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-7">
              {kpiCards.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setSection(c.toTab)}
                  className="text-left rounded-[12px] border border-[#e7eef2] bg-[#fafcfd] px-3.5 py-3 hover:border-[#3385f0] hover:bg-[#f2f7fe] transition-colors"
                >
                  <div className="text-[11.5px] font-semibold text-[#4d595e] truncate">{c.label}</div>
                  <div className="text-[22px] font-extrabold text-[#1b2124] tabular-nums mt-1">{c.val}</div>
                </button>
              ))}
            </div>
          </Card>

          <div className={GRID_2}>
            <Card title="Student Profile & Verification">
              <dl className={KV_CLS}>
                <dt>Student ID</dt><dd className="font-mono">{student?.studentId}</dd>
                <dt>Email</dt><dd>{student?.email}</dd>
                <dt>College / Batch</dt><dd>{student?.college?.name} · {student?.batch?.code}</dd>
                <dt>Trainer</dt><dd>{student?.trainer?.fullName || 'Unassigned'}</dd>
                <dt>SF Username</dt><dd className="font-mono text-[12px]">{student?.salesforceUsername}</dd>
                <dt>SF User ID</dt><dd className="font-mono text-[12px]">{student?.salesforceUserId || 'Pending OAuth'}</dd>
                <dt>Account / Login</dt>
                <dd className="flex gap-1.5"><StatusBadge status={student?.status} /><VerificationBadge status={student?.verificationStatus} /></dd>
              </dl>
            </Card>
            <Card title="Assigned Sandbox Configuration">
              {sandbox ? (
                <dl className={KV_CLS}>
                  <dt>Sandbox Name</dt><dd><b>{sandbox.name}</b></dd>
                  <dt>Organization ID</dt><dd className="font-mono text-[12px]">{sandbox.orgId}</dd>
                  <dt>Instance URL</dt><dd className="font-mono text-[12px] break-all">{sandbox.instanceUrl}</dd>
                  <dt>API Version</dt><dd>{sandbox.configuration?.apiVersion || 'v66.0'}</dd>
                  <dt>Test Status</dt><dd>{sandbox.configuration?.lastTestStatus || 'Not tested'}</dd>
                  <dt>Last Tested</dt><dd>{sandbox.configuration?.lastTestedAt ? new Date(sandbox.configuration.lastTestedAt).toLocaleString() : '—'}</dd>
                </dl>
              ) : (
                <EmptyState icon="cloud" title="No Sandbox Assigned" msg="Assign a Sandbox before inspecting metadata." />
              )}
            </Card>
          </div>
        </div>
      )}

      {section === 'objects' && (
        <div className="grid grid-cols-1 lg:grid-cols-[440px_minmax(0,1fr)] gap-5 items-start">
          <Card title={`Objects (${objectsData.total || 0})`} sub={`${objectsData.standardObjectsCount || 0} Std · ${objectsData.customObjectsCount || 0} Custom`} flush>
            <div className="p-4 space-y-2.5 border-b border-[#edf2f5]">
              <Tabs
                tabs={[
                  { id: 'all', label: 'All' },
                  { id: 'standard', label: 'Standard' },
                  { id: 'custom', label: 'Custom (__c)' },
                ]}
                active={objType}
                onChange={(t) => {
                  setObjType(t);
                  setObjPage(1);
                }}
              />
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setObjPage(1); loadObjects(false); }}>
                <input
                  type="search"
                  className={`${INPUT_CLS} !min-h-[34px] !py-1`}
                  placeholder="Search objects..."
                  value={objSearch}
                  onChange={(e) => setObjSearch(e.target.value)}
                />
                <button type="submit" className={btnClass('primary', { sm: true })}>Go</button>
              </form>
            </div>
            {loadingObjects ? (
              <div className="p-4"><SkeletonTable rows={6} cols={2} /></div>
            ) : (
              <>
                <div className="divide-y divide-[#edf2f5]">
                  {pagedObjs.map((o) => (
                    <button
                      key={o.name}
                      type="button"
                      onClick={() => setSelectedObj(o.name)}
                      className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 border-0 ${
                        selectedObj === o.name ? 'bg-[#e6f0fe] text-[#1259b8]' : 'bg-white hover:bg-[#f7fafc]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-bold truncate">{o.label}</div>
                        <div className="text-[11px] font-mono text-[#4d595e] truncate">{o.name} {o.keyPrefix ? `· ${o.keyPrefix}` : ''}</div>
                      </div>
                      <Badge tone={o.custom ? 'purple' : 'blue'}>{o.custom ? 'Custom' : 'Std'}</Badge>
                    </button>
                  ))}
                </div>
                <PaginationBar page={safeObjPage} pages={objTotalPages} total={objectsData.objects?.length || 0} limit={objPageSize} onPageChange={setObjPage} />
              </>
            )}
          </Card>

          <div className="space-y-5 min-w-0">
            {loadingDescribe ? (
              <Card><SkeletonTable rows={6} cols={4} /></Card>
            ) : describeData ? (
              <>
                <Card title={`Object Details: ${describeData.label} (${describeData.name})`} sub={`DurableId: ${describeData.durableId || '—'} · Prefix: ${describeData.keyPrefix || '—'}`}>
                  <dl className={KV_CLS}>
                    <dt>Object Label</dt><dd>{describeData.label}</dd>
                    <dt>API Name</dt><dd className="font-mono">{describeData.name}</dd>
                    <dt>Durable ID</dt><dd className="font-mono text-[12px]">{describeData.durableId || '—'}</dd>
                    <dt>Key Prefix</dt><dd className="font-mono">{describeData.keyPrefix || '—'}</dd>
                    <dt>Category</dt><dd><Badge tone={describeData.custom ? 'purple' : 'blue'}>{describeData.custom ? 'Custom Object' : 'Standard Object'}</Badge></dd>
                    <dt>Total Fields</dt><dd>{describeData.fields?.length || 0}</dd>
                  </dl>
                </Card>

                <Card
                  title={`Object Fields (${filteredFields.length})`}
                  actions={
                    <div className="flex gap-2 flex-wrap w-full sm:w-auto">
                      <SearchableSelect className={`${SELECT_CLS} !w-full sm:!w-36 !min-h-[34px] !py-1 text-[12px]`} value={fieldType} searchPlaceholder="Search type..." onChange={(e) => { setFieldType(e.target.value); setFieldPage(1); }}>
                        <option value="">All Types</option>
                        {uniqueFieldTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                      </SearchableSelect>
                      <input type="search" className={`${INPUT_CLS} !w-full sm:!w-44 !min-h-[34px] !py-1 text-[12px]`} placeholder="Filter fields..." value={fieldSearch} onChange={(e) => { setFieldSearch(e.target.value); setFieldPage(1); }} />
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
                          <th className={TH_CLS}>Relationships / Picklists</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pagedFields.map((f) => (
                          <tr key={f.name} className={TBODY_TR_CLS}>
                            <td className={`${TD_CLS} font-semibold`}>{f.label}</td>
                            <td className={`${TD_CLS} font-mono text-[12px]`}>{f.name}</td>
                            <td className={TD_CLS}><Badge tone={f.custom ? 'purple' : 'blue'}>{f.type}{f.length ? ` (${f.length})` : ''}</Badge></td>
                            <td className={TD_CLS}>
                              <div className="flex gap-1 flex-wrap">
                                {f.required && <Badge tone="red">Required</Badge>}
                                {f.unique && <Badge tone="purple">Unique</Badge>}
                                {f.externalId && <Badge tone="teal">ExternalID</Badge>}
                              </div>
                            </td>
                            <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>
                              {f.referenceTo?.length ? `${f.relationshipName || 'Ref'} -> ${f.referenceTo.join(', ')}` : f.picklistValues?.length ? `${f.picklistValues.length} values` : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <PaginationBar page={safeFieldPage} pages={fieldTotalPages} total={filteredFields.length} limit={fieldPageSize} onPageChange={setFieldPage} />
                </Card>
              </>
            ) : (
              <Card><EmptyState icon="database" title="Select an Object" msg="Pick any Standard or Custom object on the left to inspect its details and fields." /></Card>
            )}
          </div>
        </div>
      )}

      {section === 'records' && (
        <Card
          title={recordsData?.object ? `${recordsData.object.label} (${recordsData.total || 0} records)` : 'Salesforce Records Inspector'}
          sub="Query, filter, inspect, and export authorized records from this student's Sandbox"
          actions={
            recObj ? (
              <a
                href={adminSalesforceService.studentRecordsExportUrl(studentId, recObj, {
                  search: recSearch,
                  filterField: recFilterField,
                  filterValue: recFilterValue,
                  sortDir: recSortDir,
                })}
                className={btnClass('secondary', { sm: true })}
              >
                <Icon name="download" size={14} /> Export CSV
              </a>
            ) : null
          }
          flush
        >
          <div className="p-4 flex gap-2.5 flex-wrap items-center border-b border-[#edf2f5]">
            <SearchableSelect
              className={`${SELECT_CLS} !w-full sm:!w-56 !min-h-[36px] !py-1.5 text-[12.5px]`}
              value={recObj}
              searchPlaceholder="Search object..."
              onChange={(e) => {
                setRecObj(e.target.value);
                setRecPage(1);
                setRecFilterField('');
                setRecFilterValue('');
              }}
            >
              <option value="">Select Queryable Object...</option>
              {queryableObjects.map((o) => <option key={o.name} value={o.name}>{o.label} ({o.name})</option>)}
            </SearchableSelect>
            <input
              type="search"
              className={`${INPUT_CLS} !w-full sm:!w-56 !min-h-[36px] !py-1.5`}
              placeholder="Search records..."
              value={recSearch}
              onChange={(e) => setRecSearch(e.target.value)}
            />
            {recordsData?.columns?.length > 0 && (
              <>
                <SearchableSelect className={`${SELECT_CLS} !w-full sm:!w-40 !min-h-[36px] !py-1.5 text-[12.5px]`} value={recFilterField} searchPlaceholder="Search field..." onChange={(e) => setRecFilterField(e.target.value)}>
                  <option value="">Filter Field...</option>
                  {recordsData.columns.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </SearchableSelect>
                <input
                  className={`${INPUT_CLS} !w-full sm:!w-36 !min-h-[36px] !py-1.5`}
                  placeholder="Equals value..."
                  value={recFilterValue}
                  onChange={(e) => setRecFilterValue(e.target.value)}
                />
              </>
            )}
            <select className={`${SELECT_CLS} !w-full sm:!w-24 !min-h-[36px] !py-1.5 text-[12.5px]`} value={recSortDir} onChange={(e) => setRecSortDir(e.target.value)}>
              <option value="DESC">Newest</option>
              <option value="ASC">Oldest</option>
            </select>
            <button type="button" className={btnClass('primary', { sm: true })} onClick={() => { setRecPage(1); loadRecords(recObj, 1); }}>
              Query Records
            </button>
          </div>
          {loadingRecords ? (
            <div className="p-5"><SkeletonTable rows={6} cols={5} /></div>
          ) : recordError ? (
            <EmptyState icon="alert" title="Record Query Unavailable" msg={recordError} />
          ) : !recordsData?.records?.length ? (
            <EmptyState icon="file" title="No Records Returned" msg="Select a queryable object or adjust your filters." />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      {(recordsData.columns || []).map((c) => <th key={c.name} className={TH_CLS}>{c.label || c.name}</th>)}
                      <th className={TH_CLS}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recordsData.records.map((rec, idx) => (
                      <tr key={rec.Id || idx} className={TBODY_TR_CLS}>
                        {(recordsData.columns || []).map((c) => (
                          <td key={c.name} className={`${TD_CLS} text-[12.5px] max-w-[220px] truncate`}>
                            {rec[c.name] === null || rec[c.name] === undefined ? '—' : String(rec[c.name])}
                          </td>
                        ))}
                        <td className={TD_CLS}>
                          <button
                            type="button"
                            className={btnClass('secondary', { sm: true })}
                            onClick={async () => {
                              try {
                                const detail = await adminSalesforceService.studentRecordDetail(studentId, recObj, rec.Id);
                                setRecordModal(detail);
                              } catch (e) {
                                showToast(e?.message || 'Unable to load record detail', 'error');
                              }
                            }}
                          >
                            Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar page={recordsData.page || 1} pages={recordsData.pages || 1} total={recordsData.total || 0} limit={recordsData.limit || 20} onPageChange={setRecPage} />
            </>
          )}
        </Card>
      )}

      {activeMetaDef && (
        <Card
          title={`${activeMetaDef.label} (${filteredMeta.length})`}
          sub={`Source: ${metaData.source || 'CACHE'}${metaData.syncedAt ? ` · Updated ${new Date(metaData.syncedAt).toLocaleString()}` : ''}`}
          actions={
            <button type="button" className={btnClass('secondary', { sm: true })} onClick={() => loadMetadata(section, true)}>
              <Icon name="refresh" size={14} /> Refresh Live
            </button>
          }
          flush
        >
          <div className="p-4 flex gap-2.5 flex-wrap items-center border-b border-[#edf2f5]">
            <input
              type="search"
              className={`${INPUT_CLS} !w-full sm:!w-72 !min-h-[36px] !py-1.5`}
              placeholder={`Search ${activeMetaDef.label}...`}
              value={metaSearch}
              onChange={(e) => { setMetaSearch(e.target.value); setMetaPage(1); }}
            />
            <select className={`${SELECT_CLS} !w-full sm:!w-36 !min-h-[36px] !py-1.5 text-[12.5px]`} value={metaStatus} onChange={(e) => { setMetaStatus(e.target.value); setMetaPage(1); }}>
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
            {section === 'record-types' && (
              <form className="flex gap-1.5 flex-wrap w-full sm:w-auto" onSubmit={(e) => { e.preventDefault(); loadMetadata('record-types', false); }}>
                <input className={`${INPUT_CLS} !w-full sm:!w-44 !min-h-[36px] !py-1.5`} placeholder="Object e.g. Student__c" value={metaRtObj} onChange={(e) => setMetaRtObj(e.target.value)} />
                <button type="submit" className={btnClass('secondary', { sm: true })}>Filter Object</button>
              </form>
            )}
          </div>
          {loadingMeta ? (
            <div className="p-5"><SkeletonTable rows={6} cols={4} /></div>
          ) : metaError ? (
            <EmptyState icon="alert" title="Metadata Query Failed" msg={metaError} />
          ) : !pagedMeta.length ? (
            <EmptyState icon="code" title="No Components Found" msg={`No ${activeMetaDef.label} matched your search.`} />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      {activeMetaDef.cols.map((c) => <th key={c} className={TH_CLS}>{c}</th>)}
                      <th className={TH_CLS}>Inspect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedMeta.map((row, idx) => (
                      <tr key={row.Id || row.ApiName || idx} className={TBODY_TR_CLS}>
                        {activeMetaDef.cols.map((c) => {
                          const v = getNested(row, c);
                          return (
                            <td key={c} className={`${TD_CLS} text-[12.5px] max-w-[260px] truncate`}>
                              {typeof v === 'boolean' ? <Badge tone={v ? 'green' : 'neutral'}>{v ? 'Yes' : 'No'}</Badge> : (v ?? '—')}
                            </td>
                          );
                        })}
                        <td className={TD_CLS}>
                          <button
                            type="button"
                            className={btnClass('secondary', { sm: true })}
                            onClick={async () => {
                              setMetaModal(row);
                              if ((section === 'apex-classes' || section === 'validation-rules') && row.Id) {
                                try {
                                  const d = await adminSalesforceService.studentMetadataDetail(studentId, section, row.Id);
                                  if (d) setMetaModal(d);
                                } catch {}
                              }
                            }}
                          >
                            View JSON / Code
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar page={safeMetaPage} pages={metaTotalPages} total={filteredMeta.length} limit={metaPageSize} onPageChange={setMetaPage} />
            </>
          )}
        </Card>
      )}

      {recordModal && (
        <Modal title={`${recordModal.object?.label || 'Record'} (${recordModal.record?.Id || ''})`} wide closeLabel="Close" onClose={() => setRecordModal(null)}>
          <pre className="p-4 rounded-[10px] bg-[#f8fbfc] border border-[#dce6ec] text-[12px] font-mono overflow-x-auto max-h-[420px]">
            {JSON.stringify(recordModal.record, null, 2)}
          </pre>
        </Modal>
      )}

      {metaModal && (
        <Modal title={metaModal.Name || metaModal.Label || metaModal.DeveloperName || metaModal.ValidationName || 'Component Detail'} wide closeLabel="Close" onClose={() => setMetaModal(null)}>
          <div className="space-y-4">
            {metaModal.Body && (
              <pre className="p-4 rounded-[10px] bg-[#0f172a] text-[#e2e8f0] text-[12px] font-mono overflow-x-auto max-h-[360px]">
                {metaModal.Body}
              </pre>
            )}
            <pre className="p-4 rounded-[10px] bg-[#f8fbfc] border border-[#dce6ec] text-[12px] font-mono overflow-x-auto max-h-[280px]">
              {JSON.stringify(metaModal, null, 2)}
            </pre>
          </div>
        </Modal>
      )}
    </div>
  );
}
