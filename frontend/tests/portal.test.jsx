import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

import { ROLE_LABELS, homePathForRole } from '../src/contexts/AuthContext.jsx';
import LoginPage from '../src/pages/auth/LoginPage.jsx';
import ProtectedRoute from '../src/guards/ProtectedRoute.jsx';
import StudentEnrollmentModal from '../src/components/modals/StudentEnrollmentModal.jsx';
import ObjectExplorerPage from '../src/pages/student/ObjectExplorerPage.jsx';
import MetadataExplorerPage from '../src/pages/student/MetadataExplorerPage.jsx';
import StudentActivityLogsPage from '../src/pages/student/StudentActivityLogsPage.jsx';
import StudentDashboardPage from '../src/pages/student/StudentDashboardPage.jsx';
import AdminSandboxMonitoringPage from '../src/pages/admin/AdminSandboxMonitoringPage.jsx';
import { ConfirmProvider } from '../src/context/ConfirmContext.jsx';
import { useGuardedDelete } from '../src/hooks/useGuardedDelete.js';
import FormModal from '../src/components/common/FormModal.jsx';
import TrainersPage from '../src/pages/admin/TrainersPage.jsx';
import CoordinatorsPage from '../src/pages/admin/CoordinatorsPage.jsx';
import ProfilePage from '../src/pages/shared/ProfilePage.jsx';
import { validators } from '../src/utils/formValidators.js';
import { salesforceService, dashboardService } from '../src/services/portal.service.js';

const mockAuthState = {
  user: null,
  roleCode: null,
  permissions: [],
  loading: false,
  isAuthenticated: false,
  refreshUser: vi.fn(),
  adminLogin: vi.fn(),
  studentLogin: vi.fn(),
  trainerLogin: vi.fn(),
  coordinatorLogin: vi.fn(),
  logout: vi.fn(),
  hasPermission: vi.fn(() => false),
};

const mockInitiateStudentLogin = vi.fn();
const mockInitiateTrainerLogin = vi.fn();
const mockInitiateCoordinatorLogin = vi.fn();
const mockCollegesOptions = vi.fn();
const mockTrainersCreate = vi.fn();
const mockCoordinatorsCreate = vi.fn();
const mockUpdateTrailhead = vi.fn();
const mockObjectCounts = vi.fn();

vi.mock('../src/contexts/AuthContext.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useAuth: () => mockAuthState,
  };
});

const mockToast = vi.fn();

vi.mock('../src/context/ToastContext.jsx', () => ({
  useToast: () => mockToast,
  ToastProvider: ({ children }) => children,
}));

vi.mock('../src/services/portal.service.js', () => ({
  authService: {
    initiateStudentLogin: (...args) => mockInitiateStudentLogin(...args),
    initiateTrainerLogin: (...args) => mockInitiateTrainerLogin(...args),
    initiateCoordinatorLogin: (...args) => mockInitiateCoordinatorLogin(...args),
    initiateStaffLogin: vi.fn(),
    updateTrailhead: (...args) => mockUpdateTrailhead(...args),
    me: vi.fn(),
  },
  collegesService: {
    options: (...args) => mockCollegesOptions(...args),
    list: vi.fn().mockResolvedValue({ items: [{ id: 'col-1', code: 'COEP', name: 'COEP Tech' }] }),
  },
  trainersService: {
    list: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pages: 1, limit: 12 }),
    create: (...args) => mockTrainersCreate(...args),
    update: vi.fn(),
    resetPassword: vi.fn(),
    toggleStatus: vi.fn(),
    remove: vi.fn(),
  },
  coordinatorsService: {
    list: vi.fn().mockResolvedValue({ items: [], total: 0, page: 1, pages: 1, limit: 12 }),
    create: (...args) => mockCoordinatorsCreate(...args),
    update: vi.fn(),
    resetPassword: vi.fn(),
    toggleStatus: vi.fn(),
    remove: vi.fn(),
  },
  studentsService: {
    create: vi.fn(),
    update: vi.fn(),
  },
  notificationsService: {
    list: vi.fn().mockResolvedValue([]),
  },
  dashboardService: {
    student: vi.fn().mockResolvedValue({
      student: {
        assignedSandbox: { id: 'sbx-1', name: 'Student Developer Sandbox', orgId: '00DO100000SlSYfMAN' },
        loginHistory: [{ id: 'log-1', createdAt: '2026-12-02T10:00:00Z', authFlow: 'STUDENT_PASSWORD', status: 'SUCCESS' }],
      },
      salesforceSummary: {
        recentSyncs: [{ id: 'sync-1', startedAt: '2026-12-02T10:05:00Z', syncScope: 'FULL', status: 'SUCCESS', durationMs: 420, totalObjectsCount: 1707 }],
        recentApiLogs: [{ id: 'api-1', createdAt: '2026-12-02T10:06:00Z', httpMethod: 'GET', endpoint: '/services/data/v66.0/sobjects/', statusCode: 200, success: true, durationMs: 88 }],
      },
    }),
  },
  salesforceService: {
    objectCounts: (...args) => mockObjectCounts(...args),
    listObjects: vi.fn().mockResolvedValue({
      sandbox: { id: 'sbx-1', name: 'Student Developer Sandbox', orgId: '00DO100000SlSYfMAN' },
      source: 'LIVE',
      total: 2,
      totalObjects: 2,
      standardObjectsCount: 1,
      customObjectsCount: 1,
      objects: [
        { name: 'Account', label: 'Account', custom: false, keyPrefix: '001', objectUrl: '/services/data/v66.0/sobjects/Account' },
        { name: 'Student__c', label: 'Student', custom: true, keyPrefix: 'a1p', objectUrl: '/services/data/v66.0/sobjects/Student__c' },
      ],
    }),
    describeObject: vi.fn().mockResolvedValue({
      name: 'Student__c',
      label: 'Student',
      labelPlural: 'Students',
      custom: true,
      keyPrefix: 'a1p',
      durableId: '01IPl00000Mn4H7',
      queryable: true,
      createable: true,
      updateable: true,
      fields: [{ name: 'Name', label: 'Student Name', type: 'string', length: 80, required: true, nillable: false, unique: false, externalId: false }],
      recordTypes: [{ Id: '012000000000001AAA', Name: 'Master', SobjectType: 'Student__c', IsActive: true }],
    }),
    metadata: vi.fn().mockResolvedValue({
      source: 'LIVE',
      totalSize: 1,
      records: [{ Id: '301000000000001', ApiName: 'Enroll_Flow', Label: 'Enroll Flow', ProcessType: 'AutoLaunchedFlow', TriggerType: 'None', IsActive: true, VersionNumber: 1 }],
    }),
    metadataDetail: vi.fn(),
  },
  adminSalesforceService: {
    monitoring: vi.fn().mockResolvedValue({
      items: [
        {
          id: 'stu-1',
          studentId: 'STU90001',
          fullName: 'Aman Singh',
          email: 'amansingh890@gmail.com',
          college: { id: 'c1', name: 'HIMT', code: 'HIMT' },
          batch: { id: 'b1', name: 'Batch A', code: 'BA' },
          trainer: { id: 't1', fullName: 'Trainer One' },
          salesforceUsername: 'pradip@cloudcentric.in.coep2',
          salesforceUserId: '0051U000002XNmxQAG',
          assignedSandboxId: 'sbx-1',
          assignedSandboxName: 'Student Developer Sandbox',
          salesforceOrganizationId: '00DO100000SlSYfMAN',
          connectionStatus: 'CONNECTED',
          studentLoginStatus: 'VERIFIED',
          lastLoginDate: '2026-12-02T10:00:00Z',
          lastSyncedAt: '2026-12-02T10:05:00Z',
          lastSyncStatus: 'SUCCESS',
          accountStatus: 'ACTIVE',
        },
      ],
      total: 1,
      page: 1,
      limit: 15,
      pages: 1,
      summary: { totalStudents: 1, connectedCount: 1, needsAuthCount: 0, failedCount: 0, unassignedCount: 0 },
      filterOptions: { colleges: [], batches: [], trainers: [], sandboxes: [] },
    }),
  },
}));

describe('Frontend Portal Routing, Auth Flows & Dynamic College Filtering', () => {
  let container;
  let root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    mockAuthState.isAuthenticated = false;
    mockAuthState.roleCode = null;
    mockAuthState.user = null;
    mockAuthState.loading = false;
    mockInitiateStudentLogin.mockReset();
    mockInitiateTrainerLogin.mockReset();
    mockInitiateCoordinatorLogin.mockReset();
    mockAuthState.trainerLogin.mockReset();
    mockAuthState.coordinatorLogin.mockReset();
    mockCollegesOptions.mockReset();
    mockTrainersCreate.mockReset();
    mockCoordinatorsCreate.mockReset();
    mockUpdateTrailhead.mockReset();
    mockObjectCounts.mockReset();
    mockObjectCounts.mockResolvedValue({
      sandbox: { id: 'sbx-1', name: 'Student Developer Sandbox', orgId: '00DO100000SlSYfMAN' },
      source: 'CACHE',
      counts: {},
    });
    mockAuthState.refreshUser.mockReset();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('maps each portal role to its dedicated dashboard home path', () => {
    expect(homePathForRole('SUPER_ADMIN')).toBe('/admin/dashboard');
    expect(homePathForRole('ADMIN')).toBe('/admin/dashboard');
    expect(homePathForRole('COLLEGE_COORDINATOR')).toBe('/coordinator/dashboard');
    expect(homePathForRole('TRAINER')).toBe('/trainer/dashboard');
    expect(homePathForRole('STUDENT')).toBe('/student/dashboard');
    expect(ROLE_LABELS.COLLEGE_COORDINATOR).toBe('Coordinator');
  });

  it('renders redesigned 3-tab LoginPage (Admin, College Manager, Student), validates inputs, and preserves OAuth PKCE flows', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/login']}>
          <LoginPage />
        </MemoryRouter>,
      );
    });

    const tabs = Array.from(container.querySelectorAll('[role="tab"]')).map((t) => t.textContent);
    expect(tabs).toEqual(['Admin', 'College Manager', 'Student']);

    expect(container.textContent).toContain('Everything you need to learn, guide and grow.');
    expect(container.textContent).toContain('Welcome back');
    expect(container.textContent).toContain('Email or Username');
    expect(container.textContent).toContain('Password');
    expect(container.textContent).toContain('Keep me signed in');
    expect(container.textContent).toContain('Forgot password?');
    expect(container.textContent).toContain('Connect via Assigned Sandbox (OAuth PKCE)');

    const form = container.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Enter your Email or Username and Portal Password.');
    expect(mockInitiateStudentLogin).not.toHaveBeenCalled();

    // Test Student OAuth PKCE initiation
    const setInput = (id, val) => {
      const el = container.querySelector(`#${id}`);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    mockInitiateStudentLogin.mockResolvedValueOnce({ authorizationUrl: 'https://test.salesforce.com/oauth2/authorize' });
    await act(async () => {
      setInput('student-identifier', 'pradip@cloudcentric.in.coep2');
    });
    const oauthBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Connect via Assigned Sandbox (OAuth PKCE)'),
    );
    await act(async () => {
      oauthBtn.click();
    });
    expect(mockInitiateStudentLogin).toHaveBeenCalledWith('pradip@cloudcentric.in.coep2');

    // Switch to Admin tab and verify email format validation + Show/Hide + Forgot password
    const adminTab = Array.from(container.querySelectorAll('[role="tab"]')).find((t) => t.textContent === 'Admin');
    await act(async () => {
      adminTab.click();
    });
    expect(container.textContent).toContain('Sign in as Admin');
    await act(async () => {
      setInput('admin-email', 'not-an-email');
      setInput('admin-password', 'Secret@123');
    });
    await act(async () => {
      container.querySelector('#login-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Please enter a valid email address.');

    const forgotBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Forgot password?');
    await act(async () => {
      forgotBtn.click();
    });
    expect(container.textContent).toContain('Administrator password resets are handled by your Super Admin');

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);

    // Verify College Manager (/login/coordinator) UI and Staff OAuth PKCE
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/login/coordinator']}>
          <LoginPage initialMode="coordinator" />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Track your college’s students, sessions and Trailhead progress.');
    expect(container.textContent).toContain('Email address');
    expect(container.textContent).toContain('Password');
    expect(container.textContent).toContain('Sign in as College Manager');
    expect(container.textContent).toContain('Verify Salesforce Production Identity (OAuth PKCE)');
  });

  it('redirects unauthenticated users to /login and blocks cross-role route access', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/colleges']}>
          <Routes>
            <Route path="/login" element={<div data-testid="login-screen">Login Screen</div>} />
            <Route
              path="/admin/colleges"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']} title="Colleges">
                  <div>Secret Admin Area</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Login Screen');
    expect(container.textContent).not.toContain('Secret Admin Area');

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);

    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'STUDENT';
    mockAuthState.user = { fullName: 'Alice Student', email: 'alice@college.edu' };

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/colleges']}>
          <Routes>
            <Route path="/student/dashboard" element={<div>Student Home</div>} />
            <Route
              path="/admin/colleges"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']} title="Colleges">
                  <div>Secret Admin Area</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Student Home');
    expect(container.textContent).not.toContain('Secret Admin Area');
  });

  it('dynamically filters courses, batches, trainers, and sandboxes when College changes in StudentEnrollmentModal', async () => {
    mockCollegesOptions.mockImplementation(async (collegeId) => {
      if (collegeId === 'col-1') {
        return {
          courses: [{ id: 'crs-1', name: 'Salesforce Admin', code: 'SF-ADM' }],
          batches: [{ id: 'bat-1', name: 'SRM Batch A', code: 'SRM-A', sandboxOrg: { id: 'sbx-1' } }],
          trainers: [{ id: 'trn-1', fullName: 'Arjun Mehta' }],
          sandboxes: [{ id: 'sbx-1', name: 'Sandbox SRM-1', orgId: '00D000000000001' }],
        };
      }
      return {
        courses: [{ id: 'crs-2', name: 'Apex Dev', code: 'SF-DEV' }],
        batches: [{ id: 'bat-2', name: 'PSG Batch B', code: 'PSG-B', sandboxOrg: { id: 'sbx-2' } }],
        trainers: [{ id: 'trn-2', fullName: 'Divya Nair' }],
        sandboxes: [{ id: 'sbx-2', name: 'Sandbox PSG-2', orgId: '00D000000000002' }],
      };
    });

    await act(async () => {
      root.render(
        <StudentEnrollmentModal
          colleges={[
            { id: 'col-1', name: 'SRM University', code: 'SRM' },
            { id: 'col-2', name: 'PSG Tech', code: 'PSG' },
          ]}
          onSaved={vi.fn()}
          onClose={vi.fn()}
        />,
      );
    });

    expect(mockCollegesOptions).toHaveBeenCalledWith('col-1');
    expect(container.textContent).toContain('SRM Batch A');
    expect(container.textContent).toContain('Sandbox SRM-1');

    const collegeSelect = container.querySelector('select');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
      setter.call(collegeSelect, 'col-2');
      collegeSelect.dispatchEvent(new Event('change', { bubbles: true }));
    });

    expect(mockCollegesOptions).toHaveBeenCalledWith('col-2');
    expect(container.textContent).toContain('PSG Batch B');
    expect(container.textContent).toContain('Divya Nair');
    expect(container.textContent).toContain('Sandbox PSG-2');
  });

  it('renders only the active tab heading and data in All Objects, Object Fields, and Metadata Explorer', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/objects']}>
          <ObjectExplorerPage />
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('All Objects');
    expect(container.textContent).toContain('Total Objects: 2');
    expect(container.textContent).toContain('Student__c');
    expect(container.textContent).not.toContain('Object Details');
    expect(container.textContent).not.toContain('Object Fields');

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/objects?view=fields']}>
          <ObjectExplorerPage />
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('Object Fields');
    expect(container.textContent).toContain('Student Name');
    expect(container.textContent).not.toContain('Object Details');

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/metadata?tab=flows']}>
          <MetadataExplorerPage />
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('Flows');
    expect(container.textContent).toContain('Enroll Flow');
    expect(container.textContent).not.toContain('Apex Triggers');
    expect(container.textContent).not.toContain('Validation Rules');
  });

  it('paginates All Objects and Metadata modules cleanly without NaN or broken callbacks', async () => {
    const objs30 = Array.from({ length: 30 }, (_, i) => ({
      name: `CustomObj_${i + 1}__c`,
      label: `Custom Object ${i + 1}`,
      custom: true,
      keyPrefix: 'a00',
      objectUrl: `/services/data/v66.0/sobjects/CustomObj_${i + 1}__c`,
    }));
    vi.mocked(salesforceService.listObjects).mockResolvedValueOnce({
      sandbox: { id: 'sbx-1', name: 'Student Developer Sandbox', orgId: '00DO100000SlSYfMAN' },
      source: 'LIVE',
      total: 30,
      totalObjects: 30,
      standardObjectsCount: 0,
      customObjectsCount: 30,
      objects: objs30,
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/objects']}>
          <ObjectExplorerPage />
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('Showing 1–25 of 30');
    expect(container.textContent).not.toContain('NaN');
    expect(container.textContent).toContain('Custom Object 1');
    expect(container.textContent).not.toContain('Custom Object 26');

    const nextObjBtn = container.querySelector('button[aria-label="Next page"]');
    await act(async () => {
      nextObjBtn.click();
    });
    expect(container.textContent).toContain('Showing 26–30 of 30');
    expect(container.textContent).toContain('Custom Object 26');

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);

    const classes30 = Array.from({ length: 30 }, (_, i) => ({
      Id: `01p0000000000${String(i + 1).padStart(2, '0')}`,
      Name: `ApexCls_${i + 1}`,
      ApiVersion: 66,
      Status: 'Active',
    }));
    vi.mocked(salesforceService.metadata).mockResolvedValueOnce({
      source: 'LIVE',
      totalSize: 30,
      records: classes30,
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/metadata?tab=apex-classes']}>
          <MetadataExplorerPage />
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('Showing 1–25 of 30');
    expect(container.textContent).toContain('ApexCls_1');

    const nextMetaBtn = container.querySelector('button[aria-label="Next page"]');
    await act(async () => {
      nextMetaBtn.click();
    });
    expect(container.textContent).toContain('Showing 26–30 of 30');
    expect(container.textContent).toContain('ApexCls_26');
  });

  it('renders dedicated Recent Sync & Login Activity and Recent Salesforce API Request Logs tabs separately', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/sync-activity']}>
          <StudentActivityLogsPage mode="sync-activity" />
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('Recent Sync & Login Activity');
    expect(container.textContent).toContain('Metadata Sync (FULL)');
    expect(container.textContent).toContain('STUDENT_PASSWORD');
    expect(container.textContent).not.toContain('Recent Salesforce API Request Logs');

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/api-logs']}>
          <StudentActivityLogsPage mode="api-logs" />
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('Recent Salesforce API Request Logs');
    expect(container.textContent).toContain('/services/data/v66.0/sobjects/');
    expect(container.textContent).not.toContain('Recent Sync & Login Activity');
  });

  it('renders StudentDashboardPage cleanly with all 14 live KPI cards and Sandbox profile', async () => {
    vi.mocked(dashboardService.student).mockResolvedValueOnce({
      student: {
        studentId: 'STU90001',
        fullName: 'Aman Singh',
        email: 'amansingh890@gmail.com',
        verificationStatus: 'VERIFIED',
        status: 'ACTIVE',
        salesforceUsername: 'pradip@cloudcentric.in.coep2',
        assignedSandbox: {
          id: 'sbx-1',
          name: 'Student Developer Sandbox',
          orgId: '00DO100000SlSYfMAN',
          instanceUrl: 'https://cloudcentric--coep2.sandbox.my.salesforce.com',
          sandboxType: 'DEVELOPER',
          configuration: { apiVersion: 'v66.0' },
        },
        loginHistory: [{ id: 'log-1', createdAt: '2026-12-02T10:00:00Z', authFlow: 'STUDENT_PASSWORD', status: 'SUCCESS' }],
      },
      salesforceSummary: {
        connected: true,
        source: 'LIVE',
        syncStatus: 'SUCCESS',
        syncedAt: '2026-12-02T10:05:00Z',
        totalObjects: 1707,
        standardObjectsCount: 1588,
        customObjectsCount: 119,
        counts: {
          totalObjects: 1707,
          standardObjects: 1588,
          customObjects: 119,
          sampleObjectName: 'Student__c',
          sampleObjectFields: 23,
          apexClasses: 1329,
          apexTriggers: 37,
          validationRules: 92,
          flows: 208,
          recordTypes: 29,
          profiles: 35,
          permissionSets: 211,
          customTabs: 81,
          auraComponents: 231,
          lwcComponents: 133,
        },
        sampleObjects: [{ name: 'Student__c', label: 'Student', custom: true }],
        failedModules: {},
      },
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/dashboard']}>
          <StudentDashboardPage />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Welcome, Aman Singh');
    expect(container.textContent).toContain('1707');
    expect(container.textContent).toContain('1329');
    expect(container.textContent).toContain('Student Developer Sandbox');
    expect(container.textContent).toContain('Student & Enrollment Profile');
  });

  it('renders AdminSandboxMonitoringPage with student-wise Sandbox telemetry and links', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/sandbox-monitoring']}>
          <AdminSandboxMonitoringPage />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Student Sandbox Monitoring');
    expect(container.textContent).toContain('STU90001');
    expect(container.textContent).toContain('Aman Singh');
    expect(container.textContent).toContain('00DO100000SlSYfMAN');
    expect(container.textContent).toContain('Student Developer Sandbox');
    expect(container.textContent).toContain('View Details');
  });

  it('displays parent-child warning dialog with exact child record names when parent deletion is blocked, then deletes once empty', async () => {
    const deleteApi = vi
      .fn()
      .mockRejectedValueOnce(
        Object.assign(new Error('Unable to delete this record. Please delete all associated child records first.'), {
          statusCode: 409,
          code: 'PARENT_HAS_CHILDREN',
          childRecords: [
            { id: 'c-1', entityType: 'Course', name: 'Computer Engineering (COMP)' },
            { id: 's-1', entityType: 'Student', name: 'Aman Singh (STU90001)' },
          ],
          childSummary: [
            { entityType: 'Course', count: 1, names: ['Computer Engineering (COMP)'] },
            { entityType: 'Student', count: 1, names: ['Aman Singh (STU90001)'] },
          ],
        }),
      )
      .mockResolvedValueOnce({ ok: true });
    const onReload = vi.fn();

    function TestDeleteHarness() {
      const guardedDelete = useGuardedDelete();
      return (
        <button
          type="button"
          onClick={() =>
            guardedDelete({
              title: 'Delete college?',
              message: 'Are you sure you want to delete COEP?',
              confirmLabel: 'Delete college',
              parentId: 'col-1',
              onConfirmDelete: deleteApi,
              onSuccess: onReload,
            })
          }
        >
          Trigger Delete
        </button>
      );
    }

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/colleges']}>
          <ConfirmProvider>
            <TestDeleteHarness />
          </ConfirmProvider>
        </MemoryRouter>,
      );
    });

    const triggerBtn = container.querySelector('button');
    await act(async () => {
      triggerBtn.click();
    });
    expect(container.textContent).toContain('Delete college?');

    const confirmBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Delete college');
    await act(async () => {
      confirmBtn.click();
    });

    expect(container.textContent).toContain('Cannot Delete Record');
    expect(container.textContent).toContain('Unable to delete this record. Please delete all associated child records first.');
    expect(container.textContent).toContain('Computer Engineering (COMP)');
    expect(container.textContent).toContain('Aman Singh (STU90001)');
    expect(onReload).not.toHaveBeenCalled();

    const closeBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Understood');
    await act(async () => {
      closeBtn.click();
    });

    // Retry once children are deleted
    await act(async () => {
      triggerBtn.click();
    });
    const confirmBtn2 = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Delete college');
    await act(async () => {
      confirmBtn2.click();
    });
    expect(onReload).toHaveBeenCalledTimes(1);
  });

  it('FormModal renders field-level errors directly beneath invalid inputs, clears them on fix, and maps backend duplicate fieldErrors', async () => {
    const onSubmit = vi.fn().mockResolvedValueOnce({
      message: 'This College Code already exists.',
      fieldErrors: { code: 'This College Code already exists.' },
    });
    const onClose = vi.fn();

    await act(async () => {
      root.render(
        <FormModal
          title="Add College"
          submitLabel="Create College"
          fields={[
            {
              name: 'name',
              label: 'College Name',
              required: true,
              requiredMessage: 'College Name is required.',
            },
            {
              name: 'code',
              label: 'College Code',
              required: true,
              requiredMessage: 'College Code is required.',
              validate: validators.code('College Code', 'COEP001'),
            },
            {
              name: 'email',
              label: 'Email Address',
              type: 'email',
              required: true,
              requiredMessage: 'Email Address is required.',
              validate: validators.email(),
            },
          ]}
          onSubmit={onSubmit}
          onClose={onClose}
        />,
      );
    });

    // Submit empty form -> shows field-level required errors below fields
    const form = container.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('College Name is required.');
    expect(container.textContent).toContain('College Code is required.');
    expect(container.textContent).toContain('Email Address is required.');
    expect(onSubmit).not.toHaveBeenCalled();

    // Fill invalid email & valid name/code via native input setter
    const setVal = (id, val) => {
      const el = container.querySelector(`#${id}`);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };

    await act(async () => {
      setVal('f-name', 'COEP Tech');
      setVal('f-code', 'COEP001');
      setVal('f-email', 'not-an-email');
    });
    expect(container.textContent).not.toContain('College Name is required.');
    expect(container.textContent).toContain('Please enter a valid email address.');

    await act(async () => {
      setVal('f-email', 'info@coep.edu');
    });
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(onSubmit).toHaveBeenCalledWith({
      name: 'COEP Tech',
      code: 'COEP001',
      email: 'info@coep.edu',
    });
    // Server fieldErrors mapped directly under the code input while preserving form values
    expect(container.textContent).toContain('This College Code already exists.');
    expect(container.querySelector('#f-name').value).toBe('COEP Tech');
    expect(onClose).not.toHaveBeenCalled();
  });

  it('supports Trainer & Coordinator password login on /login/trainer and /login/coordinator and blocks Admin routes', async () => {
    mockAuthState.trainerLogin.mockResolvedValueOnce({ role: { code: 'TRAINER' } });
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/login/trainer']}>
          <Routes>
            <Route path="/login/trainer" element={<LoginPage initialMode="trainer" />} />
            <Route path="/trainer/dashboard" element={<div>Trainer Home Workspace</div>} />
          </Routes>
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Salesforce Production Username');
    expect(container.textContent).toContain('Portal Password');
    expect(container.textContent).toContain('Sign in as Trainer');

    const setInput = (id, val) => {
      const el = container.querySelector(`#${id}`);
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };

    await act(async () => {
      setInput('staff-username', 'arjun.mehta@cloudcentric.prod');
      setInput('staff-password', 'Trainer@1234');
    });

    // Show/Hide password toggle works on login screen
    const toggleBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'Show');
    await act(async () => {
      toggleBtn.click();
    });
    expect(container.querySelector('#staff-password').type).toBe('text');

    await act(async () => {
      container.querySelector('#login-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(mockAuthState.trainerLogin).toHaveBeenCalledWith('arjun.mehta@cloudcentric.prod', 'Trainer@1234');
    expect(container.textContent).toContain('Trainer Home Workspace');

    // Coordinator cannot access /admin/trainers
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'COLLEGE_COORDINATOR';
    mockAuthState.user = { fullName: 'Sneha Coord', email: 'sneha@coep.edu' };

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/trainers']}>
          <Routes>
            <Route path="/coordinator/dashboard" element={<div>Coordinator Home Workspace</div>} />
            <Route
              path="/admin/trainers"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']} title="Trainers">
                  <div>Admin Trainers Secret</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('Coordinator Home Workspace');
    expect(container.textContent).not.toContain('Admin Trainers Secret');
  });

  it('renders Password and Confirm Password in Add Trainer & Add Coordinator modals with Show/Hide and complexity validation', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/trainers']}>
          <ConfirmProvider>
            <TrainersPage />
          </ConfirmProvider>
        </MemoryRouter>,
      );
    });

    const addTrainerBtn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent.includes('Add Trainer'));
    await act(async () => {
      addTrainerBtn.click();
    });

    const inputs = Array.from(container.querySelectorAll('form input, form select')).map((el) => el.name);
    expect(inputs).toEqual([
      'trainerId',
      'fullName',
      'email',
      'mobileNumber',
      'salesforceProductionUsername',
      'password',
      'confirmPassword',
      'collegeId',
      'status',
    ]);
    expect(container.textContent).toContain('8+ chars with uppercase, lowercase, number, and special character');

    // Toggle Show/Hide password inside modal
    const showPwBtn = container.querySelector('button[aria-label="Show Password"]');
    expect(container.querySelector('#f-password').type).toBe('password');
    await act(async () => {
      showPwBtn.click();
    });
    expect(container.querySelector('#f-password').type).toBe('text');

    // Submit empty -> Password & Confirm Password required errors appear
    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Password is required.');
    expect(container.textContent).toContain('Confirm Password is required.');

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);

    // Verify Add Coordinator modal has exact field ordering as well
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/coordinators']}>
          <ConfirmProvider>
            <CoordinatorsPage />
          </ConfirmProvider>
        </MemoryRouter>,
      );
    });
    const addCoordBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Add Coordinator'),
    );
    await act(async () => {
      addCoordBtn.click();
    });

    const coordInputs = Array.from(container.querySelectorAll('form input, form select')).map((el) => el.name);
    expect(coordInputs).toEqual([
      'coordinatorCode',
      'fullName',
      'email',
      'mobileNumber',
      'salesforceProductionUsername',
      'password',
      'confirmPassword',
      'collegeId',
      'status',
    ]);
  });

  it('renders ProfilePage with Trailhead & Salesforce card and persists trailblazerUsername to backend', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'STUDENT';
    mockAuthState.user = {
      id: 'usr-1',
      fullName: 'Rohit Kashyap',
      email: 'rohitkcloudcentric@gmail.com',
      salesforceUsername: 'pradip@cloudcentric.in.coep2',
      trailblazerUsername: 'rohitk708',
      hasPassword: true,
      studentProfile: {
        studentId: 'STU90001',
        mobileNumber: '07834958113',
        college: { name: 'Harlal Institute of Management & Technology' },
        batch: { code: 'COEP-89', name: 'Batch890' },
        course: { name: 'BCA' },
      },
    };
    mockUpdateTrailhead.mockResolvedValueOnce({ ok: true, trailblazerUsername: 'aaravsharma708' });
    mockAuthState.refreshUser.mockResolvedValueOnce({ ...mockAuthState.user, trailblazerUsername: 'aaravsharma708' });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/profile']}>
          <ProfilePage />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Trailhead & Salesforce');
    expect(container.textContent).toContain('Save Trailhead username');
    expect(container.textContent).toContain('pradip@cloudcentric.in.coep2');
    const tbInput = container.querySelector('#trailblazer-username');
    expect(tbInput.value).toBe('rohitk708');

    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setter.call(tbInput, 'aaravsharma708');
      tbInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const saveBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save Trailhead username'),
    );
    await act(async () => {
      saveBtn.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(mockUpdateTrailhead).toHaveBeenCalledWith('aaravsharma708');
    expect(mockAuthState.refreshUser).toHaveBeenCalled();
  });

  it('removes Prefix/Object URL columns from ObjectExplorerPage, renders clickable count columns, and filters destination modules by object', async () => {
    mockObjectCounts.mockResolvedValueOnce({
      sandbox: { id: 'sbx-1', name: 'Student Developer Sandbox', orgId: '00DO100000SlSYfMAN' },
      source: 'LIVE',
      counts: {
        Account: {
          fieldsCount: 64,
          recordTypesCount: 2,
          apexClassesCount: 5,
          apexTriggersCount: 1,
          flowsCount: 3,
          validationRulesCount: 4,
        },
        Student__c: {
          fieldsCount: 22,
          recordTypesCount: 1,
          apexClassesCount: 2,
          apexTriggersCount: 1,
          flowsCount: 1,
          validationRulesCount: 2,
        },
      },
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/objects']}>
          <Routes>
            <Route path="/student/objects" element={<ObjectExplorerPage />} />
            <Route path="/student/metadata" element={<MetadataExplorerPage />} />
          </Routes>
        </MemoryRouter>,
      );
    });

    const headerText = Array.from(container.querySelectorAll('thead th')).map((th) => th.textContent.trim());
    expect(headerText).toEqual([
      'Object Label',
      'API Name',
      'Type',
      'Fields',
      'Record Types',
      'Apex Classes',
      'Apex Triggers',
      'Flows',
      'Validation Rules',
    ]);
    expect(headerText).not.toContain('Prefix');
    expect(headerText).not.toContain('Object URL');

    // Verify dynamic counts are rendered and clickable
    const stuFieldsLink = container.querySelector('a[href="/student/objects?view=fields&select=Student__c"]');
    expect(stuFieldsLink?.textContent).toBe('22');
    const stuApexLink = container.querySelector('a[href="/student/metadata?tab=apex-classes&object=Student__c"]');
    expect(stuApexLink?.textContent).toBe('2');

    // Clicking Apex Classes count navigates to MetadataExplorerPage filtered by object=Student__c
    vi.mocked(salesforceService.metadata).mockResolvedValueOnce({
      source: 'LIVE',
      totalSize: 2,
      records: [
        { Id: '01p1', Name: 'StudentController', ApiVersion: 66, Status: 'Active' },
        { Id: '01p2', Name: 'StudentSyncBatch', ApiVersion: 66, Status: 'Active' },
      ],
    });

    await act(async () => {
      stuApexLink.click();
    });

    expect(salesforceService.metadata).toHaveBeenCalledWith('apex-classes', { object: 'Student__c' });
    expect(container.textContent).toContain('Filtered by Object: Student__c');
    expect(container.textContent).toContain('StudentController');
    expect(container.textContent).toContain('StudentSyncBatch');
  });
});
