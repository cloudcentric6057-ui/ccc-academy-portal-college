import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/common/Icon.jsx';
import { homePathForRole } from '../contexts/AuthContext.jsx';

const NAV_BY_ROLE = {
  SUPER_ADMIN: [
    ['Overview', [['/admin/dashboard', 'Dashboard', 'grid']]],
    [
      'Campus & Cohorts',
      [
        ['/admin/colleges', 'Colleges', 'college'],
        ['/admin/batches', 'Batches', 'layers'],
        ['/admin/students', 'Students', 'users'],
        ['/admin/trainers', 'Trainers', 'user'],
        ['/admin/coordinators', 'Coordinators', 'briefcase'],
        ['/admin/inquiries', 'Inquiries', 'mail'],
      ],
    ],
    [
      'Insights',
      [
        ['/admin/leaderboard', 'Leaderboard', 'trophy'],
        ['/admin/trailhead', 'Trailhead Tracking', 'award'],
      ],
    ],
    [
      'Salesforce & API',
      [
        ['/admin/sandbox-monitoring', 'Student Sandbox Monitoring', 'database'],
        ['/admin/sandbox-comparison', 'Sandbox Comparison & Sync', 'bars'],
        ['/admin/sandboxes', 'Salesforce Orgs', 'cloud'],
        ['/admin/assignments', 'Sandbox Assignments', 'link'],
        ['/admin/postman', 'Postman Collections', 'terminal'],
      ],
    ],
    [
      'Governance',
      [
        ['/admin/audit-logs', 'Audit & Login Logs', 'activity'],
        ['/admin/reports', 'Reports', 'file'],
        ['/admin/settings', 'Settings & RBAC', 'sliders'],
      ],
    ],
  ],
  ADMIN: [
    ['Overview', [['/admin/dashboard', 'Dashboard', 'grid']]],
    [
      'Campus & Cohorts',
      [
        ['/admin/colleges', 'Colleges', 'college'],
        ['/admin/batches', 'Batches', 'layers'],
        ['/admin/students', 'Students', 'users'],
        ['/admin/trainers', 'Trainers', 'user'],
        ['/admin/coordinators', 'Coordinators', 'briefcase'],
        ['/admin/inquiries', 'Inquiries', 'mail'],
      ],
    ],
    [
      'Insights',
      [
        ['/admin/leaderboard', 'Leaderboard', 'trophy'],
        ['/admin/trailhead', 'Trailhead Tracking', 'award'],
      ],
    ],
    [
      'Salesforce & API',
      [
        ['/admin/sandbox-monitoring', 'Student Sandbox Monitoring', 'database'],
        ['/admin/sandbox-comparison', 'Sandbox Comparison & Sync', 'bars'],
        ['/admin/sandboxes', 'Salesforce Orgs', 'cloud'],
        ['/admin/assignments', 'Sandbox Assignments', 'link'],
        ['/admin/postman', 'Postman Collections', 'terminal'],
      ],
    ],
    [
      'Governance',
      [
        ['/admin/audit-logs', 'Audit & Login Logs', 'activity'],
        ['/admin/reports', 'Reports', 'file'],
      ],
    ],
  ],
  COLLEGE_COORDINATOR: [
    [
      'College Workspace',
      [
        ['/coordinator/dashboard', 'Dashboard', 'grid'],
        ['/admin/students', 'Students', 'users'],
        ['/admin/batches', 'Batches', 'layers'],
        ['/admin/reports', 'Reports', 'file'],
      ],
    ],
    ['Account', [['/profile', 'My Profile', 'user']]],
  ],
  TRAINER: [
    [
      'Training Workspace',
      [
        ['/trainer/dashboard', 'Dashboard', 'grid'],
        ['/admin/batches', 'My Batches', 'layers'],
        ['/admin/students', 'My Students', 'users'],
        ['/admin/reports', 'Reports', 'file'],
      ],
    ],
    ['Account', [['/profile', 'My Profile', 'user']]],
  ],
  STUDENT: [
    [
      'Overview & Schema',
      [
        ['/student/dashboard', 'Overview', 'grid'],
        ['/student/objects', 'All Objects', 'database'],
        ['/student/objects?view=fields', 'Object Fields', 'bars'],
      ],
    ],
    [
      'Salesforce Metadata',
      [
        ['/student/metadata?tab=apex-classes', 'Apex Classes', 'code'],
        ['/student/metadata?tab=apex-triggers', 'Apex Triggers', 'zap'],
        ['/student/metadata?tab=flows', 'Flows', 'activity'],
        ['/student/metadata?tab=validation-rules', 'Validation Rules', 'shield'],
        ['/student/metadata?tab=record-types', 'Record Types', 'layers'],
        ['/student/metadata?tab=profiles', 'Profiles', 'user'],
        ['/student/metadata?tab=permission-sets', 'Permission Sets', 'key'],
        ['/student/metadata?tab=custom-tabs', 'Custom Tabs', 'briefcase'],
        ['/student/metadata?tab=aura', 'Aura Components', 'terminal'],
        ['/student/metadata?tab=lwc', 'LWC Components', 'cloud'],
      ],
    ],
    [
      'Activity & Logs',
      [
        ['/student/sync-activity', 'Recent Sync & Login Activity', 'clock'],
        ['/student/api-logs', 'Recent Salesforce API Request Logs', 'terminal'],
      ],
    ],
    ['Account', [['/profile', 'My Profile', 'user']]],
  ],
};

export default function Sidebar({ roleCode, user, currentPath, currentSearch = '', navOpen, onNavigate }) {
  const sections = NAV_BY_ROLE[roleCode] || [];
  const sandbox = user?.studentProfile?.assignedSandbox;
  const college =
    user?.studentProfile?.college ||
    user?.coordinatorProfile?.college ||
    user?.trainerProfile?.college;

  return (
    <aside
      className={`bg-white border-r border-[#EAEFF3] flex flex-col z-[60] overflow-hidden lg:sticky lg:top-0 lg:h-screen max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:w-[264px] max-lg:transition-transform max-lg:duration-250 max-lg:shadow-[var(--shadow-1)] ${
        navOpen ? 'max-lg:translate-x-0' : 'max-lg:-translate-x-full'
      }`}
      aria-label="Primary"
    >
      <div className="h-[68px] px-5 border-b border-[#dfe8ed] flex items-center justify-center shrink-0 bg-white">
        <Link
          className="inline-flex items-center justify-center hover:!no-underline"
          to={homePathForRole(roleCode)}
          onClick={onNavigate}
        >
          <img
            className="block w-auto h-[34px] object-contain"
            src="/assets/cloudcentric-academy-logo.png"
            alt="CloudCentric Academy"
            width="195"
            height="34"
          />
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-5 pt-2 flex flex-col">
        <nav className="flex flex-col">
          {sections.map(([label, items], idx) => (
            <div key={label} className={idx === 0 ? 'pt-3' : 'pt-5'}>
              <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#5C6B73] px-3.5 pb-2">
                {label}
              </div>
              <div className="space-y-1">
                {items.map(([path, itemLabel, icon]) => {
                  const [targetPath, targetQuery = ''] = path.split('?');
                  const targetParams = new URLSearchParams(targetQuery);
                  const currentParams = new URLSearchParams(currentSearch || '');
                  const targetView = targetParams.get('view');
                  const targetTab = targetParams.get('tab');
                  const currentView = currentParams.get('view');
                  const currentTab = currentParams.get('tab');

                  let isActive = false;
                  if (currentPath === targetPath) {
                    if (targetTab) {
                      isActive = currentTab === targetTab || (targetTab === 'apex-classes' && !currentTab);
                    } else if (targetView) {
                      isActive = currentView === targetView;
                    } else {
                      isActive = !currentView && !currentTab;
                    }
                  }
                  return (
                    <Link
                      key={path}
                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-[14px] leading-[1.4] transition-colors duration-150 hover:!no-underline ${
                        isActive
                          ? 'bg-[#E8F2FF] text-[#2684FF] font-semibold'
                          : 'text-[#4B555B] font-medium hover:bg-[#F4F8FA] hover:text-[#1B2124]'
                      }`}
                      to={path}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={onNavigate}
                    >
                      <Icon name={icon} size={18} className={isActive ? 'text-[#2684FF]' : 'text-[#5C6B73]'} />
                      <span>{itemLabel}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-auto pt-6">
          <div className="rounded-[14px] p-3.5 text-[12px] text-[#4d595e] bg-[linear-gradient(160deg,#eaf3ff,#f4f0ff)]">
            <strong className="block text-[#1b2124] text-[13px] mb-0.5">
              {sandbox ? sandbox.name : 'Salesforce Summit Partner'}
            </strong>
            {sandbox
              ? `Org: ${sandbox.orgId}`
              : college
              ? `${college.name} (${college.code})`
              : 'CloudCentric Infotech Pvt. Ltd.'}
          </div>
        </div>
      </div>
    </aside>
  );
}
