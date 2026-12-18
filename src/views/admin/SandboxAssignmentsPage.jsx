import React, { useState, useEffect, useCallback } from 'react';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import FormModal from '../../components/common/FormModal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { StatusBadge } from '../../components/common/Badge.jsx';
import {
  assignmentsService,
  studentsService,
  batchesService,
  sandboxesService,
} from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { btnClass, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

export default function SandboxAssignmentsPage() {
  const showToast = useToast();
  const confirm = useConfirm();

  const [assignments, setAssignments] = useState([]);
  const [students, setStudents] = useState([]);
  const [batches, setBatches] = useState([]);
  const [sandboxes, setSandboxes] = useState([]);
  const [activeOnly, setActiveOnly] = useState('true');
  const [loading, setLoading] = useState(true);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [batchModalOpen, setBatchModalOpen] = useState(false);

  useEffect(() => {
    studentsService.list({ limit: 100 }).then((r) => setStudents(r.items || [])).catch(() => {});
    batchesService.list({ limit: 100 }).then((r) => setBatches(r.items || [])).catch(() => {});
    sandboxesService.list({ orgKind: 'SANDBOX', status: 'ACTIVE', limit: 100 }).then((r) => setSandboxes(r.items || [])).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setAssignments(await assignmentsService.list({ activeOnly }));
    } catch (e) {
      showToast(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [activeOnly, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRevoke = async (a) => {
    const ok = await confirm({
      title: 'Revoke Sandbox Assignment?',
      message: `Revoking ${a.student.fullName}'s assignment to ${a.salesforceOrg.name} will immediately terminate their active portal sessions.`,
      confirmLabel: 'Revoke Assignment',
      danger: true,
    });
    if (!ok) return;
    try {
      await assignmentsService.revoke(a.id, 'Revoked by administrator');
      showToast('Assignment revoked and sessions terminated.');
      load();
    } catch (e) {
      showToast(e.message, 'error');
    }
  };

  return (
    <>
      <PageHeader
        title="Sandbox Assignments"
        sub="Assign or reassign Salesforce Sandboxes to students or entire batches with automatic session revocation"
        actions={
          <>
            <button type="button" className={btnClass('secondary')} onClick={() => setBatchModalOpen(true)}>
              <Icon name="layers" size={16} /> Assign to Batch
            </button>
            <button type="button" className={btnClass('primary')} onClick={() => setStudentModalOpen(true)}>
              <Icon name="link" size={16} /> Assign / Reassign Student
            </button>
          </>
        }
      />

      <Card flush>
        <div className="flex items-center gap-3 px-4 sm:px-[22px] pt-4 pb-3 flex-wrap">
          <select
            className={`${SELECT_CLS} w-full sm:!w-auto sm:min-w-[200px]`}
            value={activeOnly}
            onChange={(e) => setActiveOnly(e.target.value)}
          >
            <option value="true">Active Assignments Only</option>
            <option value="false">Full Assignment History</option>
          </select>
        </div>

        {loading ? (
          <p className="p-6 text-[#4d595e]">Loading assignments…</p>
        ) : assignments.length ? (
          <div className="overflow-x-auto">
            <table className={TABLE_CLS}>
              <thead>
                <tr>
                  <th className={TH_CLS}>Student</th>
                  <th className={TH_CLS}>College / Batch</th>
                  <th className={TH_CLS}>Assigned Sandbox</th>
                  <th className={TH_CLS}>Org ID</th>
                  <th className={TH_CLS}>Status</th>
                  <th className={TH_CLS}>Assigned At</th>
                  <th className={TH_CLS} />
                </tr>
              </thead>
              <tbody>
                {assignments.map((a) => (
                  <tr key={a.id} className={TBODY_TR_CLS}>
                    <td className={TD_CLS}>
                      <b>{a.student.fullName}</b>
                      <div className="text-[12px] text-[#4d595e]">
                        {a.student.studentId} · {a.student.email}
                      </div>
                    </td>
                    <td className={TD_CLS}>
                      {a.college?.code} {a.batch ? `· ${a.batch.code}` : ''}
                    </td>
                    <td className={TD_CLS}>
                      <b>{a.salesforceOrg.name}</b>
                    </td>
                    <td className={TD_CLS}>
                      <code className="font-mono text-[12px]">{a.salesforceOrg.orgId}</code>
                    </td>
                    <td className={TD_CLS}>
                      <StatusBadge status={a.isActive ? 'ACTIVE' : 'INACTIVE'} />
                      {a.revokeReason ? (
                        <div className="text-[11px] text-[#4d595e] mt-0.5">{a.revokeReason}</div>
                      ) : null}
                    </td>
                    <td className={`${TD_CLS} text-[12px] text-[#4d595e]`}>
                      {new Date(a.assignedAt).toLocaleString()}
                    </td>
                    <td className={`${TD_CLS} text-right`}>
                      {a.isActive ? (
                        <button type="button" className={btnClass('secondary', { sm: true })} onClick={() => handleRevoke(a)}>
                          Revoke
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No assignments found" icon="link" />
        )}
      </Card>

      {studentModalOpen ? (
        <FormModal
          title="Assign / Reassign Student Sandbox"
          submitLabel="Save Assignment"
          intro={
            <p className="text-[12px] text-[#4d595e] mb-3.5">
              Reassigning a student to a different Sandbox automatically revokes their existing portal sessions.
            </p>
          }
          fields={[
            {
              name: 'studentId',
              label: 'Student',
              type: 'select',
              required: true,
              requiredMessage: 'Please select a Student.',
              full: true,
              options: students.length
                ? students.map((s) => ({
                    value: s.id,
                    label: `${s.fullName} (${s.studentId}) · ${s.college?.code}`,
                  }))
                : [{ value: '', label: 'No active students available' }],
            },
            {
              name: 'salesforceOrgId',
              label: 'Salesforce Sandbox',
              type: 'select',
              required: true,
              requiredMessage: 'Please select a Salesforce Sandbox.',
              full: true,
              options: sandboxes.length
                ? sandboxes.map((sb) => ({
                    value: sb.id,
                    label: `${sb.name} (${sb.orgId})`,
                  }))
                : [{ value: '', label: 'No active Sandboxes available' }],
            },
            {
              name: 'reason',
              label: 'Reason / Notes (Optional)',
              placeholder: 'e.g. Initial lab allocation or batch reassignment',
              full: true,
            },
          ]}
          onSubmit={async (v) => {
            try {
              await assignmentsService.assignStudent(v);
              showToast('Student Sandbox assignment updated.');
              load();
            } catch (e) {
              return e;
            }
          }}
          onClose={() => setStudentModalOpen(false)}
        />
      ) : null}

      {batchModalOpen ? (
        <FormModal
          title="Assign Sandbox to Entire Batch"
          submitLabel="Assign Batch"
          fields={[
            {
              name: 'batchId',
              label: 'Batch',
              type: 'select',
              required: true,
              requiredMessage: 'Please select a Batch.',
              full: true,
              options: batches.length
                ? batches.map((b) => ({
                    value: b.id,
                    label: `${b.code} · ${b.name} (${b.college?.code})`,
                  }))
                : [{ value: '', label: 'No active batches available' }],
            },
            {
              name: 'salesforceOrgId',
              label: 'Salesforce Sandbox',
              type: 'select',
              required: true,
              requiredMessage: 'Please select a Salesforce Sandbox.',
              full: true,
              options: sandboxes.length
                ? sandboxes.map((sb) => ({
                    value: sb.id,
                    label: `${sb.name} (${sb.orgId})`,
                  }))
                : [{ value: '', label: 'No active Sandboxes available' }],
            },
          ]}
          onSubmit={async (v) => {
            try {
              const res = await assignmentsService.assignBatch(v);
              showToast(`Assigned ${res.assignedCount} student(s).`);
              load();
            } catch (e) {
              return e;
            }
          }}
          onClose={() => setBatchModalOpen(false)}
        />
      ) : null}
    </>
  );
}
