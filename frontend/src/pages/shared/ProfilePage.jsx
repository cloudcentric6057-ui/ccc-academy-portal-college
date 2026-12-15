import React, { useState, useEffect, useCallback } from 'react';
import { ExternalLink, RefreshCw, Unlink, Upload } from 'lucide-react';
import { useAuth, ROLE_LABELS } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { authService, studentTrailheadService } from '../../services/portal.service.js';
import {
  formatTrailheadMetric,
  parseTrailblazerInput,
} from '../../services/trailhead/trailheadIntegrationService.js';
import TrailheadImportModal from '../../components/trailhead/TrailheadImportModal.jsx';
import CoordinatorProfilePage from '../../components/coordinator/profile/CoordinatorProfilePage.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import Card from '../../components/common/Card.jsx';
import Badge from '../../components/common/Badge.jsx';
import FormField from '../../components/common/FormField.jsx';
import { Avatar } from '../../components/common/Avatar.jsx';
import Icon from '../../components/common/Icon.jsx';
import { validators, validateField, extractSubmissionErrors } from '../../utils/formValidators.js';
import { btnClass, INPUT_CLS } from '../../utils/uiClasses.js';

const CONNECTION_BADGES = {
  NOT_CONNECTED: { label: 'Not Connected', tone: 'neutral' },
  VERIFYING: { label: 'Verifying', tone: 'blue' },
  CONNECTED: { label: 'Connected', tone: 'green' },
  SYNCING: { label: 'Syncing', tone: 'blue' },
  SYNC_FAILED: { label: 'Sync Failed', tone: 'red' },
  PROFILE_NOT_FOUND: { label: 'Profile Not Found', tone: 'red' },
};

export default function ProfilePage() {
  const { user, roleCode, logout, refreshUser } = useAuth();
  const showToast = useToast();

  const [trailblazer, setTrailblazer] = useState(user?.trailblazerUsername || '');
  const [trailblazerErr, setTrailblazerErr] = useState('');
  const [trailblazerBusy, setTrailblazerBusy] = useState(false);
  const [thState, setThState] = useState('NOT_CONNECTED');
  const [thDetails, setThDetails] = useState(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirmNewPassword: '' });
  const [pwErrors, setPwErrors] = useState({});
  const [pwServerErr, setPwServerErr] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  const loadStudentTrailhead = useCallback(async () => {
    if (roleCode !== 'STUDENT' || !studentTrailheadService?.profile) return;
    try {
      const res = await studentTrailheadService.profile();
      if (res?.connected) {
        setThDetails(res);
        setThState(res.syncStatus === 'SYNC_FAILED' ? 'SYNC_FAILED' : 'CONNECTED');
        if (res.profile?.trailblazerUsername) {
          setTrailblazer(res.profile.trailblazerUsername);
        }
      } else {
        setThDetails(null);
        setThState('NOT_CONNECTED');
      }
    } catch {
      // Non-fatal on older sessions
    }
  }, [roleCode]);

  useEffect(() => {
    setTrailblazer(user?.trailblazerUsername || '');
    if (user?.trailblazerUsername) {
      setThState('CONNECTED');
    } else {
      setThState('NOT_CONNECTED');
    }
  }, [user?.trailblazerUsername]);

  useEffect(() => {
    loadStudentTrailhead();
  }, [loadStudentTrailhead]);

  if (!user) return null;

  if (roleCode === 'COLLEGE_COORDINATOR') {
    return <CoordinatorProfilePage />;
  }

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

  const student = user.studentProfile;
  const trainer = user.trainerProfile;
  const coordinator = user.coordinatorProfile;
  const handleSaveTrailhead = async (e) => {
    e.preventDefault();
    const parsed = parseTrailblazerInput(trailblazer);
    if (!parsed.valid) {
      setTrailblazerErr(parsed.error);
      return;
    }
    const cleanHandle = parsed.username;
    setTrailblazerErr('');
    setTrailblazerBusy(true);
    setThState('VERIFYING');
    try {
      await authService.updateTrailhead(cleanHandle);
      if (roleCode === 'STUDENT' && studentTrailheadService?.connect) {
        const connected = await studentTrailheadService.connect(trailblazer.trim());
        setThDetails(connected);
      }
      setTrailblazer(cleanHandle);
      setThState('CONNECTED');
      await refreshUser();
      showToast('Trailhead username verified and saved.');
    } catch (err) {
      const parsedErr = extractSubmissionErrors(err);
      const msg =
        parsedErr?.fieldErrors?.trailblazerUsername || err?.message || 'Unable to save Trailhead username.';
      setTrailblazerErr(msg);
      setThState(msg.toLowerCase().includes('not found') ? 'PROFILE_NOT_FOUND' : 'SYNC_FAILED');
    } finally {
      setTrailblazerBusy(false);
    }
  };

  const handleSyncTrailhead = async () => {
    if (!studentTrailheadService?.sync) return;
    setSyncBusy(true);
    setThState('SYNCING');
    try {
      const res = await studentTrailheadService.sync();
      setThDetails(res);
      setThState(res?.syncStatus === 'SYNC_FAILED' ? 'SYNC_FAILED' : 'CONNECTED');
      showToast(res?.syncMessage || 'Trailhead synchronization complete.');
    } catch (err) {
      setThState('SYNC_FAILED');
      showToast(err?.message || 'Trailhead sync failed.', 'error');
    } finally {
      setSyncBusy(false);
    }
  };

  const handleImportTrailhead = async (exportData) => {
    const res = await studentTrailheadService.sync(exportData);
    setThDetails(res);
    setThState('CONNECTED');
    showToast('Verified Trailhead achievements imported successfully.');
  };

  const handleDisconnectTrailhead = async () => {
    if (!studentTrailheadService?.disconnect) return;
    setTrailblazerBusy(true);
    try {
      await studentTrailheadService.disconnect();
      setTrailblazer('');
      setThDetails(null);
      setThState('NOT_CONNECTED');
      await refreshUser();
      showToast('Trailhead account disconnected.');
    } catch (err) {
      showToast(err?.message || 'Unable to disconnect Trailhead account.', 'error');
    } finally {
      setTrailblazerBusy(false);
    }
  };

  const phone = student?.mobileNumber || trainer?.mobileNumber || coordinator?.mobileNumber || '';
  const collegeName =
    student?.college?.name ||
    coordinator?.college?.name ||
    trainer?.college?.name ||
    user.college?.name ||
    user.collegeId ||
    'Global / None';
  const batchText = student?.batch
    ? [student.batch.code, student.batch.name].filter(Boolean).join(' · ')
    : '';
  const regNo = student?.studentId || trainer?.trainerId || coordinator?.coordinatorCode || '';
  const programme = student?.course?.name || student?.course?.code || '';
  const sfUsername =
    user.salesforceUsername ||
    student?.salesforceUsername ||
    trainer?.salesforceProductionUsername ||
    coordinator?.salesforceProductionUsername ||
    '';

  const profileRows = [
    ['Email', user.email || '—'],
    ...(phone ? [['Phone', phone]] : []),
    ['College', collegeName],
    ...(batchText ? [['Batch', batchText]] : []),
    ...(regNo ? [['Reg no.', regNo]] : []),
    ...(programme ? [['Programme', programme]] : []),
    ...(!student ? [['Role code', roleCode || '—']] : []),
    ['Last login', user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : 'Active Session'],
  ];

  return (
    <div className="w-full space-y-5">
      <PageHeader
        title="My profile"
        sub="Your account details and security settings"
        actions={
          <button type="button" className={btnClass('danger')} onClick={logout}>
            <Icon name="logout" size={16} /> Sign Out
          </button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(290px,350px)_1fr] gap-5 items-stretch">
        {/* Left Profile Summary Card */}
        <section className="bg-white rounded-[16px] shadow-[var(--shadow-card)] border border-[#e7eef2] p-6 min-w-0 h-full flex flex-col">
          <div className="flex flex-col items-center text-center">
            <Avatar name={user.fullName || user.email} size="lg" />
            <h2 className="mt-3.5 text-[18px] font-extrabold text-[#1B2124]">
              {user.fullName || 'Portal User'}
            </h2>
            <p className="mt-0.5 text-[13.5px] font-medium text-[#4D595E]">
              {ROLE_LABELS[roleCode] || roleCode}
            </p>
            <div className="mt-2.5">
              <Badge tone={user.isActive === false ? 'neutral' : 'green'}>
                {user.isActive === false ? 'Inactive' : 'Active'}
              </Badge>
            </div>
          </div>

          <dl className="mt-6 space-y-3.5 text-[13.5px]">
            {profileRows.map(([label, value]) => (
              <div key={label} className="flex items-start gap-3">
                <dt className="w-[84px] shrink-0 text-[#5C6B73] font-medium">{label}</dt>
                <dd className="m-0 min-w-0 flex-1 text-[#1B2124] font-semibold break-words">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Right Stacked Cards */}
        <div className="flex flex-col gap-5 min-w-0 h-full">
          <Card
            title="Trailhead & Salesforce"
            sub="Your Trailblazer username lets us track your points and badges"
            className="!rounded-[16px]"
            actions={
              roleCode === 'STUDENT' ? (
                <Badge tone={(CONNECTION_BADGES[thState] || CONNECTION_BADGES.NOT_CONNECTED).tone}>
                  {(CONNECTION_BADGES[thState] || CONNECTION_BADGES.NOT_CONNECTED).label}
                </Badge>
              ) : null
            }
          >
            <form onSubmit={handleSaveTrailhead} noValidate>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="trailblazer-username" className="font-bold text-[13px] text-[#1B2124]">
                    Trailblazer username{' '}
                    <span className="text-[#b4232a]" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id="trailblazer-username"
                    type="text"
                    className={`${INPUT_CLS} !rounded-[10px] !min-h-[44px]`}
                    placeholder="rkashyap83 or https://www.salesforce.com/trailblazer/rkashyap83"
                    value={trailblazer}
                    onChange={(e) => {
                      setTrailblazer(e.target.value);
                      if (trailblazerErr) setTrailblazerErr('');
                    }}
                    aria-invalid={Boolean(trailblazerErr)}
                    required
                  />
                  {trailblazerErr ? (
                    <p className="text-[12px] font-semibold text-[#b4232a] flex items-start gap-1.5 m-0" role="alert">
                      <span className="mt-[2px] shrink-0">
                        <Icon name="alert" size={13} />
                      </span>
                      <span>{trailblazerErr}</span>
                    </p>
                  ) : null}
                  <p className="text-[12px] text-[#5C6B73] m-0">
                    Enter your Trailblazer handle or full trailblazer/ profile URL.
                  </p>
                </div>

                <div className="flex flex-col gap-1.5">
                  <span className="font-bold text-[13px] text-[#1B2124]">
                    Salesforce practice-org username
                  </span>
                  <div className="w-full min-h-[44px] px-3.5 py-2.5 rounded-[10px] border border-[#D4DFE5] bg-[#EBF2F5] text-[13.5px] font-medium text-[#4D595E] flex items-center truncate">
                    {sfUsername || user.email || 'Not linked'}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 mt-4">
                <button
                  type="submit"
                  disabled={trailblazerBusy}
                  className={btnClass('primary', { loading: trailblazerBusy, extra: '!rounded-[10px] !px-5 !py-2.5' })}
                >
                  Save Trailhead username
                </button>

                {roleCode === 'STUDENT' && thDetails?.connected ? (
                  <>
                    <button
                      type="button"
                      disabled={syncBusy}
                      onClick={handleSyncTrailhead}
                      className={btnClass('secondary', { loading: syncBusy, extra: '!rounded-[10px] !px-4 !py-2.5 inline-flex items-center gap-1.5' })}
                    >
                      <RefreshCw size={14} className={syncBusy ? 'animate-spin' : ''} />
                      <span>Sync Trailhead Data</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setImportOpen(true)}
                      className={btnClass('secondary', { extra: '!rounded-[10px] !px-4 !py-2.5 inline-flex items-center gap-1.5' })}
                    >
                      <Upload size={14} />
                      <span>Manual Override</span>
                    </button>
                    <button
                      type="button"
                      disabled={trailblazerBusy}
                      onClick={handleDisconnectTrailhead}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] border border-[#FECACA] text-[#B91C1C] bg-white hover:bg-[#FEF2F2] text-[13px] font-semibold cursor-pointer"
                    >
                      <Unlink size={14} />
                      <span>Disconnect</span>
                    </button>
                  </>
                ) : null}
              </div>

              {roleCode === 'STUDENT' && thDetails?.connected && thDetails?.profile ? (
                <div className="mt-4 pt-4 border-t border-[#EDF2F5] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                    <div className="text-[#4D595E]">
                      Profile URL:{' '}
                      <a
                        href={thDetails.profile.profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#1A6FE0] hover:underline inline-flex items-center gap-1"
                      >
                        {thDetails.profile.profileUrl}
                        <ExternalLink size={12} />
                      </a>
                    </div>
                    <div className="text-[#5C6B73]">
                      Last sync:{' '}
                      <strong className="text-[#1B2124]">
                        {thDetails.profile.lastSyncedAt
                          ? new Date(thDetails.profile.lastSyncedAt).toLocaleString()
                          : 'Not synchronized yet'}
                      </strong>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-[10px] bg-[#F8FAFC] border border-[#E7EEF2] px-3 py-2">
                      <div className="text-[11px] text-[#5C6B73] font-medium">Current rank</div>
                      <div className="text-[14px] font-bold text-[#1B2124] mt-0.5">
                        {thDetails.profile.currentRank || 'Not Available'}
                      </div>
                    </div>
                    <div className="rounded-[10px] bg-[#F8FAFC] border border-[#E7EEF2] px-3 py-2">
                      <div className="text-[11px] text-[#5C6B73] font-medium">Total points</div>
                      <div className="text-[14px] font-bold text-[#1B2124] mt-0.5 tabular-nums">
                        {formatTrailheadMetric(thDetails.profile.totalPoints)}
                      </div>
                    </div>
                    <div className="rounded-[10px] bg-[#F8FAFC] border border-[#E7EEF2] px-3 py-2">
                      <div className="text-[11px] text-[#5C6B73] font-medium">Total badges</div>
                      <div className="text-[14px] font-bold text-[#1B2124] mt-0.5 tabular-nums">
                        {formatTrailheadMetric(thDetails.profile.totalBadges)}
                      </div>
                    </div>
                    <div className="rounded-[10px] bg-[#F8FAFC] border border-[#E7EEF2] px-3 py-2">
                      <div className="text-[11px] text-[#5C6B73] font-medium">Superbadges</div>
                      <div className="text-[14px] font-bold text-[#1B2124] mt-0.5 tabular-nums">
                        {formatTrailheadMetric(thDetails.profile.totalSuperbadges)}
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </form>
          </Card>

          <TrailheadImportModal
            open={importOpen}
            username={thDetails?.profile?.trailblazerUsername || trailblazer}
            initialProfile={thDetails?.profile}
            onClose={() => setImportOpen(false)}
            onSubmitImport={handleImportTrailhead}
          />

          <Card title="Change password" className="!rounded-[16px] flex-1">
            <form onSubmit={handleChangePassword} noValidate>
              {pwServerErr ? (
                <div className="bg-[#fdeaea] text-[#b4232a] rounded-[8px] px-3 py-2 text-[12.5px] font-semibold mb-4" role="alert">
                  {pwServerErr}
                </div>
              ) : null}

              {hasExistingPassword ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
                  <FormField
                    name="currentPassword"
                    idPrefix="pw"
                    label="Current password"
                    type="password"
                    required
                    autoComplete="current-password"
                    placeholder="Enter current password"
                    value={pwForm.currentPassword}
                    error={pwErrors.currentPassword || ''}
                    onChange={setPwField}
                    onBlur={handlePwBlur}
                  />
                </div>
              ) : null}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4">
                <FormField
                  name="newPassword"
                  idPrefix="pw"
                  label="New password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Enter new password"
                  value={pwForm.newPassword}
                  error={pwErrors.newPassword || ''}
                  onChange={setPwField}
                  onBlur={handlePwBlur}
                />
                <FormField
                  name="confirmNewPassword"
                  idPrefix="pw"
                  label="Confirm new password"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  value={pwForm.confirmNewPassword}
                  error={pwErrors.confirmNewPassword || ''}
                  onChange={setPwField}
                  onBlur={handlePwBlur}
                />
              </div>

              <p className="text-[12px] text-[#5C6B73] -mt-1 mb-4">
                At least 8 characters, with uppercase, lowercase, a number, and a special character.
              </p>

              <button
                type="submit"
                className={btnClass('primary', { loading: pwBusy, extra: '!rounded-[10px] !px-5 !py-2.5' })}
                disabled={pwBusy}
              >
                Update password
              </button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
