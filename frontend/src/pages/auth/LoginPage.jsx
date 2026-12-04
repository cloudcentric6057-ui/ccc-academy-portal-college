import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import { useAuth, homePathForRole } from '../../contexts/AuthContext.jsx';
import { authService } from '../../services/portal.service.js';
import { btnClass, INPUT_CLS } from '../../utils/uiClasses.js';

const LOGIN_MODES = {
  student: {
    icon: 'user',
    label: 'Student',
    subtitle: 'Sign in with your Username, Email, or Student ID and Portal Password, then connect Salesforce Sandbox via OAuth.',
    badgeTitle: 'Portal Login + Salesforce Sandbox OAuth PKCE',
    badgeDetail: 'Your portal password signs you into your workspace; Salesforce passwords are only entered on Salesforce.',
    route: '/login/student',
  },
  trainer: {
    icon: 'award',
    label: 'Trainer',
    subtitle: 'Sign in with your registered Salesforce Production Username and Portal Password.',
    inputLabel: 'Salesforce Production Username',
    placeholder: 'trainer@example.com',
    missingError: 'Enter your Salesforce Production Username and Portal Password.',
    badgeTitle: 'Portal Password + Optional Salesforce Production OAuth PKCE',
    badgeDetail: 'Validates your active Trainer account, role, and batch/college scope.',
    buttonLabel: 'Sign in as Trainer',
    oauthButtonLabel: 'Verify Salesforce Production Identity (OAuth PKCE)',
    route: '/login/trainer',
  },
  coordinator: {
    icon: 'briefcase',
    label: 'Coordinator',
    subtitle: 'Coordinator Portal Login — sign in with your Salesforce Production Username and Portal Password.',
    inputLabel: 'Salesforce Production Username',
    placeholder: 'coordinator@example.com',
    missingError: 'Enter your Salesforce Production Username and Portal Password.',
    badgeTitle: 'Portal Password + Optional Salesforce Production OAuth PKCE',
    badgeDetail: 'Validates your active Coordinator account and assigned college permissions.',
    buttonLabel: 'Sign in as Coordinator',
    oauthButtonLabel: 'Verify Salesforce Production Identity (OAuth PKCE)',
    route: '/login/coordinator',
  },
  admin: {
    icon: 'shield',
    label: 'Admin',
    subtitle: 'Manage colleges, students, trainers, Sandboxes, and assignments.',
    badgeTitle: 'Portal Administrator Authentication',
    badgeDetail: 'Role-based access control for campus & multi-sandbox configuration.',
    route: '/login/admin',
  },
};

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

  useEffect(() => {
    setMode(initialMode);
    setError(searchParams.get('oauth_error') || '');
  }, [initialMode, searchParams]);

  useEffect(() => {
    if (isAuthenticated && roleCode) {
      navigate(homePathForRole(roleCode), { replace: true });
    }
  }, [isAuthenticated, roleCode, navigate]);

  useEffect(() => {
    document.title = 'Welcome back · CloudCentric Multi-Sandbox Portal';
  }, []);

  const handleDirectSandboxOAuth = async () => {
    setError('');
    const lookup = identifier.trim();
    if (!lookup) {
      setError('Enter your Email, Username, or Student ID.');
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
    const lookup = identifier.trim();
    if (!lookup) {
      setError('Enter your Salesforce Production Username first to verify via Salesforce OAuth.');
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
    setBusy(true);
    try {
      if (mode === 'student') {
        const lookup = identifier.trim();
        if (!lookup || !password) {
          setError('Enter your Email or Username and Portal Password.');
          setBusy(false);
          return;
        }
        const profile = await studentLogin({
          identifier: lookup,
          password,
        });
        if (profile) {
          navigate(homePathForRole(profile.role.code), { replace: true });
        }
        return;
      }

      if (mode === 'trainer') {
        if (!identifier.trim() || !password) {
          setError(LOGIN_MODES.trainer.missingError);
          setBusy(false);
          return;
        }
        const profile = await trainerLogin(identifier.trim(), password);
        if (profile) {
          navigate(homePathForRole(profile.role.code), { replace: true });
        }
        return;
      }

      if (mode === 'coordinator') {
        if (!identifier.trim() || !password) {
          setError(LOGIN_MODES.coordinator.missingError);
          setBusy(false);
          return;
        }
        const profile = await coordinatorLogin(identifier.trim(), password);
        if (profile) {
          navigate(homePathForRole(profile.role.code), { replace: true });
        }
        return;
      }

      if (!email.trim() || !password) {
        setError('Enter your Administrator email and password.');
        setBusy(false);
        return;
      }

      const profile = await adminLogin(email.trim(), password);
      if (profile) {
        navigate(homePathForRole(profile.role.code), { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
      setBusy(false);
    }
  };

  const activeCfg = LOGIN_MODES[mode] || LOGIN_MODES.student;

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      {/* Left Hero Artwork Panel */}
      <section className="login-art-bg text-white px-12 py-10 flex flex-col justify-between relative overflow-hidden max-lg:hidden">
        <div className="w-full bg-white rounded-[12px] px-5 py-3 shadow-[0_10px_28px_rgba(8,40,90,0.22)] relative z-[1] flex items-center">
          <img className="block h-auto w-[210px]" src="/assets/logo.png" alt="CCC Infotech" width="210" height="23" />
        </div>

        <div className="mt-auto pt-12 relative z-[1]">
          <h1 className="text-[38px] leading-[1.14] font-extrabold tracking-[-0.03em] max-w-[460px]">
            One portal for every campus cohort.
          </h1>
          <p className="text-[14.5px] leading-[1.6] opacity-90 mt-3 max-w-[460px]">
            Run Salesforce training across colleges — isolated Sandboxes, Production trainer workflows, live objects, records, and metadata in a single place.
          </p>

          <div className="flex gap-3.5 mt-6 mb-5 flex-wrap">
            {[
              ['30–40', 'Sandboxes'],
              ['OAuth 2.0', 'PKCE Auth'],
              ['REST + Tooling', 'Live APIs'],
            ].map(([val, lbl]) => (
              <div
                key={lbl}
                className="bg-white/14 border border-white/22 rounded-[12px] px-4 py-3 min-w-[96px] backdrop-blur-[4px]"
              >
                <b className="block text-[18px] font-extrabold leading-[1.2]">{val}</b>
                <span className="text-[11.5px] opacity-90 font-semibold">{lbl}</span>
              </div>
            ))}
          </div>

          <ul className="list-none p-0 m-0 grid gap-2 text-[13px]">
            {[
              'Role-based access for Admin, Coordinator, Trainer and Student',
              'Students authenticate strictly on their assigned Salesforce Sandbox',
              'Live Salesforce Object, Record, Apex, Flow and LWC exploration',
            ].map((feat) => (
              <li key={feat} className="flex gap-2.5 items-center font-semibold">
                <span className="bg-white/20 rounded-full w-5 h-5 inline-grid place-items-center flex-none">
                  <Icon name="check" size={12} />
                </span>
                <span>{feat}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Right Sign-in Form Panel */}
      <section className="grid place-items-center px-6 py-10 sm:px-10 bg-white">
        <div className="w-[min(410px,100%)]">
          <img className="block w-[190px] max-w-full h-auto mb-6" src="/assets/logo.png" alt="CCC Infotech" width="190" height="21" />
          <h2 className="text-[28px] leading-[1.15] font-extrabold tracking-[-0.02em] text-[#1b2124]">Welcome back</h2>
          <p className="text-[13.5px] text-[#4d595e] mt-1">Sign in to continue to your portal.</p>

          <div className="grid grid-cols-4 gap-1 bg-[#ebf2f5] p-1 rounded-[12px] my-5" role="tablist">
            {Object.entries(LOGIN_MODES).map(([k, v]) => {
              const isActive = k === mode;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`border-0 py-2 px-1 rounded-[9px] font-bold text-[12px] flex flex-col items-center gap-1 transition-all ${
                    isActive
                      ? 'bg-white text-[#1a6fe0] shadow-[0_2px_6px_rgba(0,0,0,0.08)]'
                      : 'bg-transparent text-[#4d595e] hover:text-[#1b2124]'
                  }`}
                  onClick={() => {
                    setMode(k);
                    setError('');
                    setIdentifier('');
                    setPassword('');
                    navigate(v.route);
                  }}
                >
                  <Icon name={v.icon} size={16} />
                  {v.label}
                </button>
              );
            })}
          </div>

          <p className="text-[12.5px] text-[#4d595e] mb-4">{activeCfg.subtitle}</p>

          <form id="login-form" noValidate onSubmit={handleSubmit}>
            {error ? (
              <div
                className="bg-[#fdeaea] text-[#b4232a] rounded-[8px] px-3 py-2.5 font-semibold text-[13px] mb-3.5 flex gap-2 items-start"
                role="alert"
              >
                <Icon name="alert" size={16} />
                <span>{error}</span>
              </div>
            ) : null}

            {mode === 'student' ? (
              <>
                <div className="flex flex-col gap-1.5 mb-3.5">
                  <label htmlFor="student-identifier" className="font-bold text-[12.5px] text-[#1b2124]">
                    Email or Username
                  </label>
                  <input
                    id="student-identifier"
                    className={INPUT_CLS}
                    placeholder="rohit.m@cccinfotech.com or pradip@cloudcentric.in.coep2"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5 mb-4">
                  <label htmlFor="student-password" className="font-bold text-[12.5px] text-[#1b2124]">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="student-password"
                      type={showPw ? 'text' : 'password'}
                      className={`${INPUT_CLS} !pr-[70px]`}
                      placeholder="Enter your portal password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-transparent border-0 text-[#1a6fe0] font-bold text-[12px] px-2 py-1.5 rounded-[6px]"
                      onClick={() => setShowPw((s) => !s)}
                    >
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <div className="space-y-2.5">
                  <button className={btnClass('primary', { loading: busy, extra: 'w-full !py-2.5' })} disabled={busy} type="submit">
                    Sign in as Student
                  </button>
                  <button
                    type="button"
                    className={btnClass('secondary', { extra: 'w-full !py-2.5' })}
                    disabled={busy}
                    onClick={handleDirectSandboxOAuth}
                  >
                    <Icon name="cloud" size={15} /> Connect via Assigned Sandbox (OAuth PKCE)
                  </button>
                </div>
              </>
            ) : mode !== 'admin' ? (
              <>
                <div className="flex flex-col gap-1.5 mb-3.5">
                  <label htmlFor="staff-username" className="font-bold text-[12.5px] text-[#1b2124]">
                    {activeCfg.inputLabel}
                  </label>
                  <input
                    id="staff-username"
                    type="text"
                    className={INPUT_CLS}
                    placeholder={activeCfg.placeholder}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    autoComplete="username"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5 mb-4">
                  <label htmlFor="staff-password" className="font-bold text-[12.5px] text-[#1b2124]">
                    Portal Password
                  </label>
                  <div className="relative">
                    <input
                      id="staff-password"
                      type={showPw ? 'text' : 'password'}
                      className={`${INPUT_CLS} !pr-[70px]`}
                      placeholder="Enter your portal password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      required
                    />
                    <button
                      type="button"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-transparent border-0 text-[#1a6fe0] font-bold text-[12px] px-2 py-1.5 rounded-[6px]"
                      onClick={() => setShowPw((s) => !s)}
                    >
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <div className="space-y-2.5">
                  <button className={btnClass('primary', { loading: busy, extra: 'w-full !py-2.5' })} disabled={busy} type="submit">
                    {activeCfg.buttonLabel}
                  </button>
                  <button
                    type="button"
                    className={btnClass('secondary', { extra: 'w-full !py-2.5' })}
                    disabled={busy}
                    onClick={handleDirectStaffOAuth}
                  >
                    <Icon name="cloud" size={15} /> {activeCfg.oauthButtonLabel}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="flex flex-col gap-1.5 mb-3.5">
                  <label htmlFor="admin-email" className="font-bold text-[12.5px] text-[#1b2124]">
                    Email address
                  </label>
                  <input
                    id="admin-email"
                    type="email"
                    className={INPUT_CLS}
                    placeholder="you@college.edu"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="flex flex-col gap-1.5 mb-3.5">
                  <label htmlFor="admin-password" className="font-bold text-[12.5px] text-[#1b2124]">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      type={showPw ? 'text' : 'password'}
                      className={`${INPUT_CLS} !pr-[70px]`}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-transparent border-0 text-[#1a6fe0] font-bold text-[12px] px-2 py-1.5 rounded-[6px]"
                      onClick={() => setShowPw((s) => !s)}
                    >
                      {showPw ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 mb-4 text-[12.5px]">
                  <label className="inline-flex items-center gap-2 font-semibold text-[#1b2124] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={keepSignedIn}
                      onChange={(e) => setKeepSignedIn(e.target.checked)}
                      className="w-4 h-4 accent-[#1a6fe0] rounded"
                    />
                    Keep me signed in
                  </label>
                  <span className="text-[#4d595e] text-[12px]">Protected by RBAC</span>
                </div>
                <button className={btnClass('primary', { loading: busy, extra: 'w-full !py-2.5' })} disabled={busy} type="submit">
                  Sign in as Admin
                </button>
              </>
            )}
          </form>

          <div className="mt-4 rounded-[12px] border border-[#dfe8ed] bg-[#fafcfd] px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[12px] font-bold text-[#1b2124]">{activeCfg.badgeTitle}</div>
              <div className="text-[11.5px] text-[#4d595e] mt-0.5 leading-[1.4]">{activeCfg.badgeDetail}</div>
            </div>
            <span className="shrink-0 w-8 h-8 rounded-[8px] bg-[#e6f0fe] text-[#1a6fe0] grid place-items-center">
              <Icon name="lock" size={15} />
            </span>
          </div>

          <div className="flex items-center justify-center gap-3 flex-wrap mt-4 text-[11.5px] text-[#4d595e]">
            {Object.entries(LOGIN_MODES).map(([k, v]) => (
              <Link
                key={k}
                to={v.route}
                className={`font-semibold hover:underline ${mode === k ? 'text-[#1a6fe0]' : 'text-[#4d595e]'}`}
              >
                {v.label} Login
              </Link>
            ))}
          </div>

          <p className="text-[11.5px] text-[#4d595e] text-center mt-3">
            © {new Date().getFullYear()} CloudCentric Infotech Pvt. Ltd. · Salesforce Summit Partner
          </p>
        </div>
      </section>
    </div>
  );
}
