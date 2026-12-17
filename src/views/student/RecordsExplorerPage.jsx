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

export default function RecordsExplorerPage() {
  const [searchParams] = useSearchParams();
  const initialObject = searchParams.get('object') || '';

  const [objects, setObjects] = useState([]);
  const [objectName, setObjectName] = useState(initialObject);
  const [search, setSearch] = useState('');
  const [sortDir, setSortDir] = useState('DESC');
  const [page, setPage] = useState(1);

  const [recordsData, setRecordsData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [detailModal, setDetailModal] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    salesforceService
      .listObjects()
      .then((res) => {
        const queryables = (res?.objects || []).filter((o) => o.queryable);
        setObjects(queryables);
        if (!objectName && queryables.length > 0) {
          const customFirst = queryables.find((o) => o.custom) || queryables.find((o) => o.name === 'Account') || queryables[0];
          setObjectName(customFirst.name);
        }
      })
      .catch((e) => setError(e?.message || 'Unable to load queryable Sandbox objects'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadRecords = async (obj = objectName, p = page, q = search, dir = sortDir) => {
    if (!obj) return;
    setLoading(true);
    setError('');
    try {
      const res = await salesforceService.queryRecords(obj, {
        search: q.trim() || undefined,
        sortDir: dir,
        page: p,
        limit: 20,
      });
      setRecordsData(res);
    } catch (e) {
      setError(e?.message || `Failed to query records for ${obj}`);
      setRecordsData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (objectName) {
      loadRecords(objectName, page, search, sortDir);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [objectName, page, sortDir]);

  const openRecord = async (recordId) => {
    setLoadingDetail(true);
    setDetailModal({ loading: true, recordId });
    try {
      const res = await salesforceService.getRecord(objectName, recordId);
      setDetailModal(res);
    } catch (e) {
      setDetailModal({ error: e?.message || 'Unable to load record details', recordId });
    } finally {
      setLoadingDetail(false);
    }
  };

  const columns = recordsData?.columns || [];
  const records = recordsData?.records || [];

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title="Salesforce Records Explorer"
        sub="Search, sort, and inspect live records from your isolated Salesforce Sandbox"
        actions={
          <button
            type="button"
            className={btnClass('secondary')}
            onClick={() => loadRecords(objectName, page, search, sortDir)}
            disabled={!objectName}
          >
            <Icon name="refresh" size={16} /> Refresh Records
          </button>
        }
      />

      <Card>
        <form
          className="grid grid-cols-1 md:grid-cols-[260px_minmax(0,1fr)_160px_auto] gap-3 items-end"
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            loadRecords(objectName, 1, search, sortDir);
          }}
        >
          <div>
            <label className="block text-[12px] font-bold text-[#4d595e] mb-1">Salesforce Object</label>
            <SearchableSelect
              className={SELECT_CLS}
              value={objectName}
              searchPlaceholder="Search Salesforce object..."
              onChange={(e) => {
                setObjectName(e.target.value);
                setPage(1);
                setSearch('');
              }}
            >
              <option value="">Select queryable object...</option>
              {objects.map((o) => (
                <option key={o.name} value={o.name}>
                  {o.label} ({o.name})
                </option>
              ))}
            </SearchableSelect>
          </div>
          <div>
            <label className="block text-[12px] font-bold text-[#4d595e] mb-1">Search Records</label>
            <input
              type="search"
              className={INPUT_CLS}
              placeholder="Search by Name or Email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-[#4d595e] mb-1">Order</label>
            <SearchableSelect className={SELECT_CLS} value={sortDir} onChange={(e) => setSortDir(e.target.value)}>
              <option value="DESC">Newest First</option>
              <option value="ASC">Oldest First</option>
            </SearchableSelect>
          </div>
          <button type="submit" className={btnClass('primary')} disabled={!objectName}>
            <Icon name="search" size={16} /> Query
          </button>
        </form>
      </Card>

      <Card
        title={recordsData?.object ? `${recordsData.object.label} Records` : 'Records'}
        sub={recordsData ? `${recordsData.total || 0} matching records in Sandbox` : 'Select an object to run SOQL query'}
        flush
      >
        {loading ? (
          <div className="p-5">
            <SkeletonTable rows={8} cols={5} />
          </div>
        ) : error ? (
          <EmptyState icon="alert" title="SOQL Query Failed" msg={error} />
        ) : !objectName ? (
          <EmptyState icon="database" title="No Object Selected" msg="Choose an object above to explore live Sandbox records." />
        ) : records.length === 0 ? (
          <EmptyState icon="file" title="No Records Found" msg="Try adjusting your search criteria or choosing another object." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    {columns.map((col) => (
                      <th key={col.name} className={TH_CLS}>
                        {col.label || col.name}
                      </th>
                    ))}
                    <th className={TH_CLS}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((rec) => (
                    <tr key={rec.Id} className={TBODY_TR_CLS}>
                      {columns.map((col) => {
                        const raw = rec[col.name];
                        const val =
                          raw === null || raw === undefined
                            ? '—'
                            : typeof raw === 'object'
                            ? JSON.stringify(raw)
                            : String(raw);
                        return (
                          <td
                            key={col.name}
                            className={`${TD_CLS} ${col.name === 'Id' ? 'font-mono text-[12px]' : 'text-[13px]'} max-w-[260px] truncate`}
                            title={val}
                          >
                            {val}
                          </td>
                        );
                      })}
                      <td className={TD_CLS}>
                        <button
                          type="button"
                          className={btnClass('secondary', { sm: true })}
                          onClick={() => openRecord(rec.Id)}
                        >
                          <Icon name="eye" size={14} /> Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-[#edf2f5]">
              <PaginationBar
                page={recordsData.page || 1}
                pages={recordsData.pages || 1}
                total={recordsData.total || 0}
                limit={recordsData.limit || 20}
                onPageChange={setPage}
              />
            </div>
          </>
        )}
      </Card>

      {detailModal && (
        <Modal
          title={detailModal.object ? `${detailModal.object.label} Detail (${detailModal.record?.Id || ''})` : 'Record Detail'}
          wide
          closeLabel="Close"
          onClose={() => setDetailModal(null)}
        >
          {loadingDetail || detailModal.loading ? (
            <SkeletonTable rows={6} cols={2} />
          ) : detailModal.error ? (
            <EmptyState icon="alert" title="Unable to Load Record" msg={detailModal.error} />
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#edf2f5]">
                <Badge tone="blue">{detailModal.object?.name}</Badge>
                <span className="font-mono text-[12px] text-[#4d595e]">{detailModal.record?.Id}</span>
              </div>
              <div className="overflow-x-auto max-h-[460px]">
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Field</th>
                      <th className={TH_CLS}>API Name</th>
                      <th className={TH_CLS}>Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(detailModal.fields || []).map((f) => (
                      <tr key={f.name} className={TBODY_TR_CLS}>
                        <td className={`${TD_CLS} font-semibold text-[13px]`}>{f.label}</td>
                        <td className={`${TD_CLS} font-mono text-[12px] text-[#4d595e]`}>{f.name}</td>
                        <td className={`${TD_CLS} text-[13px] break-all`}>
                          {f.value === null || f.value === undefined || f.value === ''
                            ? '—'
                            : typeof f.value === 'object'
                            ? JSON.stringify(f.value)
                            : String(f.value)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
