import React, { useState, useEffect, useRef, useMemo } from 'react';
import Modal from '../../components/common/Modal.jsx';
import FormField from '../../components/common/FormField.jsx';
import { collegesService, studentsService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import { extractSubmissionErrors, validateField, validators } from '../../utils/formValidators.js';

export default function StudentEnrollmentModal({ colleges = [], student = null, defaultCollegeId = '', onSaved, onClose }) {
  const showToast = useToast();
  const isEdit = Boolean(student);

  const [collegeId, setCollegeId] = useState(student?.collegeId || defaultCollegeId || colleges[0]?.id || '');
  const [options, setOptions] = useState({ courses: [], batches: [], trainers: [], sandboxes: [] });
  const [loadingOpts, setLoadingOpts] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});
  const submittingRef = useRef(false);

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

  const rules = useMemo(
    () => ({
      collegeId: {
        label: 'College',
        type: 'select',
        required: true,
        requiredMessage: 'Please select a College.',
      },
      batchId: {
        label: 'Batch',
        type: 'select',
        required: true,
        requiredMessage: 'Please select a Batch.',
      },
      studentId: {
        label: 'Student ID',
        required: !isEdit,
        requiredMessage: 'Student ID is required.',
        validate: validators.code('Student ID', 'STU1001'),
      },
      fullName: {
        label: 'Student Name',
        required: true,
        requiredMessage: 'Student Name is required.',
        validate: validators.personName('Student Name'),
      },
      email: {
        label: 'Email Address',
        type: 'email',
        required: true,
        requiredMessage: 'Email Address is required.',
        validate: validators.email(),
      },
      mobileNumber: {
        label: 'Mobile Number',
        required: true,
        requiredMessage: 'Mobile Number is required.',
        validate: validators.phone(),
      },
      salesforceUsername: {
        label: 'Salesforce Sandbox Username',
        required: true,
        requiredMessage: 'Salesforce Username is required.',
      },
      salesforceEmail: {
        label: 'Salesforce Email Address',
        type: 'email',
        validate: validators.email(),
      },
      salesforceUserId: {
        label: 'Salesforce User ID',
        validate: validators.sfUserId(),
      },
      portalPassword: {
        label: 'Portal Password',
        validate: validators.password(),
      },
    }),
    [isEdit],
  );

  const setField = (name, val) => {
    const nextForm = { ...form, [name]: val };
    setForm(nextForm);
    if (touched[name] || fieldErrors[name]) {
      const rule = rules[name];
      const msg = rule ? validateField(rule, val, { ...nextForm, collegeId }) : '';
      setFieldErrors((prev) => ({ ...prev, [name]: msg }));
    }
    if (error) setError('');
  };

  const handleBlur = (name) => {
    setTouched((prev) => ({ ...prev, [name]: true }));
    const rule = rules[name];
    if (!rule) return;
    const raw = name === 'collegeId' ? collegeId : form[name];
    const msg = validateField(rule, raw, { ...form, collegeId });
    setFieldErrors((prev) => ({ ...prev, [name]: msg }));
  };

  const handleCollegeChange = (_, val) => {
    setCollegeId(val);
    setTouched((prev) => ({ ...prev, collegeId: true }));
    const msg = validateField(rules.collegeId, val, { ...form, collegeId: val });
    setFieldErrors((prev) => ({ ...prev, collegeId: msg, batchId: '' }));
  };

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    setError('');

    const allValues = { ...form, collegeId };
    const nextErrors = {};
    const nextTouched = {};
    let firstBadField = null;

    Object.entries(rules).forEach(([name, rule]) => {
      nextTouched[name] = true;
      const msg = validateField(rule, allValues[name], allValues);
      if (msg) {
        nextErrors[name] = msg;
        if (!firstBadField) firstBadField = name;
      }
    });

    setTouched((prev) => ({ ...prev, ...nextTouched }));
    setFieldErrors(nextErrors);

    if (firstBadField) {
      const el = document.getElementById(`f-${firstBadField}`);
      if (el) el.focus();
      return false;
    }

    submittingRef.current = true;
    try {
      if (isEdit) {
        await studentsService.update(student.id, {
          collegeId,
          courseId: form.courseId || undefined,
          batchId: form.batchId,
          trainerId: form.trainerId || undefined,
          assignedSandboxId: form.assignedSandboxId || '',
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          mobileNumber: form.mobileNumber.trim(),
          salesforceUsername: form.salesforceUsername.trim(),
          salesforceEmail: form.salesforceEmail?.trim() || undefined,
          salesforceUserId: form.salesforceUserId?.trim() || undefined,
          portalPassword: form.portalPassword || undefined,
          status: form.status,
        });
        showToast('Student updated.');
      } else {
        await studentsService.create({
          ...form,
          studentId: form.studentId.trim(),
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          mobileNumber: form.mobileNumber.trim(),
          salesforceUsername: form.salesforceUsername.trim(),
          collegeId,
          courseId: form.courseId || undefined,
          trainerId: form.trainerId || undefined,
          assignedSandboxId: form.assignedSandboxId || undefined,
          salesforceEmail: form.salesforceEmail?.trim() || undefined,
          salesforceUserId: form.salesforceUserId?.trim() || undefined,
          portalPassword: form.portalPassword || undefined,
        });
        showToast('Student enrolled and invitation generated.');
      }
      onSaved();
      onClose();
    } catch (e) {
      const parsed = extractSubmissionErrors(e);
      if (parsed?.fieldErrors && Object.keys(parsed.fieldErrors).length > 0) {
        setFieldErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
        const firstServerField = Object.keys(parsed.fieldErrors)[0];
        const el = document.getElementById(`f-${firstServerField}`);
        if (el) el.focus();
      } else {
        setError(e.message || 'Unable to save student record.');
      }
      return false;
    } finally {
      submittingRef.current = false;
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
          error={fieldErrors.collegeId || ''}
          options={
            colleges.length
              ? colleges.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))
              : [{ value: '', label: 'No active colleges available' }]
          }
          onChange={handleCollegeChange}
          onBlur={handleBlur}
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
          error={fieldErrors.batchId || ''}
          options={
            options.batches.length
              ? options.batches.map((b) => ({ value: b.id, label: `${b.code} · ${b.name}` }))
              : [{ value: '', label: 'No active batches in this college' }]
          }
          onChange={setField}
          onBlur={handleBlur}
        />
        <FormField
          name="trainerId"
          label="4. Trainer (College-filtered)"
          type="select"
          disabled={loadingOpts}
          value={form.trainerId}
          error={fieldErrors.trainerId || ''}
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
          error={fieldErrors.assignedSandboxId || ''}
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
          placeholder="STU1001"
          hint="Unique alphanumeric ID (e.g. STU1001)"
          value={form.studentId}
          error={fieldErrors.studentId || ''}
          onChange={setField}
          onBlur={handleBlur}
        />
        <FormField
          name="fullName"
          label="Full Name"
          required
          placeholder="Rahul Sharma"
          hint="Alphabetic characters and standard punctuation"
          value={form.fullName}
          error={fieldErrors.fullName || ''}
          onChange={setField}
          onBlur={handleBlur}
        />
        <FormField
          name="email"
          label="Email Address"
          type="email"
          required
          placeholder="rahul@example.com"
          hint="Valid email address (used for portal login)"
          value={form.email}
          error={fieldErrors.email || ''}
          onChange={setField}
          onBlur={handleBlur}
        />
        <FormField
          name="mobileNumber"
          label="Mobile Number"
          type="tel"
          required
          placeholder="+91 9876543210"
          hint="7–15 digits with optional country code"
          value={form.mobileNumber}
          error={fieldErrors.mobileNumber || ''}
          onChange={setField}
          onBlur={handleBlur}
        />
        <FormField
          name="salesforceUsername"
          label="Salesforce Sandbox Username"
          type="text"
          required
          placeholder="student@cloudcentric.in.coep2"
          hint="Must match student's Salesforce Sandbox username"
          value={form.salesforceUsername}
          error={fieldErrors.salesforceUsername || ''}
          onChange={setField}
          onBlur={handleBlur}
        />
        <FormField
          name="salesforceEmail"
          label="Salesforce Email Address"
          type="email"
          placeholder="rahul@example.com (optional)"
          hint="Defaults to registered email if left blank"
          value={form.salesforceEmail}
          error={fieldErrors.salesforceEmail || ''}
          onChange={setField}
          onBlur={handleBlur}
        />
        <FormField
          name="salesforceUserId"
          label="Salesforce User ID (Optional)"
          placeholder="005XXXXXXXXXXXX"
          hint="Optional 15- or 18-character ID starting with 005"
          value={form.salesforceUserId}
          error={fieldErrors.salesforceUserId || ''}
          onChange={setField}
          onBlur={handleBlur}
        />
        <FormField
          name="portalPassword"
          label={isEdit ? 'Reset Portal Password (Optional)' : 'Portal Login Password (Optional)'}
          type="password"
          placeholder="Min 8 chars with letters & numbers"
          hint="At least 8 characters with letters and numbers (NOT Salesforce password)"
          value={form.portalPassword}
          error={fieldErrors.portalPassword || ''}
          onChange={setField}
          onBlur={handleBlur}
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
