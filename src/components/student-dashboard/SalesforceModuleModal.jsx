import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Search, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { salesforceService } from '../../services/portal.service.js';
import Badge from '../common/Badge.jsx';
import EmptyState from '../common/EmptyState.jsx';
import ModalPortal from '../common/ModalPortal.jsx';
import { SkeletonTable } from '../common/Skeleton.jsx';
import { INPUT_CLS, SELECT_CLS } from '../../utils/uiClasses.js';

const MODULE_META = {
  totalObjects: {
    title: 'Salesforce Objects Explorer',
    unit: 'objects',
    isObjectsExplorer: true,
    searchPlaceholder: 'Search objects...',
  },
  apexTriggers: {
    title: 'Apex Triggers',
    tab: 'apex-triggers',
    unit: 'triggers',
    cols: [
      { key: 'Name', label: 'Trigger name', bold: true },
      { key: 'TableEnumOrId', label: 'Object' },
      { key: 'Status', label: 'Status' },
      { key: 'ApiVersion', label: 'API version' },
    ],
  },
  apexClasses: {
    title: 'Apex Classes',
    tab: 'apex-classes',
    unit: 'classes',
    cols: [
      { key: 'Name', label: 'Class name', bold: true },
      { key: 'ApiVersion', label: 'API version' },
      { key: 'Status', label: 'Status' },
      { key: 'LastModifiedDate', label: 'Last modified' },
    ],
  },
  validationRules: {
    title: 'Validation Rules',
    tab: 'validation-rules',
    unit: 'rules',
    cols: [
      { key: 'ValidationName', label: 'Rule name', bold: true },
      { key: 'EntityDefinitionId', label: 'Object' },
      { key: 'Active', label: 'Active', isBool: true },
      { key: 'ErrorMessage', label: 'Error message' },
    ],
  },
  flows: {
    title: 'Flows',
    tab: 'flows',
    unit: 'flows',
    cols: [
      { key: 'Label', label: 'Flow label', bold: true },
      { key: 'ApiName', label: 'API name', mono: true },
      { key: 'ProcessType', label: 'Process type' },
      { key: 'IsActive', label: 'Active', isBool: true },
    ],
  },
  customFields: {
    title: 'Fields of Custom Objects',
    tab: 'custom-fields',
    unit: 'fields',
    cols: [
      { key: 'label', label: 'Field label', bold: true },
      { key: 'name', label: 'API name', mono: true },
      { key: 'objectName', label: 'Object' },
      { key: 'type', label: 'Data type' },
    ],
  },
  recordTypes: {
    title: 'Object Record Types',
    tab: 'record-types',
    unit: 'record types',
    cols: [
      { key: 'Name', label: 'Record type', bold: true },
      { key: 'SobjectType', label: 'Object' },
      { key: 'IsActive', label: 'Active', isBool: true },
    ],
  },
  profiles: {
    title: 'Profiles',
    tab: 'profiles',
    unit: 'profiles',
    cols: [
      { key: 'Name', label: 'Profile name', bold: true },
      { key: 'UserLicense.Name', label: 'User license' },
      { key: 'Id', label: 'Id', mono: true },
    ],
  },
  permissionSets: {
    title: 'Permission Sets',
    tab: 'permission-sets',
    unit: 'permission sets',
    cols: [
      { key: 'Label', label: 'Label', bold: true },
      { key: 'Name', label: 'API name', mono: true },
      { key: 'IsOwnedByProfile', label: 'Owned by profile', isBool: true },
    ],
  },
  customTabs: {
    title: 'Custom Tabs',
    tab: 'custom-tabs',
    unit: 'tabs',
    cols: [
      { key: 'DeveloperName', label: 'Developer name', bold: true },
      { key: 'Id', label: 'Id', mono: true },
      { key: 'Description', label: 'Description' },
    ],
  },
  auraComponents: {
    title: 'Aura Components',
    tab: 'aura',
    unit: 'components',
    cols: [
      { key: 'DeveloperName', label: 'Developer name', bold: true },
      { key: 'MasterLabel', label: 'Master label' },
      { key: 'ApiVersion', label: 'API version' },
    ],
  },
  lwcComponents: {
    title: 'LWC Components',
    tab: 'lwc',
    unit: 'components',
    cols: [
      { key: 'DeveloperName', label: 'Developer name', bold: true },
      { key: 'MasterLabel', label: 'Master label' },
      { key: 'IsExposed', label: 'Exposed', isBool: true },
    ],
  },
};

const FALLBACK_OBJECTS = [
  { name: 'Account', label: 'Account', custom: false, fieldsCount: 62, recordTypesCount: 2, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 1 },
  { name: 'AccountHistory', label: 'Account History', custom: false, fieldsCount: 8, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 0 },
  { name: 'AccountShare', label: 'Account Share', custom: false, fieldsCount: 7, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 0 },
  { name: 'AccountFeed', label: 'Account Feed', custom: false, fieldsCount: 17, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 0 },
  { name: 'AccountChangeEvent', label: 'Account Change Event', custom: false, fieldsCount: 62, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 0 },
  { name: 'Contact', label: 'Contact', custom: false, fieldsCount: 58, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 0 },
  { name: 'ContactHistory', label: 'Contact History', custom: false, fieldsCount: 8, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 0 },
  { name: 'ContactFeed', label: 'Contact Feed', custom: false, fieldsCount: 17, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 0 },
  { name: 'ContactChangeEvent', label: 'Contact Change Event', custom: false, fieldsCount: 58, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 0 },
  { name: 'Lead', label: 'Lead', custom: false, fieldsCount: 54, recordTypesCount: 1, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 2, validationRulesCount: 1 },
  { name: 'Opportunity', label: 'Opportunity', custom: false, fieldsCount: 47, recordTypesCount: 1, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 2, validationRulesCount: 1 },
  { name: 'Placement_Drive__c', label: 'Placement Drive', custom: true, fieldsCount: 18, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 1, validationRulesCount: 0 },
  { name: 'Alumni_Contact__c', label: 'Alumni Contact', custom: true, fieldsCount: 14, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 0 },
  { name: 'Training_Feedback__c', label: 'Training Feedback', custom: true, fieldsCount: 16, recordTypesCount: 0, apexClassesCount: 0, apexTriggersCount: 0, flowsCount: 0, validationRulesCount: 0 },
];

const FALLBACK_METADATA = {
  validationRules: [
    { Id: '03d01', ValidationName: 'Lead_Requires_Email', EntityDefinitionId: 'Lead', Active: true, ErrorMessage: 'Enter an email address before saving the lead.' },
    { Id: '03d02', ValidationName: 'Opportunity_Close_Date_Future', EntityDefinitionId: 'Opportunity', Active: true, ErrorMessage: 'Close date cannot be in the past.' },
    { Id: '03d03', ValidationName: 'Account_Phone_Format', EntityDefinitionId: 'Account', Active: true, ErrorMessage: 'Phone must contain 10 digits.' },
  ],
  flows: [
    { Id: '30101', Label: 'Lead Auto Assignment', ApiName: 'Lead_Auto_Assignment', ProcessType: 'AutoLaunchedFlow', IsActive: true },
    { Id: '30102', Label: 'Placement Notification Flow', ApiName: 'Placement_Notification_Flow', ProcessType: 'AutoLaunchedFlow', IsActive: true },
  ],
  recordTypes: [
    { Id: '01201', Name: 'Campus Lead', SobjectType: 'Lead', IsActive: true },
    { Id: '01202', Name: 'Corporate Account', SobjectType: 'Account', IsActive: true },
  ],
  customFields: [
    { label: 'Company Name', name: 'Company_Name__c', objectName: 'Placement_Drive__c', type: 'string' },
    { label: 'Drive Date', name: 'Drive_Date__c', objectName: 'Placement_Drive__c', type: 'date' },
    { label: 'Graduation Year', name: 'Graduation_Year__c', objectName: 'Alumni_Contact__c', type: 'double' },
    { label: 'Session Rating', name: 'Session_Rating__c', objectName: 'Training_Feedback__c', type: 'picklist' },
  ],
};

function getNestedValue(obj, path) {
  return String(path)
    .split('.')
    .reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function downloadCsv(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [
    headers.map((h) => esc(h.label)).join(','),
    ...rows.map((r) => headers.map((h) => esc(getNestedValue(r, h.key))).join(',')),
  ];
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function SalesforceModuleModal({
  moduleItem,
  studentName = 'Aarav Sharma',
  connected = false,
  totalHint,
  onClose,
}) {
  const meta = MODULE_META[moduleItem?.key] || MODULE_META.validationRules;
  const backdropRef = useRef(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState([]);
  const [countsByObject, setCountsByObject] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    setSearch('');
    setTypeFilter('all');
    setPage(1);
    setError('');
    setLoading(true);

    const load = async () => {
      try {
        if (meta.isObjectsExplorer) {
          if (connected && typeof salesforceService.listObjects === 'function') {
            const res = await salesforceService.listObjects({ sortBy: 'label', sortDir: 'ASC' });
            if (!cancelled) {
              setRows(res?.objects || []);
            }
          } else if (!cancelled) {
            setRows(FALLBACK_OBJECTS);
          }
        } else if (moduleItem?.key === 'customFields') {
          if (connected && typeof salesforceService.listObjects === 'function') {
            const objRes = await salesforceService.listObjects({ type: 'custom' });
            const customObjs = (objRes?.objects || []).slice(0, 5);
            const settled = await Promise.allSettled(
              customObjs.map((o) => salesforceService.describeObject(o.name)),
            );
            const collected = [];
            settled.forEach((s, idx) => {
              if (s.status === 'fulfilled' && Array.isArray(s.value?.fields)) {
                const objName = customObjs[idx].name;
                s.value.fields
                  .filter((f) => f.custom)
                  .forEach((f) => collected.push({ ...f, objectName: objName }));
              }
            });
            if (!cancelled) setRows(collected);
          } else if (!cancelled) {
            setRows(FALLBACK_METADATA.customFields);
          }
        } else if (meta.tab) {
          if (connected && typeof salesforceService.metadata === 'function') {
            const res = await salesforceService.metadata(meta.tab, {});
            if (!cancelled) setRows(res?.records || []);
          } else if (!cancelled) {
            setRows(FALLBACK_METADATA[moduleItem?.key] || []);
          }
        }
      } catch (e) {
        if (!cancelled) {
          setError(e?.message || `Unable to load ${meta.title}`);
          setRows([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [moduleItem?.key, meta.isObjectsExplorer, meta.tab, meta.title, connected]);

  const filteredRows = useMemo(() => {
    let list = rows;
    if (meta.isObjectsExplorer && typeFilter !== 'all') {
      list = list.filter((o) => (typeFilter === 'custom' ? Boolean(o.custom) : !o.custom));
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((r) => JSON.stringify(r).toLowerCase().includes(q));
    }
    return list;
  }, [rows, meta.isObjectsExplorer, typeFilter, search]);

  const pageSize = meta.isObjectsExplorer ? 10 : 10;
  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const pagedObjKey = meta.isObjectsExplorer ? pagedRows.map((o) => o.name).join(',') : '';

  useEffect(() => {
    if (!meta.isObjectsExplorer || !connected || !pagedObjKey) return undefined;
    if (typeof salesforceService.objectCounts !== 'function') return undefined;
    let cancelled = false;
    const names = pagedObjKey.split(',').filter(Boolean);
    salesforceService
      .objectCounts(names, false)
      .then((res) => {
        if (!cancelled && res?.counts) {
          setCountsByObject((prev) => ({ ...prev, ...res.counts }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [meta.isObjectsExplorer, connected, pagedObjKey]);

  const displayTotal = totalHint ?? filteredRows.length;

  const handleExportCsv = () => {
    if (meta.isObjectsExplorer) {
      const enriched = filteredRows.map((obj) => ({
        ...obj,
        typeLabel: obj.custom ? 'Custom' : 'Standard',
        fieldsCount: countsByObject[obj.name]?.fieldsCount ?? obj.fieldsCount ?? 0,
        recordTypesCount: countsByObject[obj.name]?.recordTypesCount ?? obj.recordTypesCount ?? 0,
        apexClassesCount: countsByObject[obj.name]?.apexClassesCount ?? obj.apexClassesCount ?? 0,
        apexTriggersCount: countsByObject[obj.name]?.apexTriggersCount ?? obj.apexTriggersCount ?? 0,
        flowsCount: countsByObject[obj.name]?.flowsCount ?? obj.flowsCount ?? 0,
        validationRulesCount: countsByObject[obj.name]?.validationRulesCount ?? obj.validationRulesCount ?? 0,
      }));
      downloadCsv(
        'salesforce-objects.csv',
        [
          { key: 'label', label: 'Label' },
          { key: 'name', label: 'API Name' },
          { key: 'typeLabel', label: 'Type' },
          { key: 'fieldsCount', label: 'Fields' },
          { key: 'recordTypesCount', label: 'Record Types' },
          { key: 'apexClassesCount', label: 'Apex Classes' },
          { key: 'apexTriggersCount', label: 'Apex Triggers' },
          { key: 'flowsCount', label: 'Flows' },
          { key: 'validationRulesCount', label: 'Validation Rules' },
        ],
        enriched,
      );
      return;
    }

    downloadCsv(
      `${meta.tab || 'metadata'}.csv`,
      meta.cols || [],
      filteredRows,
    );
  };

  const startNum = filteredRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endNum = Math.min(filteredRows.length, safePage * pageSize);

  return (
    <ModalPortal onClose={onClose} backdropRef={backdropRef} zClass="z-[110]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sf-module-modal-title"
        className={`my-auto mx-auto bg-white rounded-[16px] shadow-[var(--shadow-1)] w-full ${
          meta.isObjectsExplorer ? 'max-w-[1060px]' : 'max-w-[920px]'
        } max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden animate-[pop_.2s]`}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3 sm:pb-4 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 id="sf-module-modal-title" className="text-[19px] font-extrabold text-[#1B2124]">
              {meta.title}
            </h2>
            <p className="text-[12.5px] text-[#5C6B73] mt-1">
              {studentName} · Total: <b className="text-[#1B2124]">{displayTotal}</b> {meta.unit}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] hover:text-[#1B2124] bg-transparent border-0 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-4 sm:px-6 pb-3 sm:pb-4 flex items-center justify-between gap-2.5 flex-wrap shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap w-full sm:w-auto flex-1 min-w-0">
            <div className="relative w-full sm:w-auto">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7A8B93] pointer-events-none" />
              <input
                type="search"
                className={`${INPUT_CLS} !pl-9 !w-full sm:!w-72 !min-h-[38px] !py-1.5 !rounded-[10px]`}
                placeholder={meta.searchPlaceholder || 'Search...'}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            {meta.isObjectsExplorer && (
              <select
                className={`${SELECT_CLS} !w-full sm:!w-36 !min-h-[38px] !py-1.5 !rounded-[10px] text-[13px]`}
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter object type"
              >
                <option value="all">All Types</option>
                <option value="standard">Standard</option>
                <option value="custom">Custom</option>
              </select>
            )}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRows.length === 0}
            className="bg-white border border-[#D4DFE5] hover:bg-[#F4F8FA] text-[#1B2124] font-semibold text-[13px] px-3.5 py-2 rounded-[10px] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 w-full sm:w-auto shrink-0"
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Table Body */}
        <div className="flex-1 overflow-y-auto border-t border-[#EDF2F5]">
          {loading ? (
            <div className="p-6">
              <SkeletonTable rows={6} cols={meta.isObjectsExplorer ? 9 : 4} />
            </div>
          ) : error ? (
            <div className="p-6">
              <EmptyState icon="alert" title={`Unable to load ${meta.title}`} msg={error} />
            </div>
          ) : pagedRows.length === 0 ? (
            <div className="p-6">
              <EmptyState icon="database" title="No Matching Records" msg={`No ${meta.title.toLowerCase()} matched your search.`} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-[#F4F8FA] border-b border-[#EDF2F5]">
                    {meta.isObjectsExplorer ? (
                      <>
                        <th className="text-left text-[12px] font-bold text-[#5C6B73] px-5 py-3 whitespace-nowrap">Label</th>
                        <th className="text-left text-[12px] font-bold text-[#5C6B73] px-4 py-3 whitespace-nowrap">API Name</th>
                        <th className="text-left text-[12px] font-bold text-[#5C6B73] px-4 py-3 whitespace-nowrap">Type</th>
                        <th className="text-right text-[12px] font-bold text-[#5C6B73] px-4 py-3 whitespace-nowrap">Fields</th>
                        <th className="text-right text-[12px] font-bold text-[#5C6B73] px-4 py-3 whitespace-nowrap">Record Types</th>
                        <th className="text-right text-[12px] font-bold text-[#5C6B73] px-4 py-3 whitespace-nowrap">Apex Classes</th>
                        <th className="text-right text-[12px] font-bold text-[#5C6B73] px-4 py-3 whitespace-nowrap">Apex Triggers</th>
                        <th className="text-right text-[12px] font-bold text-[#5C6B73] px-4 py-3 whitespace-nowrap">Flows</th>
                        <th className="text-right text-[12px] font-bold text-[#5C6B73] px-5 py-3 whitespace-nowrap">Validation Rules</th>
                      </>
                    ) : (
                      meta.cols.map((col) => (
                        <th
                          key={col.key}
                          className="text-left text-[12px] font-bold text-[#5C6B73] px-5 py-3 whitespace-nowrap"
                        >
                          {col.label}
                        </th>
                      ))
                    )}
                  </tr>
                </thead>
                <tbody>
                  {meta.isObjectsExplorer
                    ? pagedRows.map((obj) => {
                        const rowCounts = countsByObject[obj.name];
                        const fieldsVal = rowCounts?.fieldsCount ?? obj.fieldsCount ?? 0;
                        const rtVal = rowCounts?.recordTypesCount ?? obj.recordTypesCount ?? 0;
                        const apexVal = rowCounts?.apexClassesCount ?? obj.apexClassesCount ?? 0;
                        const trigVal = rowCounts?.apexTriggersCount ?? obj.apexTriggersCount ?? 0;
                        const flowsVal = rowCounts?.flowsCount ?? obj.flowsCount ?? 0;
                        const valRulesVal = rowCounts?.validationRulesCount ?? obj.validationRulesCount ?? 0;
                        const countCell = (val, to) => (
                          <Link
                            to={to}
                            onClick={onClose}
                            className={`!no-underline hover:underline tabular-nums ${
                              Number(val) > 0 ? 'font-extrabold text-[#1B2124] hover:text-[#1A6FE0]' : 'font-medium text-[#5C6B73] hover:text-[#1A6FE0]'
                            }`}
                          >
                            {val}
                          </Link>
                        );

                        return (
                          <tr key={obj.name} className="border-b border-[#EDF2F5] last:border-b-0 hover:bg-[#FAFBFD]">
                            <td className="px-5 py-3.5 text-[13.5px] font-bold text-[#1B2124]">{obj.label}</td>
                            <td className="px-4 py-3.5 text-[12.5px] font-mono text-[#4D595E]">{obj.name}</td>
                            <td className="px-4 py-3.5">
                              <Badge tone={obj.custom ? 'purple' : 'blue'} plain>
                                {obj.custom ? 'Custom' : 'Standard'}
                              </Badge>
                            </td>
                            <td className="px-4 py-3.5 text-right text-[13px]">
                              {countCell(fieldsVal, `/student/objects?view=fields&select=${encodeURIComponent(obj.name)}`)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-[13px]">
                              {countCell(rtVal, `/student/metadata?tab=record-types&object=${encodeURIComponent(obj.name)}`)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-[13px]">
                              {countCell(apexVal, `/student/metadata?tab=apex-classes&object=${encodeURIComponent(obj.name)}`)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-[13px]">
                              {countCell(trigVal, `/student/metadata?tab=apex-triggers&object=${encodeURIComponent(obj.name)}`)}
                            </td>
                            <td className="px-4 py-3.5 text-right text-[13px]">
                              {countCell(flowsVal, `/student/metadata?tab=flows&object=${encodeURIComponent(obj.name)}`)}
                            </td>
                            <td className="px-5 py-3.5 text-right text-[13px]">
                              {countCell(valRulesVal, `/student/metadata?tab=validation-rules&object=${encodeURIComponent(obj.name)}`)}
                            </td>
                          </tr>
                        );
                      })
                    : pagedRows.map((row, idx) => (
                        <tr key={row.Id || row.ApiName || row.name || idx} className="border-b border-[#EDF2F5] last:border-b-0 hover:bg-[#FAFBFD]">
                          {meta.cols.map((col) => {
                            const val = getNestedValue(row, col.key);
                            return (
                              <td
                                key={col.key}
                                className={`px-5 py-3.5 text-[13px] ${
                                  col.bold ? 'font-bold text-[#1B2124]' : col.mono ? 'font-mono text-[#4D595E]' : 'text-[#4D595E]'
                                }`}
                              >
                                {col.isBool ? (
                                  <Badge tone={val ? 'green' : 'neutral'} plain>
                                    {val ? 'Yes' : 'No'}
                                  </Badge>
                                ) : val === null || val === undefined || val === '' ? (
                                  '—'
                                ) : (
                                  String(val)
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer Pagination */}
        <div className="px-6 py-3.5 border-t border-[#EDF2F5] bg-white flex items-center justify-between gap-3 flex-wrap">
          <div className="text-[12.5px] text-[#5C6B73]">
            Showing {startNum}–{endNum} of {filteredRows.length}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous page"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] disabled:opacity-40 bg-transparent border-0"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center bg-[#1A6FE0] text-white text-[12.5px] font-bold">
              {safePage}
            </span>
            <button
              type="button"
              aria-label="Next page"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="w-8 h-8 rounded-[8px] inline-flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] disabled:opacity-40 bg-transparent border-0"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
