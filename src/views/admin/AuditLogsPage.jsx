import React, { useState, useEffect, useCallback } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Tabs from '../../components/common/Tabs.jsx';
import Icon from '../../components/common/Icon.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { Badge, LoginStatusBadge } from '../../components/common/Badge.jsx';
import { auditService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function AuditLogsPage() {
  const showToast = useToast();
  const [tab, setTab] = useState('audit');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, limit: 20 });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        search: search || undefined,
        status: statusFilter || undefined,
        page,
        limit: 20,
      };
      const res = tab === 'audit' ? await auditService.listLogs(params) : await auditService.listLogins(params);
      setData(res);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [tab, search, statusFilter, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <>
      <PageHeader
        title="Audit & Login History"
        sub="Security audit trail for OAuth logins, identity/org mismatches, CRUD actions, and session revocations"
      />

      <Card flush>
        <div className="px-[22px] pt-4 pb-3 flex items-center justify-between gap-3 flex-wrap">
          <Tabs
            tabs={[
              { id: 'audit', label: 'Audit Logs' },
              { id: 'logins', label: 'Login History' },
            ]}
            active={tab}
            onChange={(t) => {
              setTab(t);
              setPage(1);
              setStatusFilter('');
            }}
          />

          <div className="flex gap-2.5 flex-wrap items-center w-full sm:w-auto">
            <div className="relative w-full sm:w-[260px]">
              <Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4d595e]" />
              <input
                type="search"
                className={`${INPUT_CLS} !pl-9`}
                placeholder="Search action, user, reason…"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <select
              className={`${SELECT_CLS} w-full sm:!w-auto sm:min-w-[140px]`}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="SUCCESS">Success</option>
              <option value="FAILED">Failed</option>
            </select>
          </div>
        </div>

        {loading ? (
          <p className="p-6 text-[#4d595e]">Loading logs…</p>
        ) : data.items.length ? (
          <>
            <div className="overflow-x-auto">
              {tab === 'audit' ? (
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Action</th>
                      <th className={TH_CLS}>Actor</th>
                      <th className={TH_CLS}>Scope</th>
                      <th className={TH_CLS}>Status</th>
                      <th className={TH_CLS}>IP / Reason</th>
                      <th className={TH_CLS}>Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((l) => (
                      <tr key={l.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>
                          <b>{l.action}</b>
                        </td>
                        <td className={TD_CLS}>{l.user?.email || 'System'}</td>
                        <td className={TD_CLS}>
                          <div className="text-[12px]">
                            {l.college ? `College: ${l.college.code}` : ''}
                            {l.student ? ` · Student: ${l.student.studentId}` : ''}
                            {l.sandboxOrg ? ` · Org: ${l.sandboxOrg.name}` : ''}
                          </div>
                        </td>
                        <td className={TD_CLS}>
                          <Badge tone={l.status === 'SUCCESS' ? 'success' : 'danger'}>{l.status}</Badge>
                        </td>
                        <td className={TD_CLS}>
                          <div className="text-[12px] text-[#b4232a]">{l.failureReason || ''}</div>
                          <div className="text-[11px] text-[#4d595e]">{l.ipAddress || '—'}</div>
                        </td>
                        <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>
                          {new Date(l.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className={TABLE_CLS}>
                  <thead>
                    <tr>
                      <th className={TH_CLS}>Identifier</th>
                      <th className={TH_CLS}>Student</th>
                      <th className={TH_CLS}>Flow</th>
                      <th className={TH_CLS}>Salesforce Org</th>
                      <th className={TH_CLS}>Status</th>
                      <th className={TH_CLS}>Reason / IP</th>
                      <th className={TH_CLS}>Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((l) => (
                      <tr key={l.id} className={TBODY_TR_CLS}>
                        <td className={TD_CLS}>
                          <b>{l.identifier}</b>
                        </td>
                        <td className={TD_CLS}>{l.student ? `${l.student.fullName} (${l.student.studentId})` : '—'}</td>
                        <td className={TD_CLS}>{l.authFlow}</td>
                        <td className={TD_CLS}>{l.salesforceOrg?.name || '—'}</td>
                        <td className={TD_CLS}>
                          <LoginStatusBadge status={l.status} />
                        </td>
                        <td className={TD_CLS}>
                          <div className="text-[12px] text-[#b4232a]">{l.failureReason || 'Verified'}</div>
                          <div className="text-[11px] text-[#4d595e]">{l.ipAddress || '—'}</div>
                        </td>
                        <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>
                          {new Date(l.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <PaginationBar page={data.page} pages={data.pages} total={data.total} limit={data.limit} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState title="No records found" icon="activity" />
        )}
      </Card>
    </>
  );
}
