import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import StudentSidebar from './StudentSidebar.jsx';
import CoordinatorSidebar from './CoordinatorSidebar.jsx';
import Topbar from './Topbar.jsx';
import { useAuth } from '../contexts/AuthContext.jsx';

export default function PortalLayout({ title, children }) {
  const { user, roleCode } = useAuth();
  const [navOpen, setNavOpen] = useState(false);
  const location = useLocation();
  const isStudent = roleCode === 'STUDENT';
  const isCoordinator = roleCode === 'COLLEGE_COORDINATOR';
  const hasWideDedicatedSidebar = isStudent || isCoordinator;

  useEffect(() => {
    document.title = `${title || 'Portal'} · CloudCentric Multi-Sandbox Portal`;
  }, [title]);

  useEffect(() => {
    setNavOpen(false);
    window.scrollTo(0, 0);
    const t = document.getElementById('page-title');
    if (t) t.focus({ preventScroll: true });
  }, [location.pathname]);

  return (
    <div
      className={`min-h-screen w-full max-w-full overflow-x-clip grid grid-cols-1 ${
        hasWideDedicatedSidebar ? 'lg:grid-cols-[300px_minmax(0,1fr)]' : 'lg:grid-cols-[264px_minmax(0,1fr)]'
      }`}
      id="app-shell"
    >
      <a
        className="absolute -left-[999px] top-2 bg-white px-3.5 py-2 rounded-[8px] z-[200] shadow-[var(--shadow-card)] focus:left-2"
        href="#main"
      >
        Skip to content
      </a>
      {isStudent ? (
        <StudentSidebar
          currentPath={location.pathname}
          navOpen={navOpen}
          onNavigate={() => setNavOpen(false)}
        />
      ) : isCoordinator ? (
        <CoordinatorSidebar
          currentPath={location.pathname}
          navOpen={navOpen}
          onNavigate={() => setNavOpen(false)}
        />
      ) : (
        <Sidebar
          roleCode={roleCode}
          user={user}
          currentPath={location.pathname}
          currentSearch={location.search}
          navOpen={navOpen}
          onNavigate={() => setNavOpen(false)}
        />
      )}
      {navOpen ? (
        <div
          className="hidden max-lg:block fixed inset-0 bg-[#141c21]/45 z-[55]"
          onClick={() => setNavOpen(false)}
        />
      ) : null}
      <div className="min-w-0 max-w-full flex flex-col">
        <Topbar title={title} onToggleNav={() => setNavOpen((o) => !o)} />
        <main className="p-7 max-lg:px-3.5 max-lg:py-4 sm:max-lg:px-4 w-full min-w-0 max-w-full focus:outline-none" id="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
