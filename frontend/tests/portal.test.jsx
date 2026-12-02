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
  logout: vi.fn(),
  hasPermission: vi.fn(() => false),
};

const mockInitiateStudentLogin = vi.fn();
const mockInitiateTrainerLogin = vi.fn();
const mockInitiateCoordinatorLogin = vi.fn();
const mockCollegesOptions = vi.fn();

vi.mock('../src/contexts/AuthContext.jsx', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    useAuth: () => mockAuthState,
  };
});

vi.mock('../src/context/ToastContext.jsx', () => ({
  useToast: () => vi.fn(),
  ToastProvider: ({ children }) => children,
}));

vi.mock('../src/services/portal.service.js', () => ({
  authService: {
    initiateStudentLogin: (...args) => mockInitiateStudentLogin(...args),
    initiateTrainerLogin: (...args) => mockInitiateTrainerLogin(...args),
    initiateCoordinatorLogin: (...args) => mockInitiateCoordinatorLogin(...args),
    initiateStaffLogin: vi.fn(),
    me: vi.fn(),
  },
  collegesService: {
    options: (...args) => mockCollegesOptions(...args),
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
    mockCollegesOptions.mockReset();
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

  it('renders 4 separate role Login interfaces and routes Trainer / Coordinator OAuth cleanly', async () => {
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/login']}>
          <LoginPage />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Student');
    expect(container.textContent).toContain('Trainer');
    expect(container.textContent).toContain('Coordinator');
    expect(container.textContent).toContain('Admin');

    expect(container.textContent).toContain('Email or Username');
    expect(container.textContent).toContain('Password');

    const form = container.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Enter your Email or Username and Portal Password.');
    expect(mockInitiateStudentLogin).not.toHaveBeenCalled();

    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/login/coordinator']}>
          <LoginPage initialMode="coordinator" />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Coordinator Production Login');
    expect(container.textContent).toContain('Registered Email or Coordinator ID');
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
});
