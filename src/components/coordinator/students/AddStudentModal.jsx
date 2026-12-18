import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, UserPlus, X } from 'lucide-react';
import SearchableSelect from '../../common/SearchableSelect.jsx';
import ModalPortal from '../../common/ModalPortal.jsx';
import { coordinatorStudentService } from '../../../services/coordinatorStudentService.js';

const EMPTY_LIST = [];

export default function AddStudentModal({
  open,
  student = null,
  options = {},
  defaultBatchId = '',
  service = coordinatorStudentService,
  onClose,
  onSaved,
}) {
  const isEdit = Boolean(student?.id);
  const batches = options?.batches || EMPTY_LIST;
  const courses = options?.courses || EMPTY_LIST;
  const trainers = options?.trainers || EMPTY_LIST;
  const sandboxes = options?.sandboxes || EMPTY_LIST;

  const [form, setForm] = useState({
    studentId: '',
    fullName: '',
    email: '',
    mobileNumber: '',
    batchId: '',
    courseId: '',
    trainerId: '',
    assignedSandboxId: '',
    salesforceUsername: '',
    salesforceEmail: '',
    trailblazerUsername: '',
    status: 'ACTIVE',
    portalPassword: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setError('');
    setFieldErrors({});
    if (student?.id) {
      setForm({
        studentId: student.studentId || '',
        fullName: student.fullName || '',
        email: student.email || '',
        mobileNumber: student.mobileNumber || '',
        batchId: student.batchId || '',
        courseId: student.courseId || '',
        trainerId: student.trainerId || '',
        assignedSandboxId: student.assignedSandboxId || '',
        salesforceUsername: student.salesforceUsername || '',
        salesforceEmail: student.salesforceEmail || '',
        trailblazerUsername: student.trailblazerUsername || '',
        status: student.status || 'ACTIVE',
        portalPassword: '',
      });
    } else {
      const initialBatch =
        batches.find((b) => b.id === defaultBatchId) || batches[0] || null;
      setForm({
        studentId: '',
        fullName: '',
        email: '',
        mobileNumber: '',
        batchId: initialBatch?.id || '',
        courseId: initialBatch?.courseId || '',
        trainerId: initialBatch?.trainerId || '',
        assignedSandboxId: initialBatch?.sandboxId || '',
        salesforceUsername: '',
        salesforceEmail: '',
        trailblazerUsername: '',
        status: 'ACTIVE',
        portalPassword: '',
      });
    }
  }, [open, student, batches, defaultBatchId]);

  const batchOptions = useMemo(
    () => batches.map((b) => ({ value: b.id, label: `${b.code} — ${b.name}` })),
    [batches],
  );
  const courseOptions = useMemo(
    () => [
      { value: '', label: 'Auto / From Batch' },
      ...courses.map((c) => ({ value: c.id, label: c.code ? `${c.code} — ${c.name}` : c.name })),
    ],
    [courses],
  );
  const trainerOptions = useMemo(
    () => [
      { value: '', label: 'Auto / From Batch' },
      ...trainers.map((t) => ({ value: t.id, label: t.fullName })),
    ],
    [trainers],
  );
  const sandboxOptions = useMemo(
    () => [
      { value: '', label: 'Auto / From Batch' },
      ...sandboxes.map((s) => ({ value: s.id, label: `${s.name} (${s.orgId})` })),
    ],
    [sandboxes],
  );

  if (!open) return null;

  const setField = (key, val) => {
    setForm((prev) => {
      const next = { ...prev, [key]: val };
      if (key === 'batchId') {
        const picked = batches.find((b) => b.id === val);
        if (picked && !isEdit) {
          if (picked.courseId) next.courseId = picked.courseId;
          if (picked.trainerId) next.trainerId = picked.trainerId;
          if (picked.sandboxId) next.assignedSandboxId = picked.sandboxId;
        }
      }
      return next;
    });
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const payload = {
        studentId: form.studentId.trim(),
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        mobileNumber: form.mobileNumber.trim(),
        batchId: form.batchId,
        ...(form.courseId ? { courseId: form.courseId } : {}),
        ...(form.trainerId ? { trainerId: form.trainerId } : {}),
        ...(form.assignedSandboxId ? { assignedSandboxId: form.assignedSandboxId } : {}),
        salesforceUsername: form.salesforceUsername.trim(),
        ...(form.salesforceEmail.trim() ? { salesforceEmail: form.salesforceEmail.trim() } : {}),
        ...(form.trailblazerUsername.trim()
          ? { trailblazerUsername: form.trailblazerUsername.trim() }
          : {}),
        status: form.status,
        ...(form.portalPassword.trim() ? { portalPassword: form.portalPassword.trim() } : {}),
      };

      const saved = isEdit
        ? await service.update(student.id, payload)
        : await service.create(payload);

      onSaved?.(saved, isEdit);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Unable to save student record.');
      if (err?.fieldErrors) setFieldErrors(err.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalPortal onClose={onClose} closeOnBackdrop={!submitting} closeOnEscape={!submitting}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-student-modal-title"
        className="my-auto mx-auto bg-white rounded-[18px] border border-[#E1E8EE] shadow-xl w-full max-w-[680px] max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-[#EEF3F6] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#EBF4FF] text-[#1A6FE0] flex items-center justify-center">
              <UserPlus size={18} />
            </div>
            <div>
              <h2 id="add-student-modal-title" className="text-[16px] font-bold text-[#1B2124]">
                {isEdit ? 'Edit Student' : 'Add Student'}
              </h2>
              <p className="text-[12px] text-[#6B7A86]">
                {isEdit
                  ? 'Update student enrollment and Salesforce details'
                  : 'Register a new student in your college'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B7A86] hover:bg-[#F4F8FA] hover:text-[#1B2124] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4">
          {error ? (
            <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12.5px]">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Student / Reg ID *
              </label>
              <input
                type="text"
                required
                value={form.studentId}
                onChange={(e) => setField('studentId', e.target.value)}
                placeholder="e.g. STU2026001"
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] text-[13px] focus:outline-none focus:border-[#1E88E5]"
              />
              {fieldErrors.studentId ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.studentId}</p>
              ) : null}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setField('fullName', e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] text-[13px] focus:outline-none focus:border-[#1E88E5]"
              />
              {fieldErrors.fullName ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.fullName}</p>
              ) : null}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                placeholder="student@college.edu.in"
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] text-[13px] focus:outline-none focus:border-[#1E88E5]"
              />
              {fieldErrors.email ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.email}</p>
              ) : null}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Mobile Number *
              </label>
              <input
                type="text"
                required
                value={form.mobileNumber}
                onChange={(e) => setField('mobileNumber', e.target.value)}
                placeholder="+91 9876543210"
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] text-[13px] focus:outline-none focus:border-[#1E88E5]"
              />
              {fieldErrors.mobileNumber ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.mobileNumber}</p>
              ) : null}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Batch *
              </label>
              <SearchableSelect
                required
                value={form.batchId}
                onChange={(val) => setField('batchId', val)}
                options={batchOptions}
                placeholder="Select batch..."
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5]"
              />
              {fieldErrors.batchId ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.batchId}</p>
              ) : null}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Programme
              </label>
              <SearchableSelect
                value={form.courseId}
                onChange={(val) => setField('courseId', val)}
                options={courseOptions}
                placeholder="Select programme..."
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Salesforce Username *
              </label>
              <input
                type="text"
                required
                value={form.salesforceUsername}
                onChange={(e) => setField('salesforceUsername', e.target.value)}
                placeholder="student@cc-sandbox.com"
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] text-[13px] focus:outline-none focus:border-[#1E88E5]"
              />
              {fieldErrors.salesforceUsername ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.salesforceUsername}</p>
              ) : null}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Trailblazer Username
              </label>
              <input
                type="text"
                value={form.trailblazerUsername}
                onChange={(e) => setField('trailblazerUsername', e.target.value)}
                placeholder="e.g. aaravsharma"
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] text-[13px] focus:outline-none focus:border-[#1E88E5]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Assigned Sandbox
              </label>
              <SearchableSelect
                value={form.assignedSandboxId}
                onChange={(val) => setField('assignedSandboxId', val)}
                options={sandboxOptions}
                placeholder="Select sandbox..."
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Lead Trainer
              </label>
              <SearchableSelect
                value={form.trainerId}
                onChange={(val) => setField('trainerId', val)}
                options={trainerOptions}
                placeholder="Select trainer..."
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                Account Status
              </label>
              <SearchableSelect
                value={form.status}
                onChange={(val) => setField('status', val)}
                options={[
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                ]}
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#334155] mb-1">
                {isEdit ? 'New Portal Password (optional)' : 'Initial Portal Password (optional)'}
              </label>
              <input
                type="password"
                value={form.portalPassword}
                onChange={(e) => setField('portalPassword', e.target.value)}
                placeholder="Leave blank to keep invite flow"
                className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] text-[13px] focus:outline-none focus:border-[#1E88E5]"
              />
              {fieldErrors.portalPassword ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.portalPassword}</p>
              ) : null}
            </div>
          </div>
          </div>

          <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-[#EEF3F6] bg-white flex flex-wrap items-center justify-end gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F4F8FA] text-[13px] font-semibold text-[#4D595E] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1E88E5] hover:bg-[#1976D2] text-white text-[13px] font-semibold disabled:opacity-60 cursor-pointer"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : null}
              <span>{isEdit ? 'Save changes' : 'Create student'}</span>
            </button>
          </div>
        </form>
      </div>
    </ModalPortal>
  );
}
