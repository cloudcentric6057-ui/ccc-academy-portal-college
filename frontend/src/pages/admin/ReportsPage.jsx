import React, { useState, useEffect } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import { reportsService, collegesService } from '../../services/portal.service.js';
import { downloadBlobUrl } from '../../services/api.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { btnClass, GRID_4, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS, TONE_MAP } from '../../utils/uiClasses.js';

export default function ReportsPage() {
  const { roleCode } = useAuth();
  const [colleges, setColleges] = useState([]);
  const [collegeId, setCollegeId] = useState('');
  const [batches, setBatches] = useState([]);

  useEffect(() => {
    if (!['COLLEGE_COORDINATOR', 'TRAINER'].includes(roleCode)) {
      collegesService.list({ limit: 100 }).then((r) => setColleges(r.items || [])).catch(() => {});
    }
  }, [roleCode]);

  useEffect(() => {
    reportsService.batches(collegeId || undefined).then(setBatches).catch(() => {});
  }, [collegeId]);

  const exports = [
    { id: 'students', title: 'Student Master Report', desc: 'Student IDs, colleges, batches, SF usernames & verification.', icon: 'users', tone: 'blue' },
    { id: 'batches', title: 'Batch-wise Summary', desc: 'Cohort counts, active & verified totals, default Sandboxes.', icon: 'layers', tone: 'purple' },
    { id: 'assignments', title: 'Sandbox Assignments', desc: 'Active and historical student-to-Sandbox mappings.', icon: 'link', tone: 'green' },
    { id: 'logins', title: 'Login Audit Report', desc: 'OAuth login successes, failures, and IP addresses.', icon: 'activity', tone: 'orange' },
  ];

  return (
    <>
      <PageHeader title="Reports" sub="Export CSV reports and view batch-wise student summaries" />

      {colleges.length > 0 ? (
        <div className="mb-5">
          <SearchableSelect
            className={`${SELECT_CLS} !w-auto min-w-[220px]`}
            value={collegeId}
            searchPlaceholder="Search college..."
            onChange={(e) => setCollegeId(e.target.value)}
          >
            <option value="">All Colleges</option>
            {colleges.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} · {c.name}
              </option>
            ))}
          </SearchableSelect>
        </div>
      ) : null}

      <div className={GRID_4}>
        {exports.map((r) => {
          const url = downloadBlobUrl(`/reports/export?type=${r.id}${collegeId ? `&collegeId=${collegeId}` : ''}`);
          return (
            <Card key={r.id}>
              <div className={`w-11 h-11 rounded-[12px] grid place-items-center mb-3 ${TONE_MAP[r.tone]}`}>
                <Icon name={r.icon} size={22} />
              </div>
              <h3 className="text-[16px] font-bold">{r.title}</h3>
              <p className="text-[12px] text-[#4d595e] mt-1 mb-4 min-h-[36px]">{r.desc}</p>
              <a className={btnClass('secondary', { sm: true })} href={url}>
                <Icon name="download" size={14} /> Download CSV
              </a>
            </Card>
          );
        })}
      </div>

      <Card title="Batch-wise Student Summary" className="mt-5" flush>
        {batches.length ? (
          <div className="overflow-x-auto">
            <table className={TABLE_CLS}>
              <thead>
                <tr>
                  <th className={TH_CLS}>Batch</th>
                  <th className={TH_CLS}>College</th>
                  <th className={TH_CLS}>Trainer</th>
                  <th className={TH_CLS}>Sandbox</th>
                  <th className={`${TH_CLS} !text-right`}>Total</th>
                  <th className={`${TH_CLS} !text-right`}>Active</th>
                  <th className={`${TH_CLS} !text-right`}>Verified</th>
                  <th className={TH_CLS}>Status</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id} className={TBODY_TR_CLS}>
                    <td className={TD_CLS}>
                      <b>{b.code}</b>
                      <div className="text-[12px] text-[#4d595e]">{b.name}</div>
                    </td>
                    <td className={TD_CLS}>{b.collegeCode}</td>
                    <td className={TD_CLS}>{b.trainerName}</td>
                    <td className={TD_CLS}>{b.sandboxName}</td>
                    <td className={`${TD_CLS} text-right tabular-nums`}>{b.totalStudents}</td>
                    <td className={`${TD_CLS} text-right tabular-nums`}>{b.activeStudents}</td>
                    <td className={`${TD_CLS} text-right tabular-nums`}>{b.verifiedStudents}</td>
                    <td className={TD_CLS}>
                      <StatusBadge status={b.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-6">
            <EmptyState title="No batch data" icon="layers" />
          </div>
        )}
      </Card>
    </>
  );
}
