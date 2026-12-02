import React, { useState, useEffect } from 'react';
import Modal from '../../components/common/Modal.jsx';
import FormField from '../../components/common/FormField.jsx';
import { collegesService, studentsService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';

export default function StudentEnrollmentModal({ colleges = [], student = null, defaultCollegeId = '', onSaved, onClose }) {
  const showToast = useToast();
  const isEdit = Boolean(student);

  const [collegeId, setCollegeId] = useState(student?.collegeId || defaultCollegeId || colleges[0]?.id || '');
  const [options, setOptions] = useState({ courses: [], batches: [], trainers: [], sandboxes: [] });
  const [loadingOpts, setLoadingOpts] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    studentId: student?.studentId || '',
    fullName: student?.fullName || '',
    email: student?.email || '',
    mobileNumber: student?.mobileNumber || '',
    courseId: student?.courseId || '',
    batchId: student?.batchId || '',
    trainerId: student?.trainerId || '',
    assignedSandboxId: student?.assignedSandboxId || '',
    salesforceUsername: student?.salesforceUsername || '',
    salesforceEmail: student?.salesforceEmail || '',
    salesforceUserId: student?.salesforceUserId || '',
    portalPassword: '',
    status: student?.status || 'ACTIVE',
  });

  useEffect(() => {
    if (!collegeId) return;
    setLoadingOpts(true);
    collegesService
      .options(collegeId)
      .then((res) => {
        setOptions(res);
        setForm((prev) => ({
          ...prev,
          courseId: res.courses.some((c) => c.id === prev.courseId) ? prev.courseId : res.courses[0]?.id || '',
          batchId: res.batches.some((b) => b.id === prev.batchId) ? prev.batchId : res.batches[0]?.id || '',
          trainerId: res.trainers.some((t) => t.id === prev.trainerId) ? prev.trainerId : res.trainers[0]?.id || '',
          assignedSandboxId: res.sandboxes.some((s) => s.id === prev.assignedSandboxId)
            ? prev.assignedSandboxId
            : res.batches.find((b) => b.id === prev.batchId)?.sandboxOrg?.id || res.sandboxes[0]?.id || '',
        }));
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoadingOpts(false));
  }, [collegeId]);

  const setField = (name, val) => setForm((prev) => ({ ...prev, [name]: val }));

  const handleSubmit = async () => {
    setError('');
    if (!collegeId) return setError('Select a College.');
    if (!form.batchId) return setError('Select a Batch belonging to the selected College.');
    if (!isEdit && !form.studentId.trim()) return setError('Student ID is required.');
    if (!form.fullName.trim() || !form.email.trim() || !form.mobileNumber.trim() || !form.salesforceUsername.trim()) {
      return setError('Full Name, Email, Mobile Number, and Salesforce Username are required.');
    }

    try {
      if (isEdit) {
        await studentsService.update(student.id, {
          collegeId,
          courseId: form.courseId || undefined,
          batchId: form.batchId,
          trainerId: form.trainerId || undefined,
          assignedSandboxId: form.assignedSandboxId || '',
          fullName: form.fullName,
          email: form.email,
          mobileNumber: form.mobileNumber,
          salesforceUsername: form.salesforceUsername,
          salesforceEmail: form.salesforceEmail || undefined,
          salesforceUserId: form.salesforceUserId || undefined,
          portalPassword: form.portalPassword || undefined,
          status: form.status,
        });
        showToast('Student updated.');
      } else {
        await studentsService.create({
          ...form,
          collegeId,
          courseId: form.courseId || undefined,
          trainerId: form.trainerId || undefined,
          assignedSandboxId: form.assignedSandboxId || undefined,
          salesforceEmail: form.salesforceEmail || undefined,
          salesforceUserId: form.salesforceUserId || undefined,
          portalPassword: form.portalPassword || undefined,
        });
        showToast('Student enrolled and invitation generated.');
      }
      onSaved();
      onClose();
    } catch (e) {
      setError(e.message);
      return false;
    }
  };

  return (
    <Modal
      title={isEdit ? `Edit Student · ${student.studentId}` : 'Add Student (Enroll & Assign Sandbox)'}
      wide
      isForm
      error={error}
      onSubmit={handleSubmit}
      onClose={onClose}
      actions={[{ label: isEdit ? 'Save Changes' : 'Enroll Student', primary: true }]}
    >
      <p className="text-[12px] text-[#4d595e] mb-3.5">
        Dropdowns for Course, Batch, Trainer, and eligible Sandboxes update automatically based on the selected College.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <FormField
          name="collegeId"
          label="1. College"
          type="select"
          required
          value={collegeId}
          options={colleges.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))}
          onChange={(_, val) => setCollegeId(val)}
        />
        <FormField
          name="courseId"
          label="2. Course / Department"
          type="select"
          disabled={loadingOpts}
          value={form.courseId}
          options={
            options.courses.length
              ? options.courses.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))
              : [{ value: '', label: 'No courses configured' }]
          }
          onChange={setField}
        />
        <FormField
          name="batchId"
          label="3. Batch (College-filtered)"
          type="select"
          required
          disabled={loadingOpts}
          value={form.batchId}
          options={
            options.batches.length
              ? options.batches.map((b) => ({ value: b.id, label: `${b.code} · ${b.name}` }))
              : [{ value: '', label: 'No active batches in this college' }]
          }
          onChange={setField}
        />
        <FormField
          name="trainerId"
          label="4. Trainer (College-filtered)"
          type="select"
          disabled={loadingOpts}
          value={form.trainerId}
          options={
            options.trainers.length
              ? [{ value: '', label: 'Unassigned' }, ...options.trainers.map((t) => ({ value: t.id, label: t.fullName }))]
              : [{ value: '', label: 'No trainers in this college' }]
          }
          onChange={setField}
        />
        <FormField
          name="assignedSandboxId"
          label={isEdit ? '5. Assigned Salesforce Sandbox (Reassign revokes old sessions)' : '5. Assigned Salesforce Sandbox'}
          type="select"
          full
          disabled={loadingOpts}
          value={form.assignedSandboxId}
          options={
            options.sandboxes.length
              ? [
                  { value: '', label: 'Unassigned (assign later)' },
                  ...options.sandboxes.map((s) => ({
                    value: s.id,
                    label: `${s.name} · ${s.orgId}${s.capacity ? ` (${s._count?.assignments || 0}/${s.capacity})` : ''}`,
                  })),
                ]
              : [{ value: '', label: 'No eligible active Sandboxes' }]
          }
          onChange={setField}
        />

        <FormField
          name="studentId"
          label="Student ID"
          required
          disabled={isEdit}
          placeholder="e.g. STU2026001"
          value={form.studentId}
          onChange={setField}
        />
        <FormField
          name="fullName"
          label="Full Name"
          required
          value={form.fullName}
          onChange={setField}
        />
        <FormField
          name="email"
          label="Email Address"
          type="email"
          required
          value={form.email}
          onChange={setField}
        />
        <FormField
          name="mobileNumber"
          label="Mobile Number"
          required
          value={form.mobileNumber}
          onChange={setField}
        />
        <FormField
          name="salesforceUsername"
          label="Salesforce Sandbox Username"
          required
          placeholder="student@cloudcentric.sandbox"
          value={form.salesforceUsername}
          onChange={setField}
        />
        <FormField
          name="salesforceEmail"
          label="Salesforce Email Address"
          type="email"
          placeholder="Defaults to registered email if omitted"
          value={form.salesforceEmail}
          onChange={setField}
        />
        <FormField
          name="salesforceUserId"
          label="Salesforce User ID (Optional)"
          placeholder="Auto-captured on OAuth sign-in"
          value={form.salesforceUserId}
          onChange={setField}
        />
        <FormField
          name="portalPassword"
          label={isEdit ? 'Reset Portal Password (Optional)' : 'Portal Login Password (Optional, min 8 chars)'}
          type="password"
          placeholder="Portal login only (NOT Salesforce password)"
          value={form.portalPassword}
          onChange={setField}
        />
        {isEdit ? (
          <FormField
            name="status"
            label="Portal Access Status"
            type="select"
            value={form.status}
            options={[
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INACTIVE', label: 'Inactive' },
            ]}
            onChange={setField}
          />
        ) : null}
      </div>
    </Modal>
  );
}
