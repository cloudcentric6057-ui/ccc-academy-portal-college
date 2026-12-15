import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2 } from 'lucide-react';
import { coordinatorProfileService } from '../../../services/coordinatorProfileService.js';

function PasswordInput({
  id,
  label,
  value,
  error,
  required = true,
  autoComplete,
  onChange,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div>
      <label htmlFor={id} className="block text-[12px] font-semibold text-[#1B2124] mb-1.5">
        {label}
        {required ? <span className="text-[#DC2626] ml-0.5">*</span> : null}
      </label>

      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          autoComplete={autoComplete}
          className={`w-full h-[38px] pl-3 pr-10 rounded-[9px] border bg-white text-[13px] text-[#1B2124] focus:outline-none transition-colors ${
            error
              ? 'border-[#EF4444] focus:border-[#EF4444] focus:ring-2 focus:ring-[#EF4444]/15'
              : 'border-[#DCE5EB] focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15'
          }`}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7A86] hover:text-[#1B2124] p-1 cursor-pointer"
        >
          {visible ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>

      {error ? (
        <p className="text-[11.5px] text-[#DC2626] mt-1">{error}</p>
      ) : null}
    </div>
  );
}

export default function ChangePasswordCard({
  hasPassword = true,
  onSuccess,
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const next = {};
    if (hasPassword && !currentPassword) {
      next.currentPassword = 'Current password is required.';
    }
    if (!newPassword) {
      next.newPassword = 'New password is required.';
    } else if (
      newPassword.length < 8 ||
      !/[A-Za-z]/.test(newPassword) ||
      !/\d/.test(newPassword)
    ) {
      next.newPassword = 'New password must be at least 8 characters with letters and numbers.';
    }
    if (!confirmNewPassword) {
      next.confirmNewPassword = 'Please confirm your new password.';
    } else if (confirmNewPassword !== newPassword) {
      next.confirmNewPassword = 'Passwords do not match.';
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    setSuccessMsg('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      const res = await coordinatorProfileService.changePassword({
        currentPassword,
        newPassword,
        confirmNewPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setFieldErrors({});
      const msg = res?.message || 'Password updated successfully.';
      setSuccessMsg(msg);
      onSuccess?.(msg);
    } catch (err) {
      setServerError(err?.message || 'Unable to update password.');
      if (err?.fieldErrors) {
        setFieldErrors((prev) => ({ ...prev, ...err.fieldErrors }));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const clearFieldError = (key) => {
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  };

  return (
    <section
      aria-label="Change Password"
      className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-6"
    >
      <h2 className="text-[16px] font-bold text-[#1B2124]">
        Change password
      </h2>

      {serverError ? (
        <div className="mt-4 p-3 rounded-[10px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[12.5px] flex items-start gap-2">
          <AlertCircle size={15} className="shrink-0 mt-0.5" />
          <span>{serverError}</span>
        </div>
      ) : null}

      {successMsg ? (
        <div className="mt-4 p-3 rounded-[10px] bg-[#E7F8F0] border border-[#BBF7D0] text-[#047857] text-[12.5px] flex items-start gap-2">
          <CheckCircle2 size={15} className="shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate>
        <div className="sm:w-1/2 sm:pr-2">
          <PasswordInput
            id="coord-current-password"
            label="Current password"
            value={currentPassword}
            required={hasPassword}
            autoComplete="current-password"
            error={fieldErrors.currentPassword}
            onChange={(val) => {
              setCurrentPassword(val);
              clearFieldError('currentPassword');
            }}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <PasswordInput
            id="coord-new-password"
            label="New password"
            value={newPassword}
            autoComplete="new-password"
            error={fieldErrors.newPassword}
            onChange={(val) => {
              setNewPassword(val);
              clearFieldError('newPassword');
            }}
          />

          <PasswordInput
            id="coord-confirm-password"
            label="Confirm new password"
            value={confirmNewPassword}
            autoComplete="new-password"
            error={fieldErrors.confirmNewPassword}
            onChange={(val) => {
              setConfirmNewPassword(val);
              clearFieldError('confirmNewPassword');
            }}
          />
        </div>

        <p className="text-[11.5px] text-[#6B7A86]">
          At least 8 characters, with letters and numbers.
        </p>

        <div>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[9px] bg-[#1E88E5] hover:bg-[#1976D2] text-white text-[13px] font-semibold transition-colors disabled:opacity-60 cursor-pointer shadow-[0_1px_3px_rgba(30,136,229,0.25)]"
          >
            {submitting ? <Loader2 size={14} className="animate-spin" /> : null}
            <span>{submitting ? 'Updating…' : 'Update password'}</span>
          </button>
        </div>
      </form>
    </section>
  );
}
