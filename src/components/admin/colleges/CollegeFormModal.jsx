import React, { useEffect, useState } from 'react';
import { Building2, Loader2, X } from 'lucide-react';
import { collegesService } from '../../../services/portal.service.js';
import { validators } from '../../../utils/formValidators.js';
import ModalPortal from '../../common/ModalPortal.jsx';

function splitLocationFallback(college) {
  if (!college) {
    return {
      campusName: '',
      city: '',
      state: '',
      country: 'India',
    };
  }
  return {
    campusName: college.campusName || '',
    city: college.city || '',
    state: college.state || '',
    country: college.country || 'India',
  };
}

export default function CollegeFormModal({ open, college = null, onClose, onSaved }) {
  const isEdit = Boolean(college?.id);
  const [form, setForm] = useState({
    name: '',
    code: '',
    campusName: '',
    city: '',
    state: '',
    country: 'India',
    coordinatorName: '',
    email: '',
    contactNumber: '',
    status: 'ACTIVE',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setFieldErrors({});
    if (college?.id) {
      const loc = splitLocationFallback(college);
      setForm({
        name: college.name || '',
        code: college.code || '',
        campusName: loc.campusName,
        city: loc.city,
        state: loc.state,
        country: loc.country,
        coordinatorName: college.managerName || college.coordinatorName || '',
        email: college.managerEmail || college.email || '',
        contactNumber: college.contactNumber || '',
        status: college.status || 'ACTIVE',
      });
    } else {
      setForm({
        name: '',
        code: '',
        campusName: '',
        city: '',
        state: '',
        country: 'India',
        coordinatorName: '',
        email: '',
        contactNumber: '',
        status: 'ACTIVE',
      });
    }
  }, [open, college]);

  if (!open) return null;

  const setField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  const validateForm = () => {
    const errs = {};
    const nameErr = validators.minLength(2, 'College Name')(form.name);
    if (nameErr) errs.name = nameErr;

    const codeErr = validators.code('College Code', 'SRM-CHN')(form.code);
    if (codeErr) errs.code = codeErr;

    if (!form.campusName.trim() && !form.city.trim()) {
      errs.city = 'Please enter at least Campus Name or City.';
    }

    const mgrErr = validators.personName('College Manager')(form.coordinatorName);
    if (mgrErr) errs.coordinatorName = mgrErr;

    const emailErr = validators.email()(form.email);
    if (emailErr) errs.email = emailErr;

    const phoneErr = validators.phone()(form.contactNumber);
    if (phoneErr) errs.contactNumber = phoneErr;

    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validateForm();
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError('Please fix the highlighted fields.');
      return;
    }

    setSubmitting(true);
    setError('');
    setFieldErrors({});
    try {
      const address = [form.campusName, form.city, form.state, form.country]
        .map((v) => String(v || '').trim())
        .filter(Boolean)
        .join(', ');

      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        campusName: form.campusName.trim() || undefined,
        city: form.city.trim() || undefined,
        state: form.state.trim() || undefined,
        country: form.country.trim() || 'India',
        address,
        coordinatorName: form.coordinatorName.trim(),
        email: form.email.trim().toLowerCase(),
        contactNumber: form.contactNumber.trim(),
        status: form.status,
      };

      const saved = isEdit
        ? await collegesService.update(college.id, payload)
        : await collegesService.create(payload);

      onSaved?.(saved, isEdit);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Unable to save college details.');
      if (err?.fieldErrors) setFieldErrors(err.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  };

  const inputCls =
    'w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15';

  return (
    <ModalPortal onClose={onClose} closeOnBackdrop={!submitting} closeOnEscape={!submitting}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="college-modal-title"
        className="my-auto mx-auto bg-white rounded-[18px] border border-[#E1E8EE] shadow-xl w-full max-w-[680px] max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <div className="px-4 sm:px-6 py-4 border-b border-[#EEF3F6] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#EBF4FF] text-[#1A6FE0] flex items-center justify-center">
              <Building2 size={18} />
            </div>
            <div>
              <h2 id="college-modal-title" className="text-[16px] font-bold text-[#1B2124]">
                {isEdit ? 'Edit College' : 'Add College'}
              </h2>
              <p className="text-[12px] text-[#6B7A86]">
                {isEdit
                  ? 'Update institution profile, campus location, manager, and status'
                  : 'Enroll a partner college into the Salesforce training programme'}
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

        <form onSubmit={handleSubmit} noValidate className="flex flex-col flex-1 min-h-0">
          <div className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 space-y-4">
          {error ? (
            <div className="p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12.5px]">
              {error}
            </div>
          ) : null}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="col-name" className="block text-[12px] font-semibold text-[#334155] mb-1">
                College Name *
              </label>
              <input
                id="col-name"
                type="text"
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
                placeholder="e.g. SRM Institute of Science & Technology"
                className={inputCls}
                required
              />
              {fieldErrors.name ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.name}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="col-code" className="block text-[12px] font-semibold text-[#334155] mb-1">
                College Code *
              </label>
              <input
                id="col-code"
                type="text"
                value={form.code}
                onChange={(e) => setField('code', e.target.value.toUpperCase())}
                placeholder="e.g. SRM-CHN"
                className={inputCls}
                required
              />
              {fieldErrors.code ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.code}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="col-campus" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Campus Name
              </label>
              <input
                id="col-campus"
                type="text"
                value={form.campusName}
                onChange={(e) => setField('campusName', e.target.value)}
                placeholder="e.g. Chennai Campus"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="col-city" className="block text-[12px] font-semibold text-[#334155] mb-1">
                City *
              </label>
              <input
                id="col-city"
                type="text"
                value={form.city}
                onChange={(e) => setField('city', e.target.value)}
                placeholder="e.g. Chennai"
                className={inputCls}
              />
              {fieldErrors.city ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.city}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="col-state" className="block text-[12px] font-semibold text-[#334155] mb-1">
                State
              </label>
              <input
                id="col-state"
                type="text"
                value={form.state}
                onChange={(e) => setField('state', e.target.value)}
                placeholder="e.g. Tamil Nadu"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="col-country" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Country
              </label>
              <input
                id="col-country"
                type="text"
                value={form.country}
                onChange={(e) => setField('country', e.target.value)}
                placeholder="e.g. India"
                className={inputCls}
              />
            </div>

            <div>
              <label htmlFor="col-manager" className="block text-[12px] font-semibold text-[#334155] mb-1">
                College Manager *
              </label>
              <input
                id="col-manager"
                type="text"
                value={form.coordinatorName}
                onChange={(e) => setField('coordinatorName', e.target.value)}
                placeholder="e.g. Dr. Priya Nair"
                className={inputCls}
                required
              />
              {fieldErrors.coordinatorName ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.coordinatorName}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="col-email" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Manager Email *
              </label>
              <input
                id="col-email"
                type="email"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                placeholder="e.g. priya.nair@srmist.edu.in"
                className={inputCls}
                required
              />
              {fieldErrors.email ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.email}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="col-phone" className="block text-[12px] font-semibold text-[#334155] mb-1">
                Contact Number *
              </label>
              <input
                id="col-phone"
                type="tel"
                value={form.contactNumber}
                onChange={(e) => setField('contactNumber', e.target.value)}
                placeholder="+91 9876543210"
                className={inputCls}
                required
              />
              {fieldErrors.contactNumber ? (
                <p className="text-[11px] text-[#DC2626] mt-1">{fieldErrors.contactNumber}</p>
              ) : null}
            </div>

            <div>
              <label htmlFor="col-status" className="block text-[12px] font-semibold text-[#334155] mb-1">
                College Status
              </label>
              <select
                id="col-status"
                value={form.status}
                onChange={(e) => setField('status', e.target.value)}
                className={`${inputCls} cursor-pointer`}
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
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
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1A6FE0] hover:bg-[#1259B8] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 size={14} className="animate-spin" /> : null}
              <span>{isEdit ? 'Save Changes' : 'Create College'}</span>
            </button>
          </div>
        </form>
      </div>
    </ModalPortal>
  );
}
