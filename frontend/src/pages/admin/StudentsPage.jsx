import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import PaginationBar from '../../components/common/PaginationBar.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import SearchableSelect from '../../components/common/SearchableSelect.jsx';
import { StatusBadge, VerificationBadge } from '../../components/common/Badge.jsx';
import StudentEnrollmentModal from '../../components/modals/StudentEnrollmentModal.jsx';
import {
  studentsService,
  collegesService,
  batchesService,
  trainersService,
  sandboxesService,
} from '../../services/portal.service.js';
import { downloadBlobUrl } from '../../services/api.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useGuardedDelete } from '../../hooks/useGuardedDelete.js';
import { validators } from '../../utils/formValidators.js';
import { btnClass, INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function StudentsPage() {
  const { roleCode } = useAuth();
  const showToast = useToast();
  const guardedDelete = useGuardedDelete();
  const navigate = useNavigate();

  const canWrite = ['SUPER_ADMIN', 'ADMIN', 'COLLEGE_COORDINATOR'].includes(roleCode);
  const canDelete = ['SUPER_ADMIN', 'ADMIN'].includes(roleCode);

  const [data, setData] = useState({ items: [], total: 0, page: 1, pages: 1, limit: 12 });
  const [colleges, setColleges] = useState([]);
  const [batches, setBatches] = useState([]);
  const [trainers, setTrainers] = useState([]);
  const [sandboxes, setSandboxes] = useState([]);

  const [filters, setFilters] = useState({
    search: '',
    collegeId: '',
    batchId: '',
    trainerId: '',
    sandboxOrgId: '',
    status: '',
  });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [enrollModal, setEnrollModal] = useState(undefined);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    collegesService.list({ limit: 100 }).then((r) => setColleges(r.items || [])).catch(() => {});
    batchesService.list({ limit: 100 }).then((r) => setBatches(r.items || [])).catch(() => {});
    trainersService.list({ limit: 100 }).then((r) => setTrainers(r.items || [])).catch(() => {});
    sandboxesService.list({ orgKind: 'SANDBOX', limit: 100 }).then((r) => setSandboxes(r.items || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await studentsService.list({
        search: filters.search || undefined,
        collegeId: filters.collegeId || undefined,
        batchId: filters.batchId || undefined,
        trainerId: filters.trainerId || undefined,
        sandboxOrgId: filters.sandboxOrgId || undefined,
        status: filters.status || undefined,
        page,
        limit: 12,
      });
      setData(res);
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [filters, page, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleToggle = async (s) => {
    const next = s.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await studentsService.toggleStatus(s.id, next);
      showToast(`Student ${next === 'ACTIVE' ? 'activated' : 'deactivated'}.`);
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  const handleDelete = (s) =>
    guardedDelete({
      title: 'Delete student?',
      message: `Delete ${s.fullName} (${s.studentId})? Active sessions will be revoked immediately.`,
      confirmLabel: 'Delete Student',
      successMessage: 'Student deleted.',
      onConfirmDelete: () => studentsService.remove(s.id),
      onSuccess: load,
    });

  const exportUrl = downloadBlobUrl(
    `/students/export?${new URLSearchParams(
      Object.fromEntries(Object.entries(filters).filter(([, v]) => Boolean(v))),
    ).toString()}`,
  );

  return (
    <>
      <PageHeader
        title="Students"
        sub="Manage student enrollments, verification status, and assigned Salesforce Sandbox orgs"
        actions={
          <>
            <a className={btnClass('secondary')} href={exportUrl}>
              <Icon name="download" size={16} /> Export CSV
            </a>
            {canWrite ? (
              <>
                <button type="button" className={btnClass('secondary')} onClick={() => setImportOpen(true)}>
                  <Icon name="upload" size={16} /> Import CSV / Excel
                </button>
                <button type="button" className={btnClass('primary')} onClick={() => setEnrollModal(null)}>
                  <Icon name="plus" size={16} /> Add Student
                </button>
              </>
            ) : null}
          </>
        }
      />

      <Card flush>
        <div className="flex gap-2.5 flex-wrap items-center px-[22px] pt-4 pb-3">
          <div className="relative flex-[1_1_220px] max-w-[300px]">
            <Icon name="search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#4d595e]" />
            <input
              type="search"
              className={`${INPUT_CLS} !pl-9`}
              placeholder="Search ID, name, email, SF username…"
              value={filters.search}
              onChange={(e) => {
                setFilters((f) => ({ ...f, search: e.target.value }));
                setPage(1);
              }}
            />
          </div>
          {roleCode !== 'COLLEGE_COORDINATOR' ? (
            <SearchableSelect
              className={`${SELECT_CLS} !w-auto min-w-[150px]`}
              value={filters.collegeId}
              searchPlaceholder="Search college..."
              onChange={(e) => {
                setFilters((f) => ({ ...f, collegeId: e.target.value }));
                setPage(1);
              }}
            >
              <option value="">All Colleges</option>
              {colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} · {c.name}
                </option>
              ))}
            </SearchableSelect>
          ) : null}
          <SearchableSelect
            className={`${SELECT_CLS} !w-auto min-w-[140px]`}
            value={filters.batchId}
            searchPlaceholder="Search batch..."
            onChange={(e) => {
              setFilters((f) => ({ ...f, batchId: e.target.value }));
              setPage(1);
            }}
          >
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.code}
              </option>
            ))}
          </SearchableSelect>
          <SearchableSelect
            className={`${SELECT_CLS} !w-auto min-w-[140px]`}
            value={filters.trainerId}
            searchPlaceholder="Search trainer..."
            onChange={(e) => {
              setFilters((f) => ({ ...f, trainerId: e.target.value }));
              setPage(1);
            }}
          >
            <option value="">All Trainers</option>
            {trainers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </SearchableSelect>
          <SearchableSelect
            className={`${SELECT_CLS} !w-auto min-w-[160px]`}
            value={filters.sandboxOrgId}
            searchPlaceholder="Search sandbox..."
            onChange={(e) => {
              setFilters((f) => ({ ...f, sandboxOrgId: e.target.value }));
              setPage(1);
            }}
          >
            <option value="">All Sandboxes</option>
            {sandboxes.map((sb) => (
              <option key={sb.id} value={sb.id}>
                {sb.name}
              </option>
            ))}
          </SearchableSelect>
        </div>

        {loading ? (
          <p className="p-6 text-[#4d595e]">Loading students…</p>
        ) : data.items.length ? (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <thead>
                  <tr>
                    <th className={TH_CLS}>Student</th>
                    <th className={TH_CLS}>College / Batch</th>
                    <th className={TH_CLS}>Salesforce Username</th>
                    <th className={TH_CLS}>Assigned Sandbox</th>
                    <th className={TH_CLS}>Verification</th>
                    <th className={TH_CLS}>Status</th>
                    <th className={TH_CLS} />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((s) => (
                    <tr key={s.id} className={TBODY_TR_CLS}>
                      <td className={TD_CLS}>
                        <Link to={`/admin/students/${s.id}`}>
                          <b>{s.fullName}</b>
                        </Link>
                        <div className="text-[12px] text-[#4d595e]">
                          {s.studentId} · {s.email}
                        </div>
                      </td>
                      <td className={TD_CLS}>
                        <div>{s.college?.code}</div>
                        <div className="text-[12px] text-[#4d595e]">
                          {s.batch?.code} {s.trainer ? `· ${s.trainer.fullName}` : ''}
                        </div>
                      </td>
                      <td className={TD_CLS}>
                        <code className="font-mono text-[12px]">{s.salesforceUsername}</code>
                      </td>
                      <td className={TD_CLS}>
                        {s.assignedSandbox ? (
                          <>
                            <b>{s.assignedSandbox.name}</b>
                            <div className="text-[11px] text-[#4d595e] font-mono">{s.assignedSandbox.orgId}</div>
                          </>
                        ) : (
                          <span className="text-[#4d595e]">Unassigned</span>
                        )}
                      </td>
                      <td className={TD_CLS}>
                        <VerificationBadge status={s.verificationStatus} />
                      </td>
                      <td className={TD_CLS}>
                        <StatusBadge status={s.status} />
                      </td>
                      <td className={`${TD_CLS} whitespace-nowrap text-right [&_button+button]:ml-1`}>
                        <button
                          type="button"
                          className={btnClass('ghost', { icon: true })}
                          title="View Details"
                          onClick={() => navigate(`/admin/students/${s.id}`)}
                        >
                          <Icon name="eye" size={16} />
                        </button>
                        {canWrite ? (
                          <>
                            <button
                              type="button"
                              className={btnClass('ghost', { icon: true })}
                              title="Edit"
                              onClick={() => setEnrollModal(s)}
                            >
                              <Icon name="edit" size={16} />
                            </button>
                            <button
                              type="button"
                              className={btnClass('ghost', { icon: true })}
                              title={s.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                              onClick={() => handleToggle(s)}
                            >
                              <Icon name={s.status === 'ACTIVE' ? 'lock' : 'check'} size={16} />
                            </button>
                          </>
                        ) : null}
                        {canDelete ? (
                          <button
                            type="button"
                            className={btnClass('ghost', { icon: true })}
                            title="Delete"
                            onClick={() => handleDelete(s)}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              page={data.page}
              pages={data.pages}
              total={data.total}
              limit={data.limit}
              onPageChange={setPage}
            />
          </>
        ) : (
          <EmptyState title="No students found" msg="Try clearing filters or add a student." icon="users" />
        )}
      </Card>

      {enrollModal !== undefined ? (
        <StudentEnrollmentModal
          colleges={colleges}
          student={enrollModal}
          onSaved={load}
          onClose={() => setEnrollModal(undefined)}
        />
      ) : null}

      {importOpen ? (
        <FormModal
          title="Bulk Import Students (CSV / Excel)"
          submitLabel="Import Students"
          intro={
            <p className="text-[12px] text-[#4d595e] mb-3.5">
              Upload a <code>.csv</code> or <code>.xlsx</code> file with columns{' '}
              <code>student_id, full_name, email, mobile_number, salesforce_username</code>.
            </p>
          }
          fields={[
            {
              name: 'collegeId',
              label: 'College',
              type: 'select',
              required: true,
              requiredMessage: 'Please select a College.',
              options: colleges.length
                ? colleges.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))
                : [{ value: '', label: 'No active colleges available' }],
            },
            {
              name: 'batchId',
              label: 'Batch',
              type: 'select',
              required: true,
              requiredMessage: 'Please select a Batch.',
              options: batches.length
                ? batches.map((b) => ({ value: b.id, label: `${b.code} · ${b.name}` }))
                : [{ value: '', label: 'No active batches available' }],
            },
            {
              name: 'assignedSandboxId',
              label: 'Default Sandbox (Optional)',
              type: 'select',
              full: true,
              options: [{ value: '', label: 'None' }, ...sandboxes.map((s) => ({ value: s.id, label: s.name }))],
            },
            {
              name: 'file',
              label: 'CSV or Excel File',
              type: 'file',
              accept: '.csv,.xlsx,.xls',
              required: true,
              requiredMessage: 'Please select a CSV or Excel file to import.',
              hint: 'Accepted formats: .csv, .xlsx, .xls',
              validate: validators.fileExtensions(['.csv', '.xlsx', '.xls']),
              full: true,
            },
          ]}
          onSubmit={async (v) => {
            try {
              const fd = new FormData();
              fd.append('collegeId', v.collegeId);
              fd.append('batchId', v.batchId);
              if (v.assignedSandboxId) fd.append('assignedSandboxId', v.assignedSandboxId);
              fd.append('file', v.file);
              const res = await studentsService.importFile(fd);
              showToast(`Imported ${res.importedCount} student(s). ${res.errorCount ? `${res.errorCount} failed.` : ''}`);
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
