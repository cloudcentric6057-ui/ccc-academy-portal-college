import React, { useState } from 'react';
import { useAuth, ROLE_LABELS } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { authService } from '../../services/portal.service.js';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Badge from '../../components/common/Badge.jsx';
import FormField from '../../components/common/FormField.jsx';
import { Avatar } from '../../components/common/Avatar.jsx';
import Icon from '../../components/common/Icon.jsx';
import { validators, validateField, extractSubmissionErrors } from '../../utils/formValidators.js';
import { btnClass, GRID_2, KV_CLS } from '../../utils/uiClasses.js';

export default function ProfilePage() {
  const { user, roleCode, permissions, logout } = useAuth();
  const showToast = useToast();

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [pwServerErr, setPwServerErr] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  if (!user) return null;

  const hasExistingPassword = user.hasPassword !== false;

  const pwRules = {
    currentPassword: {
      name: 'currentPassword',
      label: 'Current Password',
      type: 'password',
      required: hasExistingPassword,
      requiredMessage: 'Current password is required.',
    },
    newPassword: {
      name: 'newPassword',
      label: 'New Password',
      type: 'password',
      required: true,
      requiredMessage: 'New password is required.',
      validate: validators.complexPassword(),
    },
    confirmNewPassword: {
      name: 'confirmNewPassword',
      label: 'Confirm New Password',
      type: 'password',
      required: true,
      requiredMessage: 'Please confirm your new password.',
      validateWhenEmpty: true,
      validate: validators.confirmPassword('newPassword', 'Confirm New Password'),
    },
  };

  const setPwField = (name, val) => {
    const next = { ...pwForm, [name]: val };
    setPwForm(next);
    setPwServerErr('');
    setPwErrors((prev) => {
      const updated = { ...prev };
      if (prev[name]) updated[name] = validateField(pwRules[name], val, next);
      if (name === 'newPassword' && (prev.confirmNewPassword || next.confirmNewPassword)) {
        updated.confirmNewPassword = validateField(pwRules.confirmNewPassword, next.confirmNewPassword, next);
      }
      return updated;
    });
  };

  const handlePwBlur = (name) => {
    setPwErrors((prev) => ({
      ...prev,
      [name]: validateField(pwRules[name], pwForm[name], pwForm),
    }));
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwServerErr('');
    const nextErrors = {};
    Object.entries(pwRules).forEach(([k, rule]) => {
      const msg = validateField(rule, pwForm[k], pwForm);
      if (msg) nextErrors[k] = msg;
    });
    setPwErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setPwBusy(true);
    try {
      await authService.changePassword({
        currentPassword: hasExistingPassword ? pwForm.currentPassword : undefined,
        newPassword: pwForm.newPassword,
        confirmNewPassword: pwForm.confirmNewPassword,
      });
      setPwForm({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
      setPwErrors({});
      showToast('Portal password updated successfully.');
    } catch (err) {
      const parsed = extractSubmissionErrors(err);
      if (parsed?.fieldErrors && Object.keys(parsed.fieldErrors).length > 0) {
        setPwErrors((prev) => ({ ...prev, ...parsed.fieldErrors }));
      } else {
        setPwServerErr(err?.message || 'Unable to update password.');
      }
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title="My Account & Security Profile"
        sub="Authenticated identity, assigned role permissions, and Salesforce session scope."
        actions={
          <button type="button" className={btnClass('danger')} onClick={logout}>
            <Icon name="logout" size={16} /> Sign Out
          </button>
        }
      />

      <div className={GRID_2}>
        <Card title="Portal Identity">
          <div className="flex items-center gap-4 pb-5 mb-5 border-b border-[#edf2f5]">
            <Avatar name={user.fullName || user.email} size="lg" />
            <div>
              <div className="text-[18px] font-extrabold">{user.fullName || 'Portal User'}</div>
              <div className="text-[13px] text-[#4d595e]">{user.email}</div>
              <div className="mt-1.5">
                <Badge tone="blue">{ROLE_LABELS[roleCode] || roleCode}</Badge>
              </div>
            </div>
          </div>

          <dl className={KV_CLS}>
            <dt>Role Code</dt>
            <dd className="font-mono">{roleCode || '—'}</dd>
            <dt>College Scope</dt>
            <dd>{user.college?.name || user.collegeId || 'Global / None'}</dd>
            {user.salesforceUsername && (
              <>
                <dt>SF Username</dt>
                <dd className="font-mono text-[12px]">{user.salesforceUsername}</dd>
              </>
            )}
            {user.salesforceOrg && (
              <>
                <dt>Salesforce Org</dt>
                <dd>{user.salesforceOrg.name || user.salesforceOrg.orgId}</dd>
              </>
            )}
            <dt>Last Login</dt>
            <dd>{user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Active Session'}</dd>
          </dl>
        </Card>

        <Card title="Change Portal Password" sub="Update your portal password without affecting Salesforce credentials">
          <form onSubmit={handleChangePassword} noValidate>
            {pwServerErr ? (
              <div className="bg-[#fdeaea] text-[#b4232a] rounded-[8px] px-3 py-2 text-[12.5px] font-semibold mb-3" role="alert">
                {pwServerErr}
              </div>
            ) : null}
            {hasExistingPassword ? (
              <FormField
                name="currentPassword"
                idPrefix="pw"
                label="Current Password"
                type="password"
                required
                autoComplete="current-password"
                placeholder="Enter current password"
                value={pwForm.currentPassword}
                error={pwErrors.currentPassword || ''}
                onChange={setPwField}
                onBlur={handlePwBlur}
              />
            ) : null}
            <FormField
              name="newPassword"
              idPrefix="pw"
              label="New Password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Min 8 chars (Aa1@...)"
              hint="8+ chars with uppercase, lowercase, number, and special character"
              value={pwForm.newPassword}
              error={pwErrors.newPassword || ''}
              onChange={setPwField}
              onBlur={handlePwBlur}
            />
            <FormField
              name="confirmNewPassword"
              idPrefix="pw"
              label="Confirm New Password"
              type="password"
              required
              autoComplete="new-password"
              placeholder="Re-enter new password"
              value={pwForm.confirmNewPassword}
              error={pwErrors.confirmNewPassword || ''}
              onChange={setPwField}
              onBlur={handlePwBlur}
            />
            <button type="submit" className={btnClass('primary', { loading: pwBusy })} disabled={pwBusy}>
              <Icon name="lock" size={15} /> Update Portal Password
            </button>
          </form>
        </Card>
      </div>

      <Card title="Effective Permissions" sub={`${permissions?.length || 0} RBAC capabilities active on this session`}>
        <div className="flex flex-wrap gap-2">
          {(permissions || []).length === 0 ? (
            <span className="text-[13px] text-[#4d595e]">No granular permissions returned.</span>
          ) : (
            permissions.map((perm) => (
              <Badge key={perm} tone="neutral">
                {perm}
              </Badge>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
