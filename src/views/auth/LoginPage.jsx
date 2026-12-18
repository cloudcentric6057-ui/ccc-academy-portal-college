import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import { useAuth, homePathForRole } from '../../contexts/AuthContext.jsx';
import { authService } from '../../services/portal.service.js';
import { EMAIL_REGEX } from '../../utils/formValidators.js';

const ROLE_TABS = [
  {
    key: 'admin',
    icon: 'shield',
    label: 'Admin',
    route: '/login/admin',
  },
  {
    key: 'coordinator',
    icon: 'briefcase',
    label: 'College Manager',
    route: '/login/coordinator',
  },
  {
    key: 'student',
    icon: 'user',
    label: 'Student',
    route: '/login/student',
  },
];

const LOGIN_MODES = {
  admin: {
    icon: 'shield',
    label: 'Admin',
    subtitle: 'Manage colleges, students, trainers, Sandboxes, and assignments.',
    inputLabel: 'Email address',
    placeholder: 'you@college.edu',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter your password',
    buttonLabel: 'Sign in as Admin',
    missingError: 'Enter your Administrator email and password.',
    forgotMessage:
      'Administrator password resets are handled by your Super Admin. Contact your system owner to issue a temporary reset.',
    route: '/login/admin',
  },
  coordinator: {
    icon: 'briefcase',
    label: 'College Manager',
    subtitle: 'Track your college’s students, sessions and Trailhead progress.',
    inputLabel: 'Email address',
    placeholder: 'you@college.edu',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter your password',
    buttonLabel: 'Sign in as College Manager',
    oauthButtonLabel: 'Verify Salesforce Production Identity (OAuth PKCE)',
    missingError: 'Enter your Email address and Password.',
    forgotMessage:
      'College Manager passwords are managed by your Portal Administrator. Ask an Admin to reset your password or use Salesforce OAuth PKCE below.',
    route: '/login/coordinator',
  },
  trainer: {
    icon: 'award',
    label: 'Trainer',
    subtitle: 'Manage your assigned batches, students, and Salesforce trainer workflows.',
    inputLabel: 'Salesforce Production Username',
    placeholder: 'trainer@example.com',
    passwordLabel: 'Portal Password',
    passwordPlaceholder: 'Enter your portal password',
    buttonLabel: 'Sign in as Trainer',
    oauthButtonLabel: 'Verify Salesforce Production Identity (OAuth PKCE)',
    missingError: 'Enter your Salesforce Production Username and Portal Password.',
    forgotMessage:
      'Trainer passwords are managed by your Portal Administrator. Ask an Admin to reset your password or use Salesforce OAuth PKCE below.',
    route: '/login/trainer',
  },
  student: {
    icon: 'user',
    label: 'Student',
    subtitle: 'Sign in with your Email, Username, or Student ID, then connect your Salesforce Sandbox.',
    inputLabel: 'Email or Username',
    placeholder: 'you@college.edu or username@sandbox',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Enter your password',
    buttonLabel: 'Sign in as Student',
    oauthButtonLabel: 'Connect via Assigned Sandbox (OAuth PKCE)',
    missingError: 'Enter your Email or Username and Portal Password.',
    forgotMessage:
      'Ask your College Manager or Portal Administrator to reset your portal password, or sign in directly using Connect via Assigned Sandbox (OAuth PKCE).',
    route: '/login/student',
  },
};

const HERO_PILLARS = [
  { title: 'Learn', label: 'Students' },
  { title: 'Guide', label: 'College managers' },
  { title: 'Manage', label: 'Administrators' },
];

const HERO_FEATURES = [
  'A personal dashboard for every role',
  'Sessions, attendance and performance at a glance',
  'Leaderboards and progress tracking that keep learners motivated',
];

const LOGIN_INPUT_CLS =
  'w-full min-h-[42px] px-3.5 py-2 bg-white border border-[#C3D1D8] rounded-[9.3px] text-[14.5px] leading-[1.25] text-[#1B2124] placeholder:text-[#7A8B93] transition-[border-color,box-shadow] duration-200 hover:border-[#9fb3bd] focus:outline-none focus:border-[#1A6FE0] focus:shadow-[0_0_0_3px_rgba(26,111,224,0.18)] aria-[invalid=true]:border-[#e5484d] aria-[invalid=true]:focus:shadow-[0_0_0_3px_rgba(229,72,77,0.2)]';

export default function LoginPage({ initialMode = 'student' }) {
  const { isAuthenticated, roleCode, adminLogin, studentLogin, trainerLogin, coordinatorLogin } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [mode, setMode] = useState(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(() => searchParams.get('oauth_error') || '');
  const [fieldErrors, setFieldErrors] = useState({});
  const [forgotOpen, setForgotOpen] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setError(searchParams.get('oauth_error') || '');
    setFieldErrors({});
    setForgotOpen(false);
  }, [initialMode, searchParams]);

  useEffect(() => {
    if (isAuthenticated && roleCode) {
      navigate(homePathForRole(roleCode), { replace: true });
    }
  }, [isAuthenticated, roleCode, navigate]);

  useEffect(() => {
    document.title = 'Welcome back · CloudCentric Academy Portal';
  }, []);

  const activeCfg = LOGIN_MODES[mode] || LOGIN_MODES.student;
  const activeTabKey = mode === 'trainer' ? 'coordinator' : mode;

  const switchRole = (tab) => {
    setMode(tab.key);
    setError('');
    setFieldErrors({});
    setForgotOpen(false);
    setIdentifier('');
    setEmail('');
    setPassword('');
    navigate(tab.route);
  };

  const handleDirectSandboxOAuth = async () => {
    setError('');
    setFieldErrors({});
    const lookup = identifier.trim();
    if (!lookup) {
      const msg = 'Enter your Email, Username, or Student ID.';
      setError(msg);
      setFieldErrors({ identifier: msg });
      return;
    }
    setBusy(true);
    try {
      const res = await authService.initiateStudentLogin(lookup);
      window.location.href = res.authorizationUrl;
    } catch (err) {
      setError(err.message || 'Unable to initiate Sandbox OAuth.');
      setBusy(false);
    }
  };

  const handleDirectStaffOAuth = async () => {
    setError('');
    setFieldErrors({});
    const lookup = identifier.trim();
    if (!lookup) {
      const msg =
        mode === 'trainer'
          ? 'Enter your Salesforce Production Username first to verify via Salesforce OAuth.'
          : 'Enter your Email address first to verify via Salesforce OAuth.';
      setError(msg);
      setFieldErrors({ identifier: msg });
      return;
    }
    setBusy(true);
    try {
      const res =
        mode === 'trainer'
          ? await authService.initiateTrainerLogin(lookup)
          : await authService.initiateCoordinatorLogin(lookup);
      window.location.href = res.authorizationUrl;
    } catch (err) {
      setError(err.message || 'Unable to initiate Salesforce Production OAuth.');
      setBusy(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setForgotOpen(false);

    if (mode === 'student') {
      const lookup = identifier.trim();
      const nextErrors = {};
      if (!lookup) nextErrors.identifier = 'Email, Username, or Student ID is required.';
      if (!password) nextErrors.password = 'Password is required.';
      if (!lookup || !password) {
        setFieldErrors(nextErrors);
        setError(LOGIN_MODES.student.missingError);
        return;
      }

      setBusy(true);
      try {
        const profile = await studentLogin({
          identifier: lookup,
          password,
        });
        if (profile) {
          navigate(homePathForRole(profile.role.code), { replace: true });
        }
      } catch (err) {
        setError(err.message || 'Authentication failed.');
        setBusy(false);
      }
      return;
    }

    if (mode === 'trainer' || mode === 'coordinator') {
      const lookup = identifier.trim();
      const nextErrors = {};
      if (!lookup) {
        nextErrors.identifier = `${activeCfg.inputLabel} is required.`;
      } else if (!EMAIL_REGEX.test(lookup)) {
        nextErrors.identifier =
          mode === 'trainer'
            ? 'Please enter a valid Salesforce Production Username (e.g. trainer@example.com).'
            : 'Please enter a valid email address.';
      }
      if (!password) {
        nextErrors.password = `${activeCfg.passwordLabel} is required.`;
      }

      if (Object.keys(nextErrors).length > 0) {
        setFieldErrors(nextErrors);
        setError(
          !lookup && !password
            ? activeCfg.missingError
            : nextErrors.identifier || nextErrors.password,
        );
        return;
      }

      setBusy(true);
      try {
        const profile =
          mode === 'trainer'
            ? await trainerLogin(lookup, password)
            : await coordinatorLogin(lookup, password);
        if (profile) {
          navigate(homePathForRole(profile.role.code), { replace: true });
        }
      } catch (err) {
        setError(err.message || 'Authentication failed.');
        setBusy(false);
      }
      return;
    }

    // Admin mode
    const trimmedEmail = email.trim();
    const nextErrors = {};
    if (!trimmedEmail) {
      nextErrors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      nextErrors.password = 'Password is required.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setError(
        !trimmedEmail && !password
          ? LOGIN_MODES.admin.missingError
          : nextErrors.email || nextErrors.password,
      );
      return;
    }

    setBusy(true);
    try {
      const profile = await adminLogin(trimmedEmail, password);
      if (profile) {
        navigate(homePathForRole(profile.role.code), { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden w-full bg-[#F4F8FA] grid grid-cols-1 lg:grid-cols-[51.2%_48.8%]">
      {/* Left Section – Branding and Information */}
      <section className="login-art-bg hidden lg:flex flex-col justify-between h-full relative overflow-hidden px-9 py-6 xl:px-12 xl:py-8 2xl:px-14 2xl:py-10 text-white">
        {/* Subtle decorative background circles */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute w-[488px] h-[488px] left-[63%] top-[46%] rounded-full bg-white/[0.08]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute w-[255px] h-[255px] left-[55%] top-[35.5%] rounded-full bg-white/[0.08]"
        />

        {/* Top White Logo Card */}
        <div className="relative z-10 w-full bg-white rounded-[14px] px-5 py-3 shadow-[0_11.6px_34.8px_rgba(8,40,90,0.25)] flex items-center">
          <img
            className="block h-auto w-[185px] xl:w-[210px] max-w-full object-contain"
            src="/assets/cloudcentric-academy-logo.png"
            alt="CloudCentric Academy"
            width="230"
            height="40"
          />
        </div>

        {/* Hero Copy, Pillars & Feature List */}
        <div className="relative z-10 mt-auto pt-5 xl:pt-8 pb-1">
          <h1 className="max-w-[580px] text-[30px] xl:text-[36px] 2xl:text-[42px] font-extrabold leading-[1.14] tracking-[-0.03em] text-white">
            Everything you need to learn, guide and grow.
          </h1>
          <p className="max-w-[540px] mt-2.5 text-[14.5px] xl:text-[16px] leading-[1.5] text-white/92 font-normal">
            One place for students, college managers and administrators to follow sessions, attendance and progress — built around the people who use it.
          </p>

          {/* Three Information Cards */}
          <div className="flex flex-wrap gap-3 mt-4 mb-4 xl:mt-5 xl:mb-5">
            {HERO_PILLARS.map((card) => (
              <div
                key={card.title}
                className="min-w-[132px] xl:min-w-[150px] rounded-[14px] bg-white/14 border border-white/[0.22] backdrop-blur-[4.6px] px-4 py-2.5"
              >
                <b className="block text-[20px] xl:text-[24px] font-extrabold leading-[1.3] text-white">
                  {card.title}
                </b>
                <span className="block text-[12.5px] xl:text-[13.5px] font-semibold leading-[1.45] text-white/92">
                  {card.label}
                </span>
              </div>
            ))}
          </div>

          {/* Platform Feature List */}
          <ul className="list-none p-0 m-0 space-y-2 xl:space-y-2.5">
            {HERO_FEATURES.map((feat) => (
              <li
                key={feat}
                className="flex items-center gap-2.5 text-[14px] xl:text-[15px] leading-[1.45] font-semibold text-white"
              >
                <span className="w-6 h-6 rounded-full bg-white/20 inline-flex items-center justify-center shrink-0">
                  <Icon name="check" size={13} />
                </span>
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Right Section – Login Form */}
      <section className="bg-white flex flex-col justify-center items-center px-4 py-6 sm:px-8 lg:h-full lg:py-5 lg:overflow-y-auto">
        <div className="w-full max-w-[490px]">
          <div className="lg:hidden mb-5 flex items-center">
            <img
              className="block h-[34px] w-auto object-contain"
              src="/assets/cloudcentric-academy-logo.png"
              alt="CloudCentric Academy"
              width="195"
              height="34"
            />
          </div>
          <h2 className="text-[24px] sm:text-[28px] leading-[1.25] font-extrabold tracking-[-0.02em] text-[#1B2124]">
            Welcome back
          </h2>
          <p className="text-[14px] sm:text-[15px] leading-[1.5] text-[#4D595E] mt-1">
            Sign in to continue to your portal.
          </p>

          {/* 3-Tab Horizontal Role Selector */}
          <div
            className="grid grid-cols-3 gap-1.5 bg-[#EBF2F5] p-[5px] rounded-[12px] mt-4"
            role="tablist"
            aria-label="Sign in as"
          >
            {ROLE_TABS.map((tab) => {
              const isActive = tab.key === activeTabKey;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`border-0 py-2 px-1.5 sm:px-2 rounded-[9px] font-bold text-[11.5px] sm:text-[14px] leading-[1.35] flex flex-col items-center justify-center gap-0.5 transition-all ${
                    isActive
                      ? 'bg-white text-[#1A6FE0] shadow-[0_2.3px_9.3px_rgba(0,0,0,0.1)]'
                      : 'bg-transparent text-[#4D595E] hover:text-[#1B2124]'
                  }`}
                  onClick={() => switchRole(tab)}
                >
                  <Icon name={tab.icon} size={18} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 mt-3 mb-3">
            <p className="text-[13.5px] leading-[1.5] text-[#4D595E]">{activeCfg.subtitle}</p>
            {mode === 'trainer' && (
              <span className="shrink-0 text-[11.5px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-full bg-[#E6F0FE] text-[#1A6FE0]">
                Trainer
              </span>
            )}
          </div>

          <form id="login-form" noValidate onSubmit={handleSubmit}>
            {error ? (
              <div
                className="bg-[#fdeaea] text-[#b4232a] rounded-[9.3px] px-3 py-2 font-semibold text-[13px] mb-3 flex gap-2 items-start"
                role="alert"
              >
                <Icon name="alert" size={16} className="mt-0.5" />
                <span>{error}</span>
              </div>
            ) : null}

            {forgotOpen ? (
              <div
                className="bg-[#E6F0FE] text-[#1259B8] rounded-[9.3px] px-3 py-2 text-[12.5px] leading-[1.45] mb-3 flex items-start justify-between gap-3"
                role="status"
              >
                <span>{activeCfg.forgotMessage}</span>
                <button
                  type="button"
                  aria-label="Dismiss password help"
                  className="bg-transparent border-0 text-[#1259B8] font-bold text-[12px] shrink-0 hover:underline"
                  onClick={() => setForgotOpen(false)}
                >
                  Dismiss
                </button>
              </div>
            ) : null}

            {mode === 'student' ? (
              <>
                <div className="flex flex-col gap-1 mb-3">
                  <label htmlFor="student-identifier" className="font-bold text-[13.5px] leading-[1.4] text-[#1B2124]">
                    {activeCfg.inputLabel}
                  </label>
                  <input
                    id="student-identifier"
                    type="text"
                    className={LOGIN_INPUT_CLS}
                    placeholder={activeCfg.placeholder}
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (fieldErrors.identifier) setFieldErrors((prev) => ({ ...prev, identifier: '' }));
                    }}
                    aria-invalid={Boolean(fieldErrors.identifier)}
                    autoComplete="username"
                    required
                  />
                  {fieldErrors.identifier ? (
                    <span className="text-[12.5px] font-medium text-[#b4232a]">{fieldErrors.identifier}</span>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="student-password" className="font-bold text-[13.5px] leading-[1.4] text-[#1B2124]">
                    {activeCfg.passwordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="student-password"
                      type={showPw ? 'text' : 'password'}
                      className={`${LOGIN_INPUT_CLS} !pr-[80px]`}
                      placeholder={activeCfg.passwordPlaceholder}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      aria-invalid={Boolean(fieldErrors.password)}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 bg-transparent border-0 text-[#1A6FE0] font-bold text-[13.9px] px-2.5 py-1.5 rounded-[7px] hover:bg-[#EBF2F5]/70"
                      onClick={() => setShowPw((s) => !s)}
                    >
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {fieldErrors.password ? (
                    <span className="text-[12.5px] font-medium text-[#b4232a]">{fieldErrors.password}</span>
                  ) : null}
                </div>
              </>
            ) : mode !== 'admin' ? (
              <>
                <div className="flex flex-col gap-1 mb-3">
                  <label htmlFor="staff-username" className="font-bold text-[13.5px] leading-[1.4] text-[#1B2124]">
                    {activeCfg.inputLabel}
                  </label>
                  <input
                    id="staff-username"
                    type="text"
                    className={LOGIN_INPUT_CLS}
                    placeholder={activeCfg.placeholder}
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (fieldErrors.identifier) setFieldErrors((prev) => ({ ...prev, identifier: '' }));
                    }}
                    aria-invalid={Boolean(fieldErrors.identifier)}
                    autoComplete="username"
                    required
                  />
                  {fieldErrors.identifier ? (
                    <span className="text-[12.5px] font-medium text-[#b4232a]">{fieldErrors.identifier}</span>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="staff-password" className="font-bold text-[13.5px] leading-[1.4] text-[#1B2124]">
                    {activeCfg.passwordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="staff-password"
                      type={showPw ? 'text' : 'password'}
                      className={`${LOGIN_INPUT_CLS} !pr-[80px]`}
                      placeholder={activeCfg.passwordPlaceholder}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      aria-invalid={Boolean(fieldErrors.password)}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 bg-transparent border-0 text-[#1A6FE0] font-bold text-[13.9px] px-2.5 py-1.5 rounded-[7px] hover:bg-[#EBF2F5]/70"
                      onClick={() => setShowPw((s) => !s)}
                    >
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {fieldErrors.password ? (
                    <span className="text-[12.5px] font-medium text-[#b4232a]">{fieldErrors.password}</span>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1 mb-3">
                  <label htmlFor="admin-email" className="font-bold text-[13.5px] leading-[1.4] text-[#1B2124]">
                    {activeCfg.inputLabel}
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    className={LOGIN_INPUT_CLS}
                    placeholder={activeCfg.placeholder}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: '' }));
                    }}
                    aria-invalid={Boolean(fieldErrors.email)}
                    autoComplete="email"
                    required
                  />
                  {fieldErrors.email ? (
                    <span className="text-[12.5px] font-medium text-[#b4232a]">{fieldErrors.email}</span>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="admin-password" className="font-bold text-[13.5px] leading-[1.4] text-[#1B2124]">
                    {activeCfg.passwordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPw ? 'text' : 'password'}
                      className={`${LOGIN_INPUT_CLS} !pr-[80px]`}
                      placeholder={activeCfg.passwordPlaceholder}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      aria-invalid={Boolean(fieldErrors.password)}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      aria-label={showPw ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 bg-transparent border-0 text-[#1A6FE0] font-bold text-[13.9px] px-2.5 py-1.5 rounded-[7px] hover:bg-[#EBF2F5]/70"
                      onClick={() => setShowPw((s) => !s)}
                    >
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {fieldErrors.password ? (
                    <span className="text-[12.5px] font-medium text-[#b4232a]">{fieldErrors.password}</span>
                  ) : null}
                </div>
              </>
            )}

            {/* Keep me signed in & Forgot password? */}
            <div className="flex items-center justify-between gap-3 py-0.5 my-3">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={keepSignedIn}
                  onChange={(e) => setKeepSignedIn(e.target.checked)}
                  className="w-[16px] h-[16px] accent-[#1A6FE0] rounded-[2.3px] cursor-pointer"
                />
                <span className="text-[13.5px] sm:text-[14px] font-medium text-[#1B2124]">
                  Keep me signed in
                </span>
              </label>

              <button
                type="button"
                className="bg-transparent border-0 p-0 text-[13.5px] sm:text-[14px] font-normal text-[#1A6FE0] hover:underline"
                onClick={() => setForgotOpen((open) => !open)}
              >
                Forgot password?
              </button>
            </div>

            {/* Primary Submit Button */}
            <button
              type="submit"
              disabled={busy}
              className={`w-full min-h-[44px] py-2.5 px-4 rounded-[9.3px] bg-[#1A6FE0] hover:bg-[#1259B8] text-white font-bold text-[14.5px] leading-[1.4] shadow-[0_4.6px_13.9px_rgba(26,111,224,0.28)] transition-all inline-flex items-center justify-center gap-2 border-0 disabled:opacity-50 disabled:cursor-not-allowed ${
                busy ? 'btn-loading' : ''
              }`}
            >
              {activeCfg.buttonLabel}
            </button>

            {/* Preserved OAuth 2.0 PKCE Options */}
            {mode === 'student' ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleDirectSandboxOAuth}
                className="mt-2.5 w-full min-h-[42px] py-2 px-4 rounded-[9.3px] bg-white hover:bg-[#F4F8FA] text-[#1B2124] border border-[#C3D1D8] font-semibold text-[13.5px] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Icon name="cloud" size={16} />
                <span>{activeCfg.oauthButtonLabel}</span>
              </button>
            ) : mode !== 'admin' ? (
              <button
                type="button"
                disabled={busy}
                onClick={handleDirectStaffOAuth}
                className="mt-2.5 w-full min-h-[42px] py-2 px-4 rounded-[9.3px] bg-white hover:bg-[#F4F8FA] text-[#1B2124] border border-[#C3D1D8] font-semibold text-[13.5px] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Icon name="cloud" size={16} />
                <span>{activeCfg.oauthButtonLabel}</span>
              </button>
            ) : null}
          </form>

          <p className="text-[12.5px] leading-[1.5] text-[#4D595E] text-center mt-4">
            © {new Date().getFullYear()} CloudCentric Infotech Pvt. Ltd. · Salesforce Summit Partner
          </p>

          <p className="text-[12px] text-[#7A8B93] text-center mt-1.5">
            {mode === 'trainer' ? (
              <>
                College Manager?{' '}
                <Link to="/login/coordinator" className="text-[#1A6FE0] font-semibold hover:underline">
                  Sign in as College Manager
                </Link>
              </>
            ) : (
              <>
                Trainer?{' '}
                <Link to="/login/trainer" className="text-[#1A6FE0] font-semibold hover:underline">
                  Sign in to Trainer Portal
                </Link>
              </>
            )}
          </p>
        </div>
      </section>
    </div>
  );
}
