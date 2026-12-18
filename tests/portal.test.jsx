// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
if (!globalThis.ResizeObserver) {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

import { ROLE_LABELS, homePathForRole } from '../src/contexts/AuthContext.jsx';
import LoginPage from '../src/views/auth/LoginPage.jsx';
import ProtectedRoute from '../src/guards/ProtectedRoute.jsx';
import StudentEnrollmentModal from '../src/components/modals/StudentEnrollmentModal.jsx';
import ObjectExplorerPage from '../src/views/student/ObjectExplorerPage.jsx';
import MetadataExplorerPage from '../src/views/student/MetadataExplorerPage.jsx';
import StudentActivityLogsPage from '../src/views/student/StudentActivityLogsPage.jsx';
import StudentDashboardPage from '../src/views/student/StudentDashboardPage.jsx';
import TrailheadProfile from '../src/components/trailhead/TrailheadProfile.jsx';
import RecentTrailheadBadges from '../src/components/student-performance/RecentTrailheadBadges.jsx';
import SearchableSelect from '../src/components/common/SearchableSelect.jsx';
import RecordsExplorerPage from '../src/views/student/RecordsExplorerPage.jsx';
import Home from '../src/views/Home.jsx';
import CertificateVerificationPage from '../src/views/public/CertificateVerificationPage.jsx';
import MySalesforceData from '../src/views/student/MySalesforceData.jsx';
import AdminSandboxMonitoringPage from '../src/views/admin/AdminSandboxMonitoringPage.jsx';
import AdminDashboardPage from '../src/views/admin/AdminDashboardPage.jsx';
import AdminLeaderboardPage from '../src/views/admin/AdminLeaderboardPage.jsx';
import AdminTrailheadPage from '../src/views/admin/AdminTrailheadPage.jsx';
import AdminReportsPage from '../src/views/admin/ReportsPage.jsx';
import AdminStudentsPage from '../src/views/admin/StudentsPage.jsx';
import AdminCollegesPage from '../src/views/admin/CollegesPage.jsx';
import AdminBatchesPage from '../src/views/admin/BatchesPage.jsx';
import CoordinatorStudentsPage from '../src/components/coordinator/students/StudentsPage.jsx';
import CoordinatorStudentDetailsPage from '../src/components/coordinator/students/details/StudentDetailsPage.jsx';
import InquiriesPage from '../src/views/admin/InquiriesPage.jsx';
import { ConfirmProvider } from '../src/context/ConfirmContext.jsx';
import { useGuardedDelete } from '../src/hooks/useGuardedDelete.js';
import FormModal from '../src/components/common/FormModal.jsx';
import TrainersPage from '../src/views/admin/TrainersPage.jsx';
import CoordinatorsPage from '../src/views/admin/CoordinatorsPage.jsx';
import ProfilePage from '../src/views/shared/ProfilePage.jsx';
import PortalLayout from '../src/layouts/PortalLayout.jsx';
import CoordinatorDashboardPage from '../src/views/coordinator/CoordinatorDashboardPage.jsx';
import CoordinatorSessionsPage from '../src/views/coordinator/CoordinatorSessionsPage.jsx';
import CoordinatorLeaderboardPage from '../src/views/coordinator/CoordinatorLeaderboardPage.jsx';
import CoordinatorTrailheadPage from '../src/views/coordinator/CoordinatorTrailheadPage.jsx';
import CoordinatorReportsPage from '../src/views/coordinator/CoordinatorReportsPage.jsx';
import CoordinatorProfilePage from '../src/components/coordinator/profile/CoordinatorProfilePage.jsx';
import {
  StudentPerformancePage,
  StudentSessionsPage,
  StudentLeaderboardPage,
  StudentCertificatePage,
} from '../src/views/student/StudentModulePages.jsx';
import { validators } from '../src/utils/formValidators.js';
import { salesforceService, dashboardService } from '../src/services/portal.service.js';
import { Legend } from '../src/components/charts/Legend.jsx';
import DonutChart from '../src/components/charts/DonutChart.jsx';
import HorizontalBars from '../src/components/charts/HorizontalBars.jsx';
import Header from '../src/components/layout/Header.jsx';
import Topbar from '../src/layouts/Topbar.jsx';
import ModalPortal from '../src/components/common/ModalPortal.jsx';
import AddStudentModal from '../src/components/coordinator/students/AddStudentModal.jsx';
import fs from 'node:fs';
import path from 'node:path';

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
const mockSalesforceSync = vi.fn();
const mockStudentPerformance = vi.fn();
const mockStudentSessions = vi.fn();
const mockStudentLeaderboard = vi.fn();
const mockTrailheadProfile = vi.fn();
const mockTrailheadConnect = vi.fn();
const mockTrailheadSync = vi.fn();
const mockTrailheadDisconnect = vi.fn();
const mockCertOverview = vi.fn();
const mockCertRequest = vi.fn();
const mockCertDownloadBlob = vi.fn();
const mockCertVerifyPublic = vi.fn();
const mockQueryRecords = vi.fn();
const mockPublicInquirySubmit = vi.fn();
const mockPublicInquiryPolicy = vi.fn();
const mockAdminDashboard = vi.fn();
const mockInquiriesList = vi.fn();
const mockInquiriesUpdateStatus = vi.fn();
const mockInquiriesRemove = vi.fn();
const mockInquiriesGetSecurity = vi.fn();
const mockInquiriesUpdateSecurity = vi.fn();
const mockCoordinatorOverview = vi.fn();
const mockCoordinatorDashboardLegacy = vi.fn();
const mockCoordinatorStudentsList = vi.fn();
const mockCoordinatorStudentsFilters = vi.fn();
const mockCoordinatorStudentsGetOne = vi.fn();
const mockCoordinatorStudentsCreate = vi.fn();
const mockCoordinatorStudentsSync = vi.fn();
const mockStudentDetailsProfile = vi.fn();
const mockStudentDetailsStats = vi.fn();
const mockStudentDetailsTrailhead = vi.fn();
const mockStudentDetailsSandboxActivity = vi.fn();
const mockStudentDetailsTrailheadTrend = vi.fn();
const mockStudentDetailsSfRecords = vi.fn();
const mockStudentDetailsSfMetadata = vi.fn();
const mockStudentDetailsAttendance = vi.fn();
const mockStudentDetailsSync = vi.fn();
const mockStudentDetailsUpdateCert = vi.fn();
const mockStudentDetailsUpdateDl = vi.fn();
const mockCoordinatorSessionsList = vi.fn();
const mockCoordinatorSessionsDetail = vi.fn();
const mockCoordinatorSessionsUpdate = vi.fn();
const mockCoordinatorLeaderboardGet = vi.fn();
const mockAdminLeaderboardGet = vi.fn();
const mockAdminLeaderboardExportCsv = vi.fn();
const mockAdminTrailheadGet = vi.fn();
const mockAdminTrailheadRefresh = vi.fn();
const mockAdminTrailheadExportCsv = vi.fn();
const mockAdminReportsOverview = vi.fn();
const mockAdminReportsDownload = vi.fn();
const mockAdminStudentsList = vi.fn();
const mockAdminStudentsFilters = vi.fn();
const mockAdminStudentsExportCsv = vi.fn();
const mockAdminSessionsList = vi.fn();
const mockAdminSessionsCreate = vi.fn();
const mockAdminSessionsDetail = vi.fn();
const mockAdminSessionsUpdate = vi.fn();
const mockAdminSessionsExportCsv = vi.fn();
const mockCoordinatorTrailheadGet = vi.fn();
const mockCoordinatorTrailheadRefresh = vi.fn();
const mockCoordinatorReportsOverview = vi.fn();
const mockCoordinatorReportsDownload = vi.fn();
const mockCoordinatorProfileGet = vi.fn();
const mockCoordinatorProfileChangePassword = vi.fn();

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

vi.mock('../src/services/coordinatorDashboardService.js', () => ({
  coordinatorDashboardService: {
    getOverview: (...args) => mockCoordinatorOverview(...args),
  },
}));

vi.mock('../src/services/coordinatorStudentService.js', () => ({
  coordinatorStudentService: {
    list: (...args) => mockCoordinatorStudentsList(...args),
    getFilters: (...args) => mockCoordinatorStudentsFilters(...args),
    getOne: (...args) => mockCoordinatorStudentsGetOne(...args),
    create: (...args) => mockCoordinatorStudentsCreate(...args),
    update: vi.fn(),
    remove: vi.fn(),
    previewCsv: vi.fn(),
    importCsv: vi.fn(),
    syncSalesforce: (...args) => mockCoordinatorStudentsSync(...args),
    exportCsvBlob: vi.fn().mockResolvedValue(new Blob(['csv'])),
    downloadTemplateBlob: vi.fn().mockResolvedValue(new Blob(['csv'])),
  },
}));

vi.mock('../src/services/studentDetailsService.js', () => ({
  studentDetailsService: {
    getProfile: (...args) => mockStudentDetailsProfile(...args),
    getStatistics: (...args) => mockStudentDetailsStats(...args),
    getTrailhead: (...args) => mockStudentDetailsTrailhead(...args),
    getSandboxActivity: (...args) => mockStudentDetailsSandboxActivity(...args),
    getTrailheadTrend: (...args) => mockStudentDetailsTrailheadTrend(...args),
    getSalesforceRecords: (...args) => mockStudentDetailsSfRecords(...args),
    getSalesforceMetadata: (...args) => mockStudentDetailsSfMetadata(...args),
    getAttendance: (...args) => mockStudentDetailsAttendance(...args),
    syncSalesforce: (...args) => mockStudentDetailsSync(...args),
    updateCertification: (...args) => mockStudentDetailsUpdateCert(...args),
    updateCertificateStatus: (...args) => mockStudentDetailsUpdateDl(...args),
  },
}));

vi.mock('../src/services/coordinatorSessionsService.js', () => ({
  coordinatorSessionsService: {
    list: (...args) => mockCoordinatorSessionsList(...args),
    getDetail: (...args) => mockCoordinatorSessionsDetail(...args),
    updateSession: (...args) => mockCoordinatorSessionsUpdate(...args),
    exportCsvBlob: vi.fn().mockResolvedValue(new Blob(['csv'])),
  },
}));

vi.mock('../src/services/adminSessionsService.js', () => ({
  adminSessionsService: {
    list: (...args) => mockAdminSessionsList(...args),
    createSession: (...args) => mockAdminSessionsCreate(...args),
    getDetail: (...args) => mockAdminSessionsDetail(...args),
    updateSession: (...args) => mockAdminSessionsUpdate(...args),
    exportCsvBlob: (...args) => mockAdminSessionsExportCsv(...args),
  },
}));

vi.mock('../src/services/coordinatorLeaderboardService.js', () => ({
  coordinatorLeaderboardService: {
    getLeaderboard: (...args) => mockCoordinatorLeaderboardGet(...args),
    exportCsvBlob: vi.fn().mockResolvedValue(new Blob(['csv'])),
  },
}));

vi.mock('../src/services/adminLeaderboardService.js', () => ({
  adminLeaderboardService: {
    getLeaderboard: (...args) => mockAdminLeaderboardGet(...args),
    exportCsvBlob: (...args) => mockAdminLeaderboardExportCsv(...args),
  },
}));

vi.mock('../src/services/adminTrailheadService.js', () => ({
  adminTrailheadService: {
    getOverview: (...args) => mockAdminTrailheadGet(...args),
    refreshFromSalesforce: (...args) => mockAdminTrailheadRefresh(...args),
    exportCsvBlob: (...args) => mockAdminTrailheadExportCsv(...args),
  },
}));

vi.mock('../src/services/adminReportsService.js', () => ({
  adminReportsService: {
    getOverview: (...args) => mockAdminReportsOverview(...args),
    downloadCsvBlob: (...args) => mockAdminReportsDownload(...args),
  },
}));

vi.mock('../src/services/adminStudentsService.js', () => ({
  adminStudentsService: {
    list: (...args) => mockAdminStudentsList(...args),
    getFilters: (...args) => mockAdminStudentsFilters(...args),
    exportCsvBlob: (...args) => mockAdminStudentsExportCsv(...args),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    syncSalesforce: vi.fn().mockResolvedValue({ syncedCount: 1, skippedCount: 0, failedCount: 0, results: [] }),
    downloadTemplateBlob: vi.fn().mockResolvedValue(new Blob(['csv'])),
  },
  adminStudentDetailsService: {
    getProfile: vi.fn(),
    getStatistics: vi.fn(),
    getTrailhead: vi.fn(),
    getSandboxActivity: vi.fn(),
    getTrailheadTrend: vi.fn(),
    getSalesforceRecords: vi.fn(),
    getSalesforceMetadata: vi.fn(),
    getAttendance: vi.fn(),
    syncSalesforce: vi.fn(),
    updateCertification: vi.fn(),
    updateCertificateStatus: vi.fn(),
  },
}));

vi.mock('../src/services/coordinatorTrailheadService.js', () => ({
  coordinatorTrailheadService: {
    getOverview: (...args) => mockCoordinatorTrailheadGet(...args),
    refreshFromSalesforce: (...args) => mockCoordinatorTrailheadRefresh(...args),
    exportCsvBlob: vi.fn().mockResolvedValue(new Blob(['csv'])),
  },
}));

vi.mock('../src/services/coordinatorReportsService.js', () => ({
  coordinatorReportsService: {
    getOverview: (...args) => mockCoordinatorReportsOverview(...args),
    downloadCsvBlob: (...args) => mockCoordinatorReportsDownload(...args),
  },
}));

vi.mock('../src/services/coordinatorProfileService.js', () => ({
  coordinatorProfileService: {
    getProfile: (...args) => mockCoordinatorProfileGet(...args),
    changePassword: (...args) => mockCoordinatorProfileChangePassword(...args),
  },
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
    list: vi.fn().mockResolvedValue({
      items: [
        {
          id: 'col-1',
          code: 'SRM-CHN',
          name: 'SRM Institute of Science & Technology',
          campusName: 'Chennai Campus',
          city: 'Chennai',
          state: 'Tamil Nadu',
          country: 'India',
          locationLabel: 'Chennai, Tamil Nadu',
          managerName: 'Dr. Priya Nair',
          managerEmail: 'priya.nair@srmist.edu.in',
          contactNumber: '+91 9876543210',
          batchesCount: 3,
          studentsCount: 126,
          weeklyActivePct: 97,
          avgAttendancePct: 89,
          status: 'ACTIVE',
        },
      ],
      total: 1,
      page: 1,
      limit: 12,
      pages: 1,
      statistics: {
        totalColleges: 5,
        totalBatches: 10,
        totalStudents: 382,
        totalManagers: 5,
      },
    }),
    create: vi.fn().mockResolvedValue({ id: 'col-new', code: 'KIIT-BBS', name: 'KIIT University' }),
    update: vi.fn().mockResolvedValue({ id: 'col-1', code: 'SRM-CHN' }),
    remove: vi.fn().mockResolvedValue({ deleted: true }),
    exportCsvBlob: vi.fn().mockResolvedValue(new Blob(['College Name\n'], { type: 'text/csv' })),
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
    admin: (...args) => mockAdminDashboard(...args),
    coordinator: (...args) => mockCoordinatorDashboardLegacy(...args),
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
    studentPerformance: (...args) => mockStudentPerformance(...args),
    studentSessions: (...args) => mockStudentSessions(...args),
    studentLeaderboard: (...args) => mockStudentLeaderboard(...args),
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
    sync: (...args) => mockSalesforceSync(...args),
    queryRecords: (...args) => mockQueryRecords(...args),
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
  studentTrailheadService: {
    profile: (...args) => mockTrailheadProfile(...args),
    connect: (...args) => mockTrailheadConnect(...args),
    verify: vi.fn().mockResolvedValue({ valid: true }),
    updateProfile: vi.fn(),
    disconnect: (...args) => mockTrailheadDisconnect(...args),
    sync: (...args) => mockTrailheadSync(...args),
    syncStatus: vi.fn().mockResolvedValue({}),
    statistics: vi.fn().mockResolvedValue({}),
    badges: vi.fn().mockResolvedValue([]),
    superbadges: vi.fn().mockResolvedValue([]),
    certifications: vi.fn().mockResolvedValue([]),
    skills: vi.fn().mockResolvedValue([]),
  },
  studentCertificateService: {
    overview: (...args) => mockCertOverview(...args),
    eligibility: vi.fn(),
    progress: vi.fn(),
    requirements: vi.fn(),
    preview: vi.fn(),
    status: vi.fn(),
    request: (...args) => mockCertRequest(...args),
    downloadBlob: (...args) => mockCertDownloadBlob(...args),
    verifyPublic: (...args) => mockCertVerifyPublic(...args),
  },
  publicInquiryService: {
    securityPolicy: (...args) => mockPublicInquiryPolicy(...args),
    submit: (...args) => mockPublicInquirySubmit(...args),
  },
  inquiriesService: {
    list: (...args) => mockInquiriesList(...args),
    updateStatus: (...args) => mockInquiriesUpdateStatus(...args),
    remove: (...args) => mockInquiriesRemove(...args),
    getSecuritySettings: (...args) => mockInquiriesGetSecurity(...args),
    updateSecuritySettings: (...args) => mockInquiriesUpdateSecurity(...args),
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
    mockTrailheadProfile.mockReset().mockResolvedValue({ connected: false });
    mockCertOverview.mockReset().mockResolvedValue({
      student: {
        id: 'stu-1',
        studentCode: 'SRM251000',
        fullName: 'Aarav Sharma',
        collegeName: 'SRM Institute of Science & Technology, Chennai Campus',
        batchCode: 'SRM-CHN-B1',
        programmeName: 'Salesforce Industry Elective Training Programme',
      },
      attendance: { attendancePct: 81, requiredPct: 80, met: true },
      training: { totalSessions: 45, completedSessions: 29, remainingSessions: 16, completionPercentage: 64 },
      trailhead: { connected: true, username: 'aarav', badgesCount: 20, progressPct: 80 },
      eligibility: {
        status: 'IN_PROGRESS',
        allMandatoryMet: false,
        metCount: 3,
        totalCount: 4,
        remainingCount: 1,
        requirements: [
          {
            requirementId: 'r1',
            requirementName: 'Minimum 80% attendance',
            isMandatory: true,
            currentLabel: '81%',
            requiredLabel: '80%+',
            completionPercentage: 100,
            status: 'MET',
          },
          {
            requirementId: 'r2',
            requirementName: 'Programme completion',
            isMandatory: true,
            currentLabel: '29 / 45 sessions',
            requiredLabel: '45 sessions',
            completionPercentage: 64,
            status: 'IN_PROGRESS',
          },
        ],
      },
      certificate: {
        certificateId: 'CCC-2026-SRM251000',
        certificateStatus: 'IN_PROGRESS',
        eligibilityStatus: 'IN_PROGRESS',
        isUnlocked: false,
        canRequest: false,
        canDownload: false,
        verificationUrl: 'http://localhost:5173/verify-certificate/CCC-2026-SRM251000',
      },
      template: { templateName: 'Default', config: {} },
    });
    mockAuthState.trainerLogin.mockReset();
    mockAuthState.coordinatorLogin.mockReset();
    mockCollegesOptions.mockReset();
    mockTrainersCreate.mockReset();
    mockCoordinatorsCreate.mockReset();
    mockUpdateTrailhead.mockReset();
    mockObjectCounts.mockReset();
    mockSalesforceSync.mockReset();
    mockQueryRecords.mockReset();
    mockQueryRecords.mockRejectedValue(new Error('not mocked'));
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

  it('renders redesigned StudentDashboardPage with all 8 stat cards, Recharts login chart, progress, practice org, clickable metadata table, sessions, leaderboard, and OAuth PKCE fallback', async () => {
    vi.mocked(dashboardService.student).mockResolvedValueOnce({
      student: {
        studentId: 'STU90001',
        fullName: 'Aman Singh',
        email: 'amansingh890@gmail.com',
        verificationStatus: 'VERIFIED',
        status: 'ACTIVE',
        batch: { code: 'SRM-CHN-B1', name: 'Batch 1' },
        trainer: { fullName: 'Karthik Raman', email: 'karthik@ccc.com' },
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
      salesforceConnection: {
        verified: true,
        status: 'VERIFIED',
        statusLabel: 'Verified',
        message: 'Salesforce Sandbox connected and verified.',
      },
      trailheadSummary: {
        connected: true,
        profile: {
          trailblazerUsername: 'aman_sf',
          totalPoints: 2315,
          totalBadges: 20,
          totalTrailsCompleted: 2,
          totalSuperbadges: 0,
          currentRank: 'Hiker',
        },
        rankProgress: { currentRank: 'Hiker' },
      },
      practiceOrgRecords: {
        totalRecords: 152,
        leadsCount: 39,
        items: [
          { label: 'Leads', apiName: 'Lead', count: 39, color: '#1A8CFF', showApiName: false },
          { label: 'Placement Drive', apiName: 'Placement_Drive__c', count: 6, color: '#D97706', showApiName: true },
          { label: 'Alumni Contact', apiName: 'Alumni_Contact__c', count: 11, color: '#CA8A04', showApiName: true },
          { label: 'Training Feedback', apiName: 'Training_Feedback__c', count: 21, color: '#B45309', showApiName: true },
        ],
      },
      sandboxActivity: {
        total: 26,
        last30Days: 17,
        currentStreakDays: 1,
        daily30Days: [{ date: '9 Nov', logins: 1 }, { date: '10 Nov', logins: 2 }],
      },
      sessionsSummary: {
        summary: { totalSessions: 45, completedSessions: 28, upcomingSessions: 17, attendancePct: 81 },
        nextSession: { id: '29', sessionNumber: 29, title: 'Connecting & shaping data', sessionDate: '2026-12-09T07:00:00Z', timeLabel: '7:00 AM–9:00 AM', trainerName: 'Karthik Raman', status: 'UPCOMING' },
        sessions: [
          { id: '29', sessionNumber: 29, title: 'Connecting & shaping data', sessionDate: '2026-12-09T07:00:00Z', timeLabel: '7:00 AM–9:00 AM', trainerName: 'Karthik Raman', status: 'UPCOMING' },
          { id: '30', sessionNumber: 30, title: 'Calculated fields', sessionDate: '2026-12-10T07:00:00Z', timeLabel: '7:00 AM–9:00 AM', trainerName: 'Karthik Raman', status: 'UPCOMING' },
        ],
      },
      quizzes: { avgScorePct: 77, assessedModulesCount: 4 },
      batchRank: { rank: 33, batchSize: 42, batchCode: 'SRM-CHN-B1' },
      leaderboardPreview: [
        { rank: 1, initials: 'SC', fullName: 'Sneha Chatterjee', batchCode: 'SRM-CHN-B1', trailheadRank: 'Explorer', trailheadPoints: 3860 },
      ],
      salesforceSummary: {
        connected: true,
        verified: true,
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
          totalFields: 116,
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
          <Routes>
            <Route path="/student/dashboard" element={<StudentDashboardPage />} />
            <Route path="/student/sessions" element={<div>Redirected Sessions Tab</div>} />
            <Route path="/student/leaderboard" element={<div>Redirected Leaderboard Tab</div>} />
          </Routes>
        </MemoryRouter>,
      );
    });

    // Welcome banner & Next session
    expect(container.textContent).toContain('Hi Aman, welcome back');
    expect(container.textContent).toContain('Connecting & shaping data');
    expect(container.textContent).toContain('View sessions');
    expect(container.textContent).toContain('Certificate & eligibility');

    // 8 Statistics cards
    expect(container.textContent).toContain('Trailhead points');
    expect(container.textContent).toContain('2,315');
    expect(container.textContent).toContain('Badges earned');
    expect(container.textContent).toContain('Sandbox logins (30 days)');
    expect(container.textContent).toContain('Attendance');
    expect(container.textContent).toContain('Batch rank');
    expect(container.textContent).toContain('Salesforce records');
    expect(container.textContent).toContain('Avg quiz score');
    expect(container.textContent).toContain('Sandbox login streak');

    // Login chart & Programme progress
    expect(container.textContent).toContain('My Salesforce Sandbox logins');
    expect(container.textContent).toContain('Programme progress');
    expect(container.textContent).toContain('62%');

    // Practice org & Salesforce org metadata
    expect(container.textContent).toContain('My Salesforce practice org');
    expect(container.textContent).toContain('Placement_Drive__c');
    expect(container.textContent).toContain('Alumni_Contact__c');
    expect(container.textContent).toContain('Training_Feedback__c');
    expect(container.textContent).toContain('Salesforce org metadata');
    expect(container.textContent).toContain('1707');
    expect(container.textContent).toContain('1329');
    expect(container.querySelector('a[href="/student/records"]')?.textContent).toBe('Open data');

    // Clicking All Object List count opens Salesforce Objects Explorer modal
    const objCountBtn = container.querySelector('button[title="View All Object List"]');
    expect(objCountBtn?.textContent).toBe('1707');
    await act(async () => {
      objCountBtn.click();
    });
    expect(container.textContent).toContain('Salesforce Objects Explorer');
    expect(container.textContent).toContain('Export CSV');
    expect(container.textContent).toContain('Student__c');
    await act(async () => {
      container.querySelector('button[aria-label="Close dialog"]').click();
    });

    // Clicking Validation Rules count opens Validation Rules modal
    vi.mocked(salesforceService.metadata).mockResolvedValueOnce({
      source: 'LIVE',
      totalSize: 1,
      records: [{ Id: '03d1', ValidationName: 'Lead_Requires_Email', EntityDefinitionId: 'Lead', Active: true, ErrorMessage: 'Enter an email address.' }],
    });
    const valCountBtn = container.querySelector('button[title="View All Validation Rules"]');
    expect(valCountBtn?.textContent).toBe('92');
    await act(async () => {
      valCountBtn.click();
    });
    expect(container.textContent).toContain('Validation Rules');
    expect(container.textContent).toContain('Lead_Requires_Email');
    await act(async () => {
      container.querySelector('button[aria-label="Close dialog"]').click();
    });

    // Upcoming sessions & Leaderboard
    expect(container.textContent).toContain('Upcoming sessions');
    expect(container.textContent).toContain('#30 · Calculated fields');
    expect(container.textContent).toContain('Leaderboard');
    expect(container.textContent).toContain('Sneha Chatterjee');
    expect(container.textContent).toContain('3,860');

    // Interactive Certificate modal opens
    const certBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Certificate & eligibility'),
    );
    await act(async () => {
      certBtn.click();
    });
    expect(container.textContent).toContain('Completion Certificate & Eligibility');
    await act(async () => {
      container.querySelector('button[aria-label="Close dialog"]').click();
    });

    // Clicking All sessions redirects directly to /student/sessions (no modal)
    const allSessionsBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent.trim() === 'All sessions',
    );
    await act(async () => {
      allSessionsBtn.click();
    });
    expect(container.textContent).toContain('Redirected Sessions Tab');
    expect(container.textContent).not.toContain('Batch Sessions ·');

    // Re-render dashboard and verify clicking View all redirects directly to /student/leaderboard (no modal)
    vi.mocked(dashboardService.student).mockResolvedValueOnce({
      student: { studentId: 'STU90001', fullName: 'Aman Singh', batch: { code: 'SRM-CHN-B1' } },
      salesforceConnection: { verified: true, status: 'VERIFIED', statusLabel: 'Verified' },
      salesforceSummary: { connected: true, verified: true, counts: {} },
    });
    await act(async () => {
      root.render(
        <MemoryRouter key="dash-view-all-lb" initialEntries={['/student/dashboard']}>
          <Routes>
            <Route path="/student/dashboard" element={<StudentDashboardPage />} />
            <Route path="/student/sessions" element={<div>Redirected Sessions Tab</div>} />
            <Route path="/student/leaderboard" element={<div>Redirected Leaderboard Tab</div>} />
          </Routes>
        </MemoryRouter>,
      );
    });
    const viewAllLbBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent.trim() === 'View all',
    );
    await act(async () => {
      viewAllLbBtn.click();
    });
    expect(container.textContent).toContain('Redirected Leaderboard Tab');
    expect(container.textContent).not.toContain('Batch Leaderboard ·');

    // Disconnected state preserves OAuth PKCE actions & hides dummy Salesforce/Trailhead numbers
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    vi.mocked(dashboardService.student).mockResolvedValueOnce({
      student: { studentId: 'STU90001', fullName: 'Aarav Sharma', batch: { code: 'SRM-CHN-B1' } },
      salesforceConnection: {
        verified: false,
        status: 'PENDING_VERIFICATION',
        statusLabel: 'Pending Verification',
        message: 'Your Salesforce Sandbox account has not been verified yet. Please connect and verify your Salesforce account to access your Salesforce performance data.',
      },
      salesforceSummary: { connected: false, verified: false, errorCode: 'PENDING_VERIFICATION' },
      trailheadSummary: null,
      practiceOrgRecords: null,
      sandboxActivity: null,
      sessionsSummary: { summary: { totalSessions: 10, completedSessions: 4, attendancePct: 80 }, sessions: [] },
      batchRank: null,
      leaderboardPreview: [],
    });
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/dashboard']}>
          <Routes>
            <Route path="/student/dashboard" element={<StudentDashboardPage />} />
            <Route path="/student/sessions" element={<div>Redirected Sessions Tab</div>} />
            <Route path="/student/leaderboard" element={<div>Redirected Leaderboard Tab</div>} />
          </Routes>
        </MemoryRouter>,
      );
    });
    expect(container.textContent).toContain('Your Salesforce Sandbox account has not been verified yet.');
    expect(container.textContent).toContain('Connect via Salesforce PKCE');
    expect(container.textContent).toContain('Verify Sandbox Identity');
    expect(container.textContent).toContain('80%');
    expect(container.textContent).not.toContain('2,315');
    expect(container.textContent).not.toContain('3,860');
    expect(container.textContent).not.toContain('Placement_Drive__c');
    expect(container.textContent).not.toContain('1707');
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

  it('renders StudentSidebar in PortalLayout with LEARN & ACCOUNT sections and updates active state dynamically across student routes', async () => {
    window.scrollTo = vi.fn();
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'STUDENT';
    mockAuthState.user = {
      id: 'usr-1',
      fullName: 'Aarav Sharma',
      email: 'aarav@srmist.edu.in',
      studentProfile: {
        studentId: 'STU90001',
        batch: { code: 'SRM-CHN-B1', name: 'Batch 1' },
      },
    };

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/dashboard']}>
          <Routes>
            <Route
              path="/student/dashboard"
              element={
                <PortalLayout title="Overview">
                  <div>Dashboard Main Content</div>
                </PortalLayout>
              }
            />
            <Route
              path="/student/performance"
              element={
                <PortalLayout title="Performance">
                  <StudentPerformancePage />
                </PortalLayout>
              }
            />
            <Route
              path="/student/sessions"
              element={
                <PortalLayout title="Sessions">
                  <StudentSessionsPage />
                </PortalLayout>
              }
            />
            <Route
              path="/student/leaderboard"
              element={
                <PortalLayout title="Leaderboard">
                  <StudentLeaderboardPage />
                </PortalLayout>
              }
            />
            <Route
              path="/student/certificate"
              element={
                <PortalLayout title="Certificate">
                  <StudentCertificatePage />
                </PortalLayout>
              }
            />
            <Route
              path="/profile"
              element={
                <PortalLayout title="My Profile">
                  <ProfilePage />
                </PortalLayout>
              }
            />
          </Routes>
        </MemoryRouter>,
      );
    });

    const sidebar = container.querySelector('aside[aria-label="Student Navigation"]');
    expect(sidebar).not.toBeNull();
    expect(sidebar.textContent).toContain('LEARN');
    expect(sidebar.textContent).toContain('ACCOUNT');
    expect(sidebar.textContent).toContain('Dashboard');
    expect(sidebar.textContent).toContain('My Salesforce Data');
    expect(sidebar.textContent).toContain('Performance');
    expect(sidebar.textContent).toContain('Sessions');
    expect(sidebar.textContent).toContain('Leaderboard');
    expect(sidebar.textContent).toContain('Certificate');
    expect(sidebar.textContent).toContain('My Profile');

    expect(sidebar.querySelector('nav a[href="/student/dashboard"]')?.getAttribute('aria-current')).toBe('page');

    // Navigate to Sessions and verify active link updates
    const sessionsLink = sidebar.querySelector('nav a[href="/student/sessions"]');
    await act(async () => {
      sessionsLink.click();
    });
    expect(sidebar.querySelector('nav a[href="/student/sessions"]')?.getAttribute('aria-current')).toBe('page');
    expect(sidebar.querySelector('nav a[href="/student/dashboard"]')?.getAttribute('aria-current')).toBeNull();
    expect(container.textContent).toContain('Sessions attended');
    expect(container.textContent).toContain('Next session');

    // Navigate to Certificate
    const certLink = sidebar.querySelector('nav a[href="/student/certificate"]');
    await act(async () => {
      certLink.click();
    });
    expect(sidebar.querySelector('nav a[href="/student/certificate"]')?.getAttribute('aria-current')).toBe('page');
    expect(container.textContent).toContain('Eligibility criteria');

    // Navigate to My Profile
    const profileLink = sidebar.querySelector('nav a[href="/profile"]');
    await act(async () => {
      profileLink.click();
    });
    expect(sidebar.querySelector('nav a[href="/profile"]')?.getAttribute('aria-current')).toBe('page');
    expect(container.textContent).toContain('Trailhead & Salesforce');
  });

  it('renders MySalesforceData page with 6 stat cards, Practice org, 9 object bars, 8 build progress cards, Open practice org, and Refresh data', async () => {
    const origOpen = window.open;
    const openSpy = vi.fn();
    window.open = openSpy;

    vi.mocked(dashboardService.student).mockResolvedValueOnce({
      student: {
        studentId: 'STU90001',
        fullName: 'Aarav Sharma',
        salesforceUsername: 'aarav.sharma.tbiz@cc-practice.org',
        salesforceUserId: '005DVB5TKK5VG78YBG',
        assignedSandbox: {
          id: 'sbx-1',
          name: 'Practice Org',
          orgId: '00DHZHZQQJHTJUHCW1',
          instanceUrl: 'https://cc-practice.my.salesforce.com',
        },
        verificationStatus: 'VERIFIED',
      },
      salesforceConnection: {
        verified: true,
        status: 'VERIFIED',
        statusLabel: 'Verified',
        orgId: '00DHZHZQQJHTJUHCW1',
        salesforceUsername: 'aarav.sharma.tbiz@cc-practice.org',
        salesforceUserId: '005DVB5TKK5VG78YBG',
        instanceUrl: 'https://cc-practice.my.salesforce.com',
      },
      salesforceSummary: {
        connected: true,
        verified: true,
        source: 'CACHE',
        syncedAt: new Date(Date.now() - 3600_000).toISOString(),
        counts: { customObjects: 6, flows: 4, permissionSets: 3, customTabs: 5 },
      },
    });
    mockQueryRecords.mockImplementation(async (apiName) => {
      if (apiName === 'Lead') return { total: 36 };
      if (apiName === 'Account') return { total: 12 };
      if (apiName === 'Contact') return { total: 24 };
      if (apiName === 'Opportunity') return { total: 10 };
      if (apiName === 'Case') return { total: 16 };
      if (apiName === 'Campaign') return { total: 4 };
      if (apiName === 'Placement_Drive__c') return { total: 10 };
      if (apiName === 'Alumni_Contact__c') return { total: 12 };
      if (apiName === 'Training_Feedback__c') return { total: 27 };
      return { total: 0 };
    });
    mockSalesforceSync.mockResolvedValueOnce({
      source: 'LIVE',
      syncStatus: 'SUCCESS',
      syncedAt: new Date().toISOString(),
      counts: { flows: 5, permissionSets: 4 },
    });

    try {
      await act(async () => {
        root.render(
          <MemoryRouter initialEntries={['/student/salesforce-data']}>
            <MySalesforceData />
          </MemoryRouter>,
        );
      });

      expect(container.textContent).toContain('My Salesforce data');
      expect(container.textContent).toContain('Everything you have built in your Trailhead-aligned practice org');
      expect(container.textContent).toContain('Open practice org');
      expect(container.textContent).toContain('Refresh data');

      // 6 statistics cards
      expect(container.textContent).toContain('Leads');
      expect(container.textContent).toContain('Accounts');
      expect(container.textContent).toContain('Contacts');
      expect(container.textContent).toContain('Opportunities');
      expect(container.textContent).toContain('Cases');
      expect(container.textContent).toContain('Custom objects');
      expect(container.textContent).toContain('49');

      // Practice org card
      expect(container.textContent).toContain('Practice org');
      expect(container.textContent).toContain('Verified');
      expect(container.textContent).toContain('aarav.sharma.tbiz@cc-practice.org');
      expect(container.textContent).toContain('00DHZHZQQJHTJUHCW1');
      expect(container.textContent).toContain('005DVB5TKK5VG78YBG');

      // Records by object (including custom API names)
      expect(container.textContent).toContain('Records by object');
      expect(container.textContent).toContain('Placement_Drive__c');
      expect(container.textContent).toContain('Alumni_Contact__c');
      expect(container.textContent).toContain('Training_Feedback__c');

      // Org build progress (8 cards)
      expect(container.textContent).toContain('Org build progress');
      expect(container.textContent).toContain('Custom objects & fields');
      expect(container.textContent).toContain('Flows & automations');
      expect(container.textContent).toContain('Permission sets');
      expect(container.textContent).toContain('Reports');
      expect(container.textContent).toContain('Sales process & Path');
      expect(container.textContent).toContain('Data Cloud segments');
      expect(container.textContent).toContain('Dashboards');
      expect(container.textContent).toContain('Agentforce agents');

      // Open practice org opens connected instanceUrl in new tab
      const openBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Open practice org'),
      );
      await act(async () => {
        openBtn.click();
      });
      expect(openSpy).toHaveBeenCalledWith('https://cc-practice.my.salesforce.com', '_blank', 'noopener,noreferrer');

      // Refresh data calls salesforceService.sync
      const refreshBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Refresh data'),
      );
      await act(async () => {
        refreshBtn.click();
      });
      expect(mockSalesforceSync).toHaveBeenCalled();
    } finally {
      window.open = origOpen;
    }
  });

  it('renders StudentPerformance with dynamic metrics, batch comparisons, 90-day heatmap, Trailhead badges, and error/retry flow', async () => {
    const samplePerf = {
      student: {
        id: 'stu-1',
        fullName: 'Aarav Sharma',
        firstName: 'Aarav',
        batchCode: 'SRM-CHN-B1',
        trailblazerUsername: 'aaravsharma545',
      },
      sandboxLogins: {
        total: 46,
        last7Days: 0,
        last30Days: 9,
        currentStreakDays: 0,
        lastLoginAt: '2026-12-01T10:00:00Z',
        weekly: [
          { weekStart: '2026-09-21', label: '21 Sep', logins: 0 },
          { weekStart: '2026-09-28', label: '28 Sep', logins: 3 },
          { weekStart: '2026-10-05', label: '5 Oct', logins: 7 },
        ],
        heatmap90Days: Array.from({ length: 90 }, (_, idx) => {
          const dt = new Date(Date.UTC(2026, 8, 10 + idx));
          return {
            date: dt.toISOString().slice(0, 10),
            label: `${dt.getUTCDate()} Nov 2026`,
            count: idx === 89 ? 3 : idx % 5 === 0 ? 1 : 0,
          };
        }),
      },
      trailhead: {
        configured: true,
        username: 'aaravsharma545',
        status: 'CONNECTED',
        points: 3365,
        badgesCount: 6,
        trailsCount: 2,
        superbadgesCount: 0,
        rankTitle: 'Explorer',
        recentBadges: [
          { id: 'b-1', name: 'Reports & Dashboards for Lightning', earnedAt: '2026-11-26T00:00:00Z', earnedLabel: '26 Nov 2026', points: 120 },
          { id: 'b-2', name: 'Data Security', earnedAt: '2026-11-22T00:00:00Z', earnedLabel: '22 Nov 2026', points: 130 },
        ],
      },
      batchComparison: {
        batchCode: 'SRM-CHN-B1',
        batchSize: 42,
        batchRank: 30,
        trailheadPoints: { student: 3365, batchAvg: 3862 },
        sandboxLogins30d: { student: 9, batchAvg: 15 },
        attendancePct: { student: 80, batchAvg: 86 },
      },
      pointsTrend: [
        { weekStart: '2026-09-21', label: '21 Sep', studentPoints: 0, batchAvgPoints: 0 },
        { weekStart: '2026-11-16', label: '16 Nov', studentPoints: 2100, batchAvgPoints: 2600 },
        { weekStart: '2026-11-30', label: '30 Nov', studentPoints: 3365, batchAvgPoints: 3862 },
      ],
      quizzes: { avgScorePct: null, modulesAssessed: null },
      generatedAt: '2026-12-08T10:00:00Z',
    };

    // 1. Error then retry flow
    mockStudentPerformance.mockRejectedValueOnce(new Error('Performance API offline'));
    mockStudentPerformance.mockResolvedValue(samplePerf);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <StudentPerformancePage />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Unable to load Performance');
    expect(container.textContent).toContain('Performance API offline');

    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry'),
    );
    await act(async () => {
      retryBtn.click();
    });

    expect(container.textContent).toContain('My performance');
    expect(container.textContent).toContain('Total Sandbox logins');
    expect(container.textContent).toContain('46');
    expect(container.textContent).toContain('0d');
    expect(container.textContent).toContain('#30');
    expect(container.textContent).toContain('Weekly Sandbox logins');
    expect(container.textContent).toContain('You vs batch average');
    expect(container.textContent).toContain('Green means you are ahead of the batch average.');
    expect(container.textContent).toContain('Sandbox login heatmap');
    expect(container.textContent).toContain('None');
    expect(container.textContent).toContain('Many');
    expect(container.textContent).toContain('Trailhead points trend');
    expect(container.textContent).toContain('Batch average');
    expect(container.textContent).toContain('Recent Trailhead badges');
    expect(container.textContent).toContain('@aaravsharma545');
    expect(container.textContent).toContain('Reports & Dashboards for Lightning');
    expect(container.textContent).toContain('+120');
  });

  it('renders StudentSessions with 4 stats cards, next/last sessions, 4 listing tabs, and interactive resources modal', async () => {
    const sampleSessions = {
      student: {
        id: 'stu-1',
        fullName: 'Aarav Sharma',
        batchCode: 'SRM-CHN-B1',
        scheduleLabel: 'Morning (7–9 AM)',
        trainerName: 'Karthik Raman',
      },
      stats: {
        attendedCount: 22,
        missedCount: 5,
        lateCount: 0,
        markedCount: 27,
        attendancePct: 81,
        meetsCertificateRequirement: true,
        upcomingCount: 19,
        completedCount: 28,
        totalSyllabusSessions: 45,
      },
      nextSession: {
        id: 'sess-29',
        sessionNumber: 29,
        title: 'Connecting & shaping data',
        moduleCode: 'M6',
        moduleName: 'Module 6 · Data Analytics & Visualization',
        scheduledDate: '2026-12-09',
        dayNumber: '9',
        monthLabel: 'DEC',
        dayOfWeek: 'Wed',
        timeRange: '7:00 AM–9:00 AM',
        mode: 'On-campus',
        trainerName: 'Karthik Raman',
        status: 'UPCOMING',
        attendanceStatus: 'Not marked',
        resources: {
          readings: [{ id: 'r1', title: 'Shaping Data Study Guide', type: 'readings', duration: '12 min read', summary: 'Data prep notes.' }],
          videos: [{ id: 'v1', title: 'Session #29 Walkthrough', type: 'videos', duration: '42 min', summary: 'Demo video.' }],
          assignments: [{ id: 'a1', title: 'Hands-on Lab #29', type: 'assignments', duration: 'Due next session', summary: 'Sandbox exercise.' }],
        },
      },
      lastSession: {
        id: 'sess-28',
        sessionNumber: 28,
        title: 'Activation to Sales Cloud',
        moduleCode: 'M5',
        moduleName: 'Module 5 · Data Cloud — Enterprise Data & BI',
        scheduledDate: '2026-12-08',
        dayNumber: '8',
        monthLabel: 'DEC',
        dayOfWeek: 'Tue',
        timeRange: '7:00 AM–9:00 AM',
        mode: 'On-campus',
        trainerName: 'Karthik Raman',
        status: 'COMPLETED',
        attendanceStatus: 'Not marked',
        resources: { readings: [], videos: [], assignments: [] },
      },
      upcoming: Array.from({ length: 19 }, (_, idx) => ({
        id: `sess-${29 + idx}`,
        sessionNumber: 29 + idx,
        title: idx === 0 ? 'Connecting & shaping data' : idx === 1 ? 'Calculated fields' : `Session Topic ${idx + 1}`,
        moduleCode: idx < 6 ? 'M6' : 'M7',
        moduleName: idx < 6 ? 'Module 6 · Data Analytics & Visualization' : 'Module 7 · Agentforce',
        scheduledDate: `2026-12-${String(9 + idx).padStart(2, '0')}`,
        dayNumber: String(9 + idx),
        monthLabel: 'DEC',
        dayOfWeek: 'Wed',
        timeRange: '7:00 AM–9:00 AM',
        mode: 'On-campus',
        trainerName: 'Karthik Raman',
        status: 'UPCOMING',
        attendanceStatus: 'Not marked',
        resources: {
          readings: [{ id: `r-${idx}`, title: 'Reading Guide', type: 'readings', duration: '10 min', summary: 'Guide summary' }],
          videos: [],
          assignments: [],
        },
      })),
      completed: [
        {
          id: 'sess-28',
          sessionNumber: 28,
          title: 'Activation to Sales Cloud',
          moduleCode: 'M5',
          moduleName: 'Module 5 · Data Cloud — Enterprise Data & BI',
          scheduledDate: '2026-12-08',
          dayNumber: '8',
          monthLabel: 'DEC',
          dayOfWeek: 'Tue',
          timeRange: '7:00 AM–9:00 AM',
          trainerName: 'Karthik Raman',
          status: 'COMPLETED',
          attendanceStatus: 'Not marked',
          resources: { readings: [], videos: [], assignments: [] },
        },
      ],
      attendanceHistory: [
        {
          id: 'sess-27',
          sessionNumber: 27,
          title: 'Calculated insights & segments',
          moduleCode: 'M5',
          dayNumber: '7',
          monthLabel: 'DEC',
          dayOfWeek: 'Mon',
          fullDateLabel: 'Mon, 7 Dec 2026',
          trainerName: 'Karthik Raman',
          attendanceStatus: 'Absent',
        },
      ],
      curriculum: [
        {
          moduleCode: 'M1',
          moduleName: 'Module 1 · Salesforce Platform Foundations',
          subtitle: 'Platform architecture & CRM fundamentals · Salesforce Certified Associate',
          totalSessions: 4,
          completedSessions: 4,
          upcomingSessions: 0,
          hours: 8,
          attendedCount: 4,
          markedCount: 4,
          state: 'completed',
          sessions: [],
        },
        {
          moduleCode: 'M6',
          moduleName: 'Module 6 · Data Analytics & Visualization',
          subtitle: 'Dashboards, calculations, data storytelling · Tableau Desktop Specialist',
          totalSessions: 5,
          completedSessions: 0,
          upcomingSessions: 5,
          hours: 10,
          attendedCount: 0,
          markedCount: 0,
          state: 'active',
          sessions: [],
        },
      ],
    };

    mockStudentSessions.mockResolvedValue(sampleSessions);

    await act(async () => {
      root.render(
        <MemoryRouter>
          <StudentSessionsPage />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Sessions');
    expect(container.textContent).toContain('SRM-CHN-B1 · Morning (7–9 AM) · Trainer Karthik Raman');
    expect(container.textContent).toContain('Sessions attended');
    expect(container.textContent).toContain('22');
    expect(container.textContent).toContain('5 missed · 0 late');
    expect(container.textContent).toContain('81%');
    expect(container.textContent).toContain('Meets 80%+ certificate requirement');
    expect(container.textContent).toContain('Next session');
    expect(container.textContent).toContain('Connecting & shaping data');
    expect(container.textContent).toContain('Last session');
    expect(container.textContent).toContain('Activation to Sales Cloud');
    expect(container.textContent).toContain('Upcoming (19)');
    expect(container.textContent).toContain('Showing 1–10 of 19 upcoming sessions');
    expect(container.textContent).toContain('#29 · Connecting & shaping data');
    expect(container.textContent).toContain('#38 · Session Topic 10');
    expect(container.textContent).not.toContain('#39 · Session Topic 11');

    const nextUpcomingBtn = container.querySelector('button[aria-label="Next upcoming sessions page"]');
    expect(nextUpcomingBtn).not.toBeNull();
    await act(async () => {
      nextUpcomingBtn.click();
    });
    expect(container.textContent).toContain('Showing 11–19 of 19 upcoming sessions');
    expect(container.textContent).toContain('#39 · Session Topic 11');
    expect(container.textContent).not.toContain('#29 · Connecting & shaping data');

    // Click Readings button on Next session to open resources modal
    const readingsBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.trim() === 'Readings',
    );
    await act(async () => {
      readingsBtn.click();
    });
    expect(container.textContent).toContain('Shaping Data Study Guide');

    // Switch resource tab inside modal to Videos
    const videosTab = Array.from(document.querySelectorAll('[role="dialog"] button')).find((b) =>
      b.textContent.trim() === 'Videos',
    );
    await act(async () => {
      videosTab.click();
    });
    expect(container.textContent).toContain('Session #29 Walkthrough');

    // Close modal and switch main listing tab to Attendance history
    const closeModalBtn = document.querySelector('button[aria-label="Close session resources"]');
    await act(async () => {
      closeModalBtn.click();
    });
    // Switch to Completed tab and verify rendered session row
    const compTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Completed (1)'),
    );
    await act(async () => {
      compTabBtn.click();
    });
    expect(container.textContent).toContain('#28 · Activation to Sales Cloud');

    // Switch main listing tab to Attendance history
    const attTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Attendance history (1)'),
    );
    await act(async () => {
      attTabBtn.click();
    });
    expect(container.textContent).toContain('Mon, 7 Dec 2026');
    expect(container.textContent).toContain('#27 · Calculated insights & segments');

    // Switch to Curriculum tab
    const curTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.trim() === 'Curriculum',
    );
    await act(async () => {
      curTabBtn.click();
    });
    expect(container.textContent).toContain('Module 1 · Salesforce Platform Foundations');
    expect(container.textContent).toContain('4/4 sessions · 8 hrs · attended 4/4');
    expect(container.textContent).toContain('Module 6 · Data Analytics & Visualization');
    expect(container.textContent).toContain('0/5 sessions · 10 hrs');

    // Verify Completed and Attendance history tabs paginate 10 records at a time when >10 exist
    const paginatedSessions = {
      ...sampleSessions,
      completed: Array.from({ length: 12 }, (_, idx) => ({
        id: `comp-${idx + 1}`,
        sessionNumber: 28 - idx,
        title: `Completed Session ${28 - idx}`,
        moduleCode: 'M5',
        dayNumber: String(8 - (idx % 7)),
        monthLabel: 'DEC',
        dayOfWeek: 'Tue',
        timeRange: '7:00 AM–9:00 AM',
        trainerName: 'Karthik Raman',
        status: 'COMPLETED',
        attendanceStatus: 'Present',
        resources: { readings: [], videos: [], assignments: [] },
      })),
      attendanceHistory: Array.from({ length: 13 }, (_, idx) => ({
        id: `att-${idx + 1}`,
        sessionNumber: 27 - idx,
        title: `Attendance Session ${27 - idx}`,
        moduleCode: 'M5',
        dayNumber: String(7 - (idx % 6)),
        monthLabel: 'DEC',
        dayOfWeek: 'Mon',
        fullDateLabel: `Mon, ${7 + idx} Nov 2026`,
        trainerName: 'Karthik Raman',
        attendanceStatus: idx % 2 === 0 ? 'Present' : 'Absent',
      })),
    };
    mockStudentSessions.mockResolvedValue(paginatedSessions);

    await act(async () => {
      root.render(
        <MemoryRouter key="sessions-paginated-tabs">
          <StudentSessionsPage />
        </MemoryRouter>,
      );
    });

    const comp12Btn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Completed (12)'),
    );
    await act(async () => {
      comp12Btn.click();
    });
    expect(container.textContent).toContain('Showing 1–10 of 12 completed sessions');
    expect(container.textContent).toContain('#28 · Completed Session 28');
    expect(container.textContent).not.toContain('#17 · Completed Session 17');

    const nextCompBtn = container.querySelector('button[aria-label="Next completed sessions page"]');
    await act(async () => {
      nextCompBtn.click();
    });
    expect(container.textContent).toContain('Showing 11–12 of 12 completed sessions');
    expect(container.textContent).toContain('#17 · Completed Session 17');

    const att13Btn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Attendance history (13)'),
    );
    await act(async () => {
      att13Btn.click();
    });
    expect(container.textContent).toContain('Showing 1–10 of 13 attendance records');
    expect(container.textContent).toContain('#27 · Attendance Session 27');
    expect(container.textContent).not.toContain('#15 · Attendance Session 15');

    const nextAttBtn = container.querySelector('button[aria-label="Next attendance records page"]');
    await act(async () => {
      nextAttBtn.click();
    });
    expect(container.textContent).toContain('Showing 11–13 of 13 attendance records');
    expect(container.textContent).toContain('#15 · Attendance Session 15');
  });

  it('renders StudentLeaderboard with 4 categories, batch/college scope, podium, dynamic columns, search, pagination, CSV export, and retry', async () => {
    const sampleEntries = Array.from({ length: 18 }, (_, i) => ({
      studentId: `stu-${i + 1}`,
      studentCode: `STU${String(i + 1).padStart(3, '0')}`,
      fullName:
        i === 0
          ? 'Rohan Kumar'
          : i === 1
          ? 'Aditya Naidu'
          : i === 2
          ? 'Harsh Pandey'
          : i === 17
          ? 'Aarav Sharma'
          : `Learner ${i + 1}`,
      initials: i === 0 ? 'RK' : i === 1 ? 'AN' : i === 2 ? 'HP' : i === 17 ? 'AS' : `L${i + 1}`,
      collegeName: 'Chennai Campus',
      batchCode: 'SRM-CHN-B1',
      isCurrentUser: i === 17,
      attendancePct: i < 3 ? 100 : Math.max(70, 96 - i),
      totalSessions: 27,
      sessionsAttended: i < 3 ? 27 : 24,
      sandboxLogins30d: 35 - i,
      totalSandboxLogins: 50 - i,
      lastSandboxLoginAt: '2026-12-09T10:00:00Z',
      trailheadPoints: i === 1 ? 3200 : i === 0 ? 3035 : 2900 - i * 20,
      trailheadRank: i < 10 ? 'Explorer' : 'Hiker',
      badgesCount: i === 0 ? 30 : 28 - i,
      superbadgesCount: i === 0 ? 2 : 0,
    }));

    mockStudentLeaderboard.mockRejectedValueOnce(new Error('Leaderboard service offline'));
    mockStudentLeaderboard.mockImplementation(async ({ scope = 'batch' } = {}) => ({
      scope,
      category: 'attendance',
      totalRanked: scope === 'college' ? 64 : 18,
      entries: sampleEntries,
    }));

    await act(async () => {
      root.render(
        <MemoryRouter>
          <StudentLeaderboardPage />
        </MemoryRouter>,
      );
    });

    // Error & Retry state
    expect(container.textContent).toContain('Unable to load Leaderboard');
    expect(container.textContent).toContain('Leaderboard service offline');
    const retryBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Retry'),
    );
    await act(async () => {
      retryBtn.click();
    });

    expect(container.textContent).toContain('Leaderboard');
    expect(container.textContent).toContain('You are ranked #18 of 18 on attendance % (79%).');
    expect(container.textContent).toContain('Rohan Kumar');
    expect(container.textContent).toContain('Aditya Naidu');
    expect(container.textContent).toContain('Harsh Pandey');
    expect(container.textContent).toContain('Showing 1–15 of 18');

    // Pagination page 2 shows remaining 3 rows (16–18)
    const page2Btn = Array.from(container.querySelectorAll('button')).find((b) => b.textContent.trim() === '2');
    await act(async () => {
      page2Btn.click();
    });
    expect(container.textContent).toContain('Showing 16–18 of 18');
    expect(container.textContent).toContain('Aarav Sharma');

    // Switch category tab to Trailhead points and verify dynamic columns + re-sort
    const pointsTab = Array.from(container.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent.includes('Trailhead points'),
    );
    await act(async () => {
      pointsTab.click();
    });
    expect(container.textContent).toContain('Trailhead rank');
    expect(container.textContent).toContain('Showing 1–15 of 18');

    // Switch scope to My college
    const collegeTab = Array.from(container.querySelectorAll('[role="tab"]')).find((b) =>
      b.textContent.includes('My college'),
    );
    await act(async () => {
      collegeTab.click();
    });
    expect(mockStudentLeaderboard).toHaveBeenLastCalledWith({ scope: 'college', category: 'points' });

    // Filter learner search
    const searchInput = container.querySelector('input[placeholder="Find a learner..."]');
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(searchInput, 'Aditya');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container.textContent).toContain('Showing 1–1 of 1');

    // CSV export creates downloadable blob cleanly
    const origCreateUrl = URL.createObjectURL;
    const origRevokeUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-csv');
    URL.revokeObjectURL = vi.fn();
    try {
      const exportBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Export CSV'),
      );
      await act(async () => {
        exportBtn.click();
      });
      expect(container.textContent).toContain('Exported 1 learner to CSV.');
    } finally {
      URL.createObjectURL = origCreateUrl;
      URL.revokeObjectURL = origRevokeUrl;
    }
  });

  it('connects rkashyap83 via Trailblazer URL in ProfilePage and renders full TrailheadProfile sections safely', async () => {
    const connectedPayload = {
      connected: true,
      verificationStatus: 'CONNECTED',
      syncStatus: 'SYNCED',
      syncSource: 'AUTHORIZED_IMPORT',
      syncMessage: 'Synchronized from authorized Trailhead export.',
      student: { id: 'stu-1', fullName: 'Rohit Kashyap', batchCode: 'COEP-89', collegeName: 'HIMT' },
      profile: {
        id: 'prof-1',
        trailblazerUsername: 'rkashyap83',
        profileUrl: 'https://www.salesforce.com/trailblazer/rkashyap83',
        profileImageUrl: null,
        currentRank: 'Adventurer',
        agentblazerStatus: 'Champion',
        totalPoints: 12450,
        totalBadges: 16,
        totalSuperbadges: 1,
        totalTrailsCompleted: 3,
        certificationCount: 2,
        communityStats: {
          questionsAsked: 4,
          questionsAnswered: null,
          bestAnswers: 2,
          followers: 15,
          following: 22,
          groupsCount: 3,
          stampsCount: 5,
        },
        lastSyncedAt: '2026-12-10T10:00:00Z',
      },
      rankProgress: {
        currentRank: 'Adventurer',
        nextRank: 'Mountaineer',
        pointsToNextRank: 5550,
        progressPct: 38,
        nextTierMinPoints: 18000,
      },
      badges: [
        {
          id: 'b-1',
          badgeName: 'Apex Specialist',
          badgeCategory: 'SUPERBADGES',
          badgeDescription: 'Build robust Apex triggers and asynchronous classes.',
          pointsAwarded: 2000,
          earnedAt: '2026-12-01T00:00:00Z',
          skills: ['Apex', 'Async Apex'],
          isSuperbadge: true,
          sourceUrl: 'https://trailhead.salesforce.com/superbadges/apex',
        },
        {
          id: 'b-2',
          badgeName: 'Data Modeling',
          badgeCategory: 'MODULES',
          badgeDescription: 'Create custom objects and relationships.',
          pointsAwarded: 500,
          earnedAt: '2026-11-20T00:00:00Z',
          skills: ['Data Modeling'],
          isSuperbadge: false,
        },
      ],
      superbadges: [
        {
          id: 'b-1',
          badgeName: 'Apex Specialist',
          badgeCategory: 'SUPERBADGES',
          earnedAt: '2026-12-01T00:00:00Z',
          skills: ['Apex', 'Async Apex'],
          isSuperbadge: true,
        },
      ],
      certifications: [
        {
          id: 'c-1',
          certificationName: 'Salesforce Platform Developer I',
          certificationCategory: 'Developer',
          earnedAt: '2026-10-15T00:00:00Z',
          verificationUrl: 'https://trailhead.salesforce.com/credentials',
          certificationStatus: null,
          statusAuthorized: false,
        },
        {
          id: 'c-2',
          certificationName: 'Salesforce Administrator',
          certificationCategory: 'Administrator',
          earnedAt: '2026-08-10T00:00:00Z',
          certificationStatus: 'Active',
          statusAuthorized: true,
        },
      ],
      skills: [
        { id: 's-1', skillName: 'Apex Development', skillCategory: 'Platform Dev', proficiency: 85, relatedBadgesCount: 6, relatedTrailsCount: 2 },
      ],
      syncLogs: [{ id: 'log-1', pointsDelta: 500, newBadgesCount: 1, newCertsCount: 0 }],
    };

    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'STUDENT';
    mockAuthState.user = {
      id: 'usr-1',
      fullName: 'Rohit Kashyap',
      email: 'rohit@himt.edu',
      trailblazerUsername: '',
      studentProfile: {
        studentId: 'STU001',
        salesforceUsername: 'rohit@cc.org',
        college: { name: 'HIMT' },
        batch: { code: 'COEP-89', name: 'Batch890' },
      },
    };
    mockTrailheadProfile.mockResolvedValueOnce({ connected: false });
    mockUpdateTrailhead.mockResolvedValueOnce({ ok: true, trailblazerUsername: 'rkashyap83' });
    mockTrailheadConnect.mockResolvedValueOnce(connectedPayload);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/profile']}>
          <ProfilePage />
        </MemoryRouter>,
      );
    });

    const tbInput = container.querySelector('#trailblazer-username');
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setter.call(tbInput, 'https://www.salesforce.com/trailblazer/rkashyap83');
      tbInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const saveBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Save Trailhead username'),
    );
    await act(async () => {
      saveBtn.closest('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(mockUpdateTrailhead).toHaveBeenCalledWith('rkashyap83');
    expect(mockTrailheadConnect).toHaveBeenCalledWith('https://www.salesforce.com/trailblazer/rkashyap83');
    expect(container.textContent).toContain('https://www.salesforce.com/trailblazer/rkashyap83');
    expect(container.textContent).toContain('Sync Trailhead Data');

    // Render full TrailheadProfile dashboard module directly
    await act(async () => {
      root.render(
        <MemoryRouter>
          <TrailheadProfile initialData={connectedPayload} />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).not.toContain('View Trailhead Profile');
    expect(container.textContent).not.toContain('Trailhead Points');
    expect(container.textContent).not.toContain('Verified points total');
    expect(container.textContent).toContain('Trailblazer Rank');
    expect(container.textContent).toContain('Certifications');
    expect(container.textContent).toContain('Trails Completed');
    expect(container.textContent).not.toContain('Trailblazer Rank & Progress');
    expect(container.textContent).toContain('Mountaineer');
    expect(container.textContent).toContain('5,550');
    expect(container.textContent).toContain('Apex Specialist');
    expect(container.textContent).toContain('Data Modeling');
    expect(container.textContent).toContain('Salesforce Platform Developer I');
    expect(container.textContent).toContain('Status private');
    expect(container.textContent).toContain('Salesforce Administrator');
    expect(container.textContent).not.toContain('Skills & Learning Progress');
    // TrailheadCommunity section is commented out
    expect(container.textContent).not.toContain('Trailblazer Community & Agentblazer Details');

    // Filter badges by Search and open badge detail modal on click
    const badgeSearch = container.querySelector('input[placeholder="Search badges..."]');
    await act(async () => {
      setter.call(badgeSearch, 'Modeling');
      badgeSearch.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const modelingCard = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Data Modeling'),
    );
    expect(modelingCard).toBeTruthy();
    await act(async () => {
      modelingCard.click();
    });
    expect(container.textContent).toContain('Create custom objects and relationships.');
  });

  it('renders StudentCertificatePage across locked/eligible/issued states, downloads PDF, and verifies public certificate links', async () => {
    // 1. Default IN_PROGRESS locked preview
    await act(async () => {
      root.render(
        <MemoryRouter>
          <StudentCertificatePage key="locked" />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Completion Certificate');
    expect(container.textContent).toContain('In progress');
    expect(container.textContent).toContain('3 / 4');
    expect(container.textContent).toContain('Minimum 80% attendance');
    expect(container.textContent).toContain('Download locked');
    expect(container.textContent).toContain('Locked until issued');

    // 2. ISSUED certificate unlocks Download PDF, Print Certificate, QR code, and Share controls
    mockCertOverview.mockResolvedValueOnce({
      student: {
        id: 'stu-1',
        studentCode: 'SRM251000',
        fullName: 'Aarav Sharma',
        collegeName: 'SRM Chennai',
        batchCode: 'SRM-CHN-B1',
        programmeName: 'Salesforce Training Programme',
      },
      attendance: { attendancePct: 86, requiredPct: 80, met: true },
      training: { totalSessions: 45, completedSessions: 45, remainingSessions: 0, completionPercentage: 100 },
      trailhead: { connected: true, username: 'rkashyap83', badgesCount: 113, progressPct: 100 },
      eligibility: {
        status: 'ELIGIBLE',
        allMandatoryMet: true,
        metCount: 4,
        totalCount: 4,
        remainingCount: 0,
        requirements: [
          {
            requirementId: 'r1',
            requirementName: 'Minimum 80% attendance',
            isMandatory: true,
            currentLabel: '86%',
            requiredLabel: '80%+',
            completionPercentage: 100,
            status: 'MET',
          },
        ],
      },
      certificate: {
        certificateId: 'CCC-2026-SRM251000',
        certificateStatus: 'ISSUED',
        eligibilityStatus: 'ELIGIBLE',
        isUnlocked: true,
        canRequest: false,
        canDownload: true,
        issueDate: '2026-12-14T10:00:00Z',
        verificationUrl: 'http://localhost:5173/verify-certificate/CCC-2026-SRM251000',
      },
      template: { templateName: 'Default', config: {} },
    });
    mockCertDownloadBlob.mockResolvedValueOnce(new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' }));

    await act(async () => {
      root.render(
        <MemoryRouter>
          <StudentCertificatePage key="issued" />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Issued');
    expect(container.textContent).toContain('4 / 4');
    expect(container.textContent).toContain('Download PDF');
    expect(container.textContent).toContain('Print Certificate');
    expect(container.querySelector('svg[aria-label="Certificate verification QR code"]')).toBeTruthy();

    const origCreateUrl = URL.createObjectURL;
    const origRevokeUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-pdf');
    URL.revokeObjectURL = vi.fn();
    try {
      const dlBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Download PDF'),
      );
      await act(async () => {
        dlBtn.click();
      });
      expect(mockCertDownloadBlob).toHaveBeenCalled();
    } finally {
      URL.createObjectURL = origCreateUrl;
      URL.revokeObjectURL = origRevokeUrl;
    }

    // 3. Public CertificateVerificationPage renders Verified status
    mockCertVerifyPublic.mockResolvedValueOnce({
      valid: true,
      status: 'ISSUED',
      certificateId: 'CCC-2026-SRM251000',
      studentName: 'Aarav Sharma',
      programmeName: 'Salesforce Training Programme',
      institutionName: 'CloudCentric Academy',
      issueDate: '2026-12-14T10:00:00Z',
      message: 'Verified authentic credential issued by CloudCentric Academy.',
    });

    await act(async () => {
      root.render(
        <MemoryRouter key="verify" initialEntries={['/verify-certificate/CCC-2026-SRM251000']}>
          <Routes>
            <Route path="/verify-certificate/:certificateId" element={<CertificateVerificationPage />} />
          </Routes>
        </MemoryRouter>,
      );
    });

    expect(mockCertVerifyPublic).toHaveBeenCalledWith('CCC-2026-SRM251000');
    expect(container.textContent).toContain('Valid Certificate');
    expect(container.textContent).toContain('Aarav Sharma');
    expect(container.textContent).toContain('CloudCentric Academy');
  });

  it('RecentTrailheadBadges paginates 10 badges per page and avoids duplicating Earned label', async () => {
    const badges = Array.from({ length: 15 }, (_, idx) => ({
      id: `badge-${idx + 1}`,
      name: `Trailhead Badge ${idx + 1}`,
      earnedLabel: idx === 0 ? 'Earned date unavailable' : `${15 - idx} Nov 2026`,
      points: idx === 0 ? null : 100 + idx,
    }));

    await act(async () => {
      root.render(
        <MemoryRouter key="recent-badges-pagination">
          <RecentTrailheadBadges
            trailhead={{
              configured: true,
              status: 'OK',
              username: 'rkashyap83',
              recentBadges: badges,
            }}
          />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Showing 1–10 of 15 badges');
    expect(container.textContent).toContain('Trailhead Badge 1');
    expect(container.textContent).toContain('Trailhead Badge 10');
    expect(container.textContent).not.toContain('Trailhead Badge 11');
    expect(container.textContent).toContain('Earned date unavailable');
    expect(container.textContent).not.toContain('Earned Earned date unavailable');
    expect(container.textContent).toContain('Earned 14 Nov 2026');

    const nextBtn = container.querySelector('button[aria-label="Next badges page"]');
    expect(nextBtn).not.toBeNull();
    await act(async () => {
      nextBtn.click();
    });

    expect(container.textContent).toContain('Showing 11–15 of 15 badges');
    expect(container.textContent).toContain('Trailhead Badge 11');
    expect(container.textContent).toContain('Trailhead Badge 15');
    expect(container.textContent).not.toContain('Trailhead Badge 10');

    const prevBtn = container.querySelector('button[aria-label="Previous badges page"]');
    expect(prevBtn).not.toBeNull();
    await act(async () => {
      prevBtn.click();
    });

    expect(container.textContent).toContain('Showing 1–10 of 15 badges');
    expect(container.textContent).toContain('Trailhead Badge 1');
  });

  it('SearchableSelect renders native select for <=5 options and searchable dropdown for >5 options, including RecordsExplorerPage', async () => {
    const onSelectSmall = vi.fn();
    await act(async () => {
      root.render(
        <SearchableSelect
          key="small-select"
          value="a"
          onChange={onSelectSmall}
          aria-label="Small list"
          options={[
            { value: 'a', label: 'Alpha' },
            { value: 'b', label: 'Beta' },
            { value: 'c', label: 'Gamma' },
            { value: 'd', label: 'Delta' },
            { value: 'e', label: 'Epsilon' },
          ]}
        />,
      );
    });
    expect(container.querySelector('select[aria-label="Small list"]')).not.toBeNull();
    expect(container.querySelector('[data-searchable-select-open]')).toBeNull();

    const manyObjs = [
      { name: 'Account', label: 'Account', custom: false, queryable: true },
      { name: 'Contact', label: 'Contact', custom: false, queryable: true },
      { name: 'Lead', label: 'Lead', custom: false, queryable: true },
      { name: 'Opportunity', label: 'Opportunity', custom: false, queryable: true },
      { name: 'Case', label: 'Case', custom: false, queryable: true },
      { name: 'Campaign', label: 'Campaign', custom: false, queryable: true },
    ];
    vi.mocked(salesforceService.listObjects).mockResolvedValueOnce({ objects: manyObjs });
    mockQueryRecords.mockResolvedValue({
      object: { name: 'Account', label: 'Account' },
      total: 1,
      records: [{ Id: '001', Name: 'Acme Corp' }],
      columns: [{ name: 'Id', label: 'Id' }, { name: 'Name', label: 'Name' }],
    });

    await act(async () => {
      root.render(
        <MemoryRouter key="records-searchable-select">
          <RecordsExplorerPage />
        </MemoryRouter>,
      );
    });

    // Order has 2 options so it remains a standard <select>; Salesforce Object (>5 options) becomes searchable
    expect(container.querySelectorAll('select').length).toBe(1);
    const triggerBtn = container.querySelector('button[aria-haspopup="listbox"]');
    expect(triggerBtn).not.toBeNull();

    await act(async () => {
      triggerBtn.click();
    });

    const searchInput = container.querySelector('input[placeholder="Search Salesforce object..."]');
    expect(searchInput).not.toBeNull();

    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setter.call(searchInput, 'zzznomatch');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(container.textContent).toContain('No matching options');

    await act(async () => {
      setter.call(searchInput, 'Lead');
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const options = Array.from(container.querySelectorAll('[role="option"]'));
    expect(options.length).toBe(1);
    expect(options[0].textContent).toContain('Lead (Lead)');

    await act(async () => {
      options[0].click();
    });
    expect(container.querySelector('button[aria-haspopup="listbox"]').textContent).toContain('Lead (Lead)');
  });

  it('renders CloudCentric Academy Homepage with all sections, interactive module tabs, FAQ accordion, and validated InquiryForm', async () => {
    mockPublicInquirySubmit.mockReset();

    await act(async () => {
      root.render(
        <MemoryRouter key="academy-home" initialEntries={['/']}>
          <Home />
        </MemoryRouter>,
      );
    });

    // Core sections & headings
    expect(container.textContent).toContain('CloudCentric Infotech · Enterprise Tech & AI Academy');
    expect(container.textContent).toContain('Where Industry Meets Academia');
    expect(container.textContent).toContain('Deployment-Ready');
    expect(container.textContent).toContain('Explore Programs');
    expect(container.textContent).toContain('B.Tech, MCA, MBA & Graduates');
    expect(container.textContent).toContain('Multi-Tech Consulting Faculty');
    expect(container.textContent).toContain('Certified Enterprise Practitioners');
    expect(container.textContent).toContain('60+');
    expect(container.textContent).toContain('90 Hours');
    expect(container.textContent).toContain('80%+ Policy');
    expect(container.textContent).toContain('Private Academy Portal Included for Every Cohort');
    expect(container.textContent).toContain('The CloudCentric Approach');
    expect(container.textContent).toContain('Learn by building, not by watching');
    expect(container.textContent).toContain('Delivery Models');
    expect(container.textContent).toContain('Two ways to partner & learn');
    expect(container.textContent).toContain('Multi-Platform Depth');
    expect(container.textContent).toContain('Enterprise platforms. One career launchpad.');
    const platformCards = Array.from(container.querySelectorAll('#platforms [data-platform-card]'));
    expect(platformCards).toHaveLength(6);
    expect(platformCards.map((c) => c.getAttribute('data-platform-card'))).toEqual([
      'salesforce',
      'agentforce-ai',
      'servicenow',
      'mulesoft',
      'sap',
      'tableau',
    ]);
    platformCards.forEach((card) => {
      expect(card.querySelector('h3')).not.toBeNull();
      expect(card.querySelectorAll('li')).toHaveLength(4);
    });
    expect(container.textContent).toContain('Career Pathways');
    expect(container.textContent).toContain('Choose your track');
    expect(container.textContent).toContain('Salesforce Admin & CRM');
    expect(container.textContent).toContain('ServiceNow & Business Analysis');
    expect(container.textContent).toContain('Structured Roadmap');
    expect(container.textContent).toContain('From basics to a live project');
    expect(container.textContent).toContain('Included for Enrolled Campuses');
    expect(container.textContent).toContain('Private Academy Portal for Students & College Managers');
    expect(container.textContent).toContain('Quality & Rigour');
    expect(container.textContent).toContain('80%+ Attendance Verified Completion Certificates');
    expect(container.textContent).toContain('Bring industry-led training to your campus.');
    expect(container.textContent).toContain('Guided Portal Demo');
    expect(container.textContent).toContain('Common questions answered');
    expect(container.textContent).toContain('Will campus sessions clash with university timetables?');
    expect(container.textContent).toContain('Talk to Our Academy Team');
    expect(container.textContent).toContain('Direct Academy Desk');
    expect(container.textContent).toContain('Leadership Contact');
    expect(container.textContent).toContain('Partner Credentials');
    expect(container.textContent).toContain('Enrolled Students & Coordinators');
    expect(container.textContent).toContain('Sign in to the Academy Portal');
    expect(container.textContent).toContain('Send Us an Inquiry');
    expect(container.textContent).toContain('Salesforce Summit Partner');
    expect(container.textContent).toContain('60+ Certified Consultants');
    expect(container.textContent).toContain('Pradip Kr. Shukla');
    expect(container.textContent).toContain('Book Campus Demo');
    expect(container.textContent).toContain('Back to top ↑');

    // Interactive module tab switching & inline expandable detail drawer
    expect(container.textContent).toContain('Foundations & Core CRM');
    const drawerToggleBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('View All 9 Modules'),
    );
    await act(async () => {
      drawerToggleBtn.click();
    });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(container.textContent).toContain('Hide All 9 Modules');
    expect(container.textContent).toContain('Salesforce Platform Foundations');
    expect(container.textContent).toContain('Capstone Project (Declarative)');

    const industrialTab = Array.from(container.querySelectorAll('button[role="tab"]')).find((b) =>
      b.textContent.includes('Industrial & Multi-Tech Track'),
    );
    await act(async () => {
      industrialTab.click();
    });
    expect(container.textContent).toContain('Enterprise Development & Customization');
    expect(container.textContent).toContain('Enterprise Apex Architecture');

    // FAQ native details/summary accordion
    const faqSummaries = Array.from(container.querySelectorAll('#faq summary'));
    expect(faqSummaries.length).toBe(5);
    const q2Summary = faqSummaries.find((s) =>
      s.textContent.includes('Do students need prior coding experience?'),
    );
    await act(async () => {
      q2Summary.click();
    });
    expect(container.textContent).toContain('No prior coding background is required');

    // Choose Your Track displays 6 separate specialization cards including dedicated SAP Integration
    const trackCards = Array.from(container.querySelectorAll('#tracks [data-track-card]'));
    expect(trackCards).toHaveLength(6);
    expect(trackCards.map((c) => c.getAttribute('data-track-card'))).toEqual([
      'track-salesforce',
      'track-agentforce',
      'track-data-tableau',
      'track-mulesoft',
      'track-sap',
      'track-servicenow',
    ]);

    // Clicking the SAP Integration card pre-selects SAP Integration in InquiryForm
    const sapTrackTile = container.querySelector('button[data-prefill-track="SAP Integration"]');
    await act(async () => {
      sapTrackTile.click();
    });
    expect(container.querySelector('input[name="preferredTrack"]').value).toBe('SAP Integration');

    // Clicking another Track tile updates Preferred Technology Track in InquiryForm
    const aiTrackTile = container.querySelector('button[data-prefill-track="Agentforce / AI Engineering"]');
    await act(async () => {
      aiTrackTile.click();
    });
    expect(container.querySelector('input[name="preferredTrack"]').value).toBe('Agentforce / AI Engineering');

    // InquiryForm validation blocks empty submission
    const form = container.querySelector('#contact form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Full Name is required');
    expect(mockPublicInquirySubmit).not.toHaveBeenCalled();

    // Fill valid inquiry and verify API failure shows error (no fake success)
    const inputSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const fillInput = (id, val) => {
      const el = container.querySelector(`#${id}`);
      inputSetter.call(el, val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    await act(async () => {
      fillInput('inquiry-fullName', 'Dr. Sneha Kulkarni');
      fillInput('inquiry-email', 'sneha@coep.ac.in');
      fillInput('inquiry-phone', '+91 9823012345');
      fillInput('inquiry-organization', 'COEP Technological University');
    });

    mockPublicInquirySubmit.mockRejectedValueOnce(new Error('Network unavailable'));
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Network unavailable');
    expect(container.textContent).not.toContain('Thank you! Your inquiry has been received');

    // Successful inquiry submission displays mailto + copy action buttons
    mockPublicInquirySubmit.mockResolvedValueOnce({
      ok: true,
      inquiryId: 'inq-99',
      message: 'Thank you! Your inquiry has been received by the CloudCentric Academy team.',
    });
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(mockPublicInquirySubmit).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('Thank you! Your inquiry has been received');
    expect(container.querySelector('a[href^="mailto:academy@cccinfotech.com"]')).not.toBeNull();
    expect(container.textContent).toContain('Copy Inquiry Details');
  });

  it('displays saved homepage inquiries on AdminDashboardPage and Admin InquiriesPage with detail modal', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'SUPER_ADMIN';
    mockAuthState.user = { id: 'admin-1', fullName: 'Portal Admin', role: { code: 'SUPER_ADMIN' } };

    const sampleInquiry = {
      id: 'inq-101',
      fullName: 'Dr. Sneha Kulkarni',
      email: 'sneha@coep.ac.in',
      phone: '+91 9823012345',
      organization: 'COEP Technological University',
      city: 'Pan-India',
      inquiryType: 'University / College Partnership',
      preferredTrack: 'Multi-Tech Campus Partnership',
      message: '150 B.Tech students for August semester',
      ipAddress: '122.176.158.93',
      submissionStatus: 'RECEIVED',
      submittedAt: '2026-12-15T07:15:00.000Z',
      createdAt: '2026-12-15T07:15:00.000Z',
    };

    mockAdminDashboard.mockResolvedValueOnce({
      totals: {
        totalColleges: 4,
        totalStudents: 180,
        activeStudents: 170,
        inactiveStudents: 10,
        totalTrainers: 8,
        totalCoordinators: 4,
        totalSandboxes: 6,
        activeSandboxes: 6,
        totalInquiries: 1,
        failedLoginCount: 0,
      },
      studentsByCollege: [],
      studentsByBatch: [],
      studentsBySandbox: [],
      recentLoginActivity: [],
      failedLoginAttempts: [],
      recentInquiries: [sampleInquiry],
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/dashboard']}>
          <AdminDashboardPage />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Inquiries (1)');
    expect(container.textContent).toContain('Recent Academy Inquiries');
    expect(container.textContent).toContain('Dr. Sneha Kulkarni');
    expect(container.textContent).toContain('COEP Technological University');
    expect(container.textContent).toContain('122.176.158.93');
    expect(container.textContent).toContain('RECEIVED');

    mockInquiriesList.mockResolvedValueOnce({
      items: [sampleInquiry],
      total: 1,
      page: 1,
      pages: 1,
      limit: 10,
    });
    mockInquiriesGetSecurity.mockResolvedValueOnce({
      ipPreventionEnabled: true,
      restrictionMinutes: 30,
      maxSubmissionsPerIp: 1,
      emailPreventionEnabled: true,
      captchaEnabled: false,
      trustedIps: ['203.0.113.99'],
      trustedProxies: ['10.0.0.0/8'],
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/inquiries']}>
          <ConfirmProvider>
            <InquiriesPage />
          </ConfirmProvider>
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Website Inquiries');
    expect(container.textContent).toContain('Inquiries (1)');
    expect(container.textContent).toContain('Inquiry Security Settings');
    expect(container.textContent).toContain('122.176.158.93');

    const viewBtn = container.querySelector('button[aria-label="View inquiry from Dr. Sneha Kulkarni"]');
    await act(async () => {
      viewBtn.click();
    });
    expect(container.textContent).toContain('Inquiry from Dr. Sneha Kulkarni');
    expect(container.textContent).toContain('Captured IP Address');

    const closeBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.trim() === 'Close',
    );
    await act(async () => {
      closeBtn?.click();
    });

    const securityTabBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Inquiry Security Settings'),
    );
    await act(async () => {
      securityTabBtn.click();
    });

    expect(container.textContent).toContain('Enable IP-based duplicate prevention');
    expect(container.textContent).toContain('Restriction time interval (minutes)');
    expect(container.textContent).toContain('Trusted IP addresses');

    mockInquiriesUpdateSecurity.mockResolvedValueOnce({
      ipPreventionEnabled: true,
      restrictionMinutes: 30,
      maxSubmissionsPerIp: 1,
      emailPreventionEnabled: true,
      captchaEnabled: true,
      trustedIps: ['203.0.113.99'],
      trustedProxies: ['10.0.0.0/8'],
    });
    const saveSecBtn = Array.from(container.querySelectorAll('button[type="submit"]')).find((b) =>
      b.textContent.includes('Save Security Settings'),
    );
    await act(async () => {
      saveSecBtn.click();
    });
    expect(mockInquiriesUpdateSecurity).toHaveBeenCalledTimes(1);
  });

  it('renders CoordinatorSidebar with OVERVIEW, MY COLLEGE, INSIGHTS links, active highlights, RBAC isolation, and CoordinatorDashboard overview UI', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'COLLEGE_COORDINATOR';
    mockAuthState.user = {
      id: 'coord-u1',
      fullName: 'Dr. Priya',
      role: { code: 'COLLEGE_COORDINATOR' },
    };

    const overviewPayload = {
      overview: {
        coordinator: { id: 'coord-1', fullName: 'Dr. Priya' },
        college: { id: 'col-1', name: 'SRM Institute of Science & Technology — Chennai Campus', code: 'SRM-CHN' },
        batchCount: 3,
        totals: {
          totalStudents: 126,
          activeStudents: 123,
          syncedToSalesforce: 117,
          weeklyActiveStudents: 108,
          weeklyActivePct: 88,
          monthlyActiveStudents: 123,
          monthlyActivePct: 100,
          avgAttendancePct: 88,
          sessionsAttended: 94,
          sessionsDelivered: 135,
        },
      },
      studentActivity: {
        dailyActiveStudents: [
          { date: '2 Nov', activeStudents: 88 },
          { date: '6 Nov', activeStudents: 80 },
        ],
        weeklyActiveStudents: [
          { week: '7 Oct', logins: 40 },
          { week: '21 Oct', logins: 82 },
        ],
      },
      leaderboard: [
        { rank: 1, id: 's1', fullName: 'Divya Agarwal', initials: 'DA', batchCode: 'SRM-CHN-B1', trailheadRank: 'Explorer', totalPoints: 5815 },
      ],
      trailhead: {
        totalPoints: 329925,
        totalBadges: 2620,
        totalTrailsCompleted: 321,
        totalSuperbadges: 20,
        rankDistribution: [
          { rank: 'Hiker', count: 74, color: '#CBD5E1' },
          { rank: 'Explorer', count: 49, color: '#1E82FF' },
        ],
      },
      batches: [
        {
          id: 'b-1',
          code: 'SRM-CHN-B1',
          name: 'SRM-CHN-B1',
          schedule: 'Morning (7–9 AM)',
          trainerName: 'Karthik Raman',
          studentsCount: 42,
          completedSessions: 45,
          totalSessions: 45,
          progressPct: 100,
          weeklyActivePct: 88,
          attendancePct: 86,
        },
      ],
      upcomingSessions: [
        {
          id: 'sess-1',
          dayNumber: '1',
          monthLabel: 'DEC',
          title: 'Data storytelling',
          moduleCode: 'M6',
          dayOfWeek: 'Tue',
          timeRange: '4:00 PM–6:00 PM',
          trainerName: 'Neha Verma',
          batchId: 'b-1',
          batchCode: 'SRM-CHN-B1',
          status: 'Live now',
        },
      ],
      studentsAttention: [
        {
          id: 'stu-2',
          fullName: 'Siddharth Joshi',
          initials: 'SJ',
          batchCode: 'SRM-CHN-B3',
          reason: 'No Sandbox login for 26 days',
        },
      ],
      curriculumProgress: [
        { code: 'M1', title: 'Platform Foundations', label: 'M1 · Platform Foundations', completed: 12, total: 12, pct: 100, status: 'COMPLETED' },
        { code: 'M4', title: 'Business Analysis', label: 'M4 · Business Analysis', completed: 11, total: 15, pct: 73, status: 'IN_PROGRESS' },
      ],
    };

    mockCoordinatorOverview.mockResolvedValueOnce(overviewPayload);

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/coordinator/dashboard']}>
          <Routes>
            <Route
              path="/coordinator/dashboard"
              element={
                <PortalLayout title="Coordinator Dashboard">
                  <CoordinatorDashboardPage />
                </PortalLayout>
              }
            />
          </Routes>
        </MemoryRouter>,
      );
    });

    const sidebar = container.querySelector('aside[aria-label="Coordinator Navigation"]');
    expect(sidebar).not.toBeNull();
    expect(sidebar.textContent).toContain('OVERVIEW');
    expect(sidebar.textContent).toContain('MY COLLEGE');
    expect(sidebar.textContent).toContain('INSIGHTS');
    expect(sidebar.textContent).toContain('Dashboard');
    expect(sidebar.textContent).toContain('Students');
    expect(sidebar.textContent).toContain('Sessions');
    expect(sidebar.textContent).toContain('Leaderboard');
    expect(sidebar.textContent).toContain('Trailhead Tracking');
    expect(sidebar.textContent).toContain('Reports');
    expect(sidebar.textContent).not.toContain('My Salesforce Data');
    expect(sidebar.textContent).not.toContain('Settings & RBAC');

    const activeDashboardLink = sidebar.querySelector('nav a[href="/coordinator/dashboard"]');
    expect(activeDashboardLink.getAttribute('aria-current')).toBe('page');
    expect(activeDashboardLink.className).toContain('bg-[#E7F1FF]');

    // Coordinator Dashboard right-side body sections
    expect(container.textContent).toContain('Welcome, Dr. Priya');
    expect(container.textContent).toContain('126');
    expect(container.textContent).toContain('Daily active students');
    expect(container.textContent).toContain('Weekly active students');
    expect(container.textContent).toContain('Divya Agarwal');
    expect(container.textContent).toContain('Trailhead tracking');
    expect(container.textContent).toMatch(/3,?29,?925/);
    expect(container.textContent).toContain('SRM-CHN-B1');
    expect(container.textContent).toContain('Data storytelling');
    expect(container.textContent).toContain('Live now');
    expect(container.textContent).toContain('Students needs attention');
    expect(container.textContent).toContain('Siddharth Joshi');
    expect(container.textContent).toContain('M1 · Platform Foundations');
    expect(container.textContent).toContain('M4 · Business Analysis');

    // RBAC blocks Admin/Student routes for Coordinator
    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/colleges']}>
          <Routes>
            <Route
              path="/admin/colleges"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN', 'ADMIN']} title="Colleges">
                  <div>Secret Admin Colleges</div>
                </ProtectedRoute>
              }
            />
            <Route path="/coordinator/dashboard" element={<div>Coordinator Home Redirect</div>} />
          </Routes>
        </MemoryRouter>,
      );
    });
    expect(container.textContent).not.toContain('Secret Admin Colleges');
    expect(container.textContent).toContain('Coordinator Home Redirect');
  });

  it('renders Coordinator Students Management UI with stats cards, filters, table, pagination, and interactive modals', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'COLLEGE_COORDINATOR';
    mockAuthState.user = {
      id: 'coord-u1',
      fullName: 'Dr. Priya',
      role: { code: 'COLLEGE_COORDINATOR' },
    };

    const sampleRows = Array.from({ length: 12 }, (_, idx) => ({
      id: `stu-${idx + 1}`,
      studentId: `STU10${idx + 1}`,
      fullName: idx === 0 ? 'Aarav Sharma' : `Learner ${idx + 1}`,
      initials: idx === 0 ? 'AS' : `L${idx + 1}`,
      email: idx === 0 ? 'aarav.sharma@srmist.edu.in' : `learner${idx + 1}@srmist.edu.in`,
      mobileNumber: '+91 9876543210',
      batchId: 'b-1',
      batchCode: 'SRM-CHN-B1',
      programmeName: idx % 2 === 0 ? 'MBA' : 'B.Tech',
      salesforceCertified: idx === 1,
      trailheadPoints: 2315 + idx * 10,
      trailheadBadges: 20,
      trailheadRank: 'Hiker',
      sandboxLogins30d: 16 + idx,
      attendancePct: 81 + (idx % 10),
      lastSandboxLoginRelative: '2 days ago',
      certificateDownloaded: idx === 3,
      salesforceUsername: `stu${idx + 1}@cc-practice.org`,
      sandboxName: 'SRM Sandbox',
      trailblazerUsername: 'aaravsharma',
    }));

    mockCoordinatorStudentsList.mockResolvedValue({
      college: { id: 'col-1', name: 'SRM Institute of Science & Technology', code: 'SRM' },
      statistics: {
        totalStudents: 126,
        activeStudents: 124,
        weeklyActive: 115,
        weeklyActivePct: 93,
        avgAttendancePct: 89,
        totalSessionsDelivered: 57,
        certificateDownloaded: 55,
        certificateDownloadedPct: 44,
        salesforceCertified: 46,
        salesforceCertifiedPct: 37,
      },
      filters: {
        batches: [{ id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1', courseId: 'c-1' }],
        programmes: ['BCA', 'MCA', 'B.Tech', 'MBA'],
      },
      items: sampleRows,
      pagination: { total: 126, page: 1, limit: 12, pages: 11, startIndex: 1, endIndex: 12 },
    });

    mockCoordinatorStudentsFilters.mockResolvedValue({
      batches: [{ id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1', courseId: 'c-1' }],
      programmes: ['BCA', 'MCA', 'B.Tech', 'MBA'],
      courses: [{ id: 'c-1', code: 'B.Tech', name: 'B.Tech CSE' }],
      trainers: [{ id: 't-1', fullName: 'Karthik Raman' }],
      sandboxes: [{ id: 'sb-1', name: 'SRM Sandbox', orgId: '00D1' }],
    });

    mockCoordinatorStudentsGetOne.mockResolvedValue({
      ...sampleRows[0],
      summary: sampleRows[0],
      loginHistory: [],
      trailheadCertifications: [],
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/coordinator/students']}>
          <ConfirmProvider>
            <Routes>
              <Route path="/coordinator/students" element={<CoordinatorStudentsPage />} />
              <Route path="/coordinator/students/:studentId" element={<div>Navigated Student Details View</div>} />
            </Routes>
          </ConfirmProvider>
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('Students');
    expect(container.textContent).toContain('Students of SRM Institute of Science & Technology');
    expect(container.textContent).toContain('Sync all with Salesforce');
    expect(container.textContent).toContain('Import CSV');
    expect(container.textContent).toContain('Add student');
    expect(container.textContent).toContain('126');
    expect(container.textContent).toContain('115');
    expect(container.textContent).toContain('89%');
    expect(container.textContent).toContain('55');
    expect(container.textContent).toContain('46');
    expect(container.textContent).toContain('Aarav Sharma');
    expect(container.textContent).toContain('aarav.sharma@srmist.edu.in');
    expect(container.textContent).toContain('Showing 1–12 of 126');

    // Clicking Add student button opens Add Student modal
    const addBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Add student'),
    );
    await act(async () => {
      addBtn.click();
    });
    expect(container.textContent).toContain('Register a new student in your college');
    const closeAddBtn = container.querySelector('button[aria-label="Close modal"]');
    await act(async () => {
      closeAddBtn.click();
    });

    // Inline action icons column renders View, Sync, Edit, Lock buttons
    expect(container.querySelector('button[aria-label="View Aarav Sharma"]')).not.toBeNull();
    const syncRowBtn = container.querySelector('button[aria-label="Sync Aarav Sharma with Salesforce"]');
    const editRowBtn = container.querySelector('button[aria-label="Edit Aarav Sharma"]');
    const lockRowBtn = container.querySelector('button[aria-label="Lock Aarav Sharma"]');
    expect(syncRowBtn).not.toBeNull();
    expect(editRowBtn).not.toBeNull();
    expect(lockRowBtn).not.toBeNull();

    mockCoordinatorStudentsSync.mockResolvedValueOnce({
      syncedCount: 1,
      failedCount: 0,
      skippedCount: 0,
      results: [{ studentId: 'stu-1', fullName: 'Aarav Sharma', status: 'SYNCED', message: 'Synced Trailhead & Salesforce status.' }],
    });
    await act(async () => {
      syncRowBtn.click();
    });
    expect(mockCoordinatorStudentsSync).toHaveBeenCalledWith({ studentIds: ['stu-1'] });

    // Clicking Edit row button opens Edit Student modal
    await act(async () => {
      editRowBtn.click();
    });
    expect(container.textContent).toContain('Edit Student');
    await act(async () => {
      container.querySelector('button[aria-label="Close modal"]').click();
    });

    // Clicking a student row navigates to the dedicated Student Details page route
    const firstRow = container.querySelector('tbody tr');
    await act(async () => {
      firstRow.click();
    });
    expect(container.textContent).toContain('Navigated Student Details View');
  });

  it('renders Coordinator StudentDetailsPage with profile header, cert toggles, 6 stats cards, charts, practice org, metadata, and attendance', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'COLLEGE_COORDINATOR';

    mockStudentDetailsProfile.mockResolvedValue({
      student: {
        id: 'stu-1',
        studentId: 'SRM251000',
        fullName: 'Aarav Sharma',
        initials: 'AS',
        email: 'aarav.sharma@srmist.edu.in',
        mobileNumber: '+91 9372836630',
        status: 'ACTIVE',
        salesforceSynced: true,
        college: { id: 'col-1', name: 'SRM Institute of Science & Technology — Chennai Campus' },
        batch: { id: 'b-1', code: 'SRM-CHN-B1', schedule: 'Morning (7–9 AM)' },
        trainerName: 'Karthik Raman',
        programmeName: 'MBA',
        salesforceUsername: 'aarav.sharma.tbiz@cc-practice.org',
        trailblazerUsername: 'aaravsharma545',
        trailheadProfileUrl: 'https://www.salesforce.com/trailblazer/aaravsharma545',
      },
      certificationStatus: {
        salesforceCertified: false,
        verifiedViaSalesforce: false,
        certificationCount: 0,
        manualOverride: null,
      },
      certificateDownloadStatus: {
        certificateDownloaded: false,
        certificateStatus: 'IN_PROGRESS',
        manualOverride: null,
      },
    });
    mockStudentDetailsStats.mockResolvedValue({
      trailheadPoints: 3330,
      trailheadRank: 'Explorer',
      totalBadges: 26,
      totalTrailsCompleted: 3,
      totalSuperbadges: 0,
      sandboxLogins30d: 15,
      sandboxLoginsTotal: 46,
      lastSandboxLoginRelative: '5 days ago',
      attendancePct: 80,
      presentCount: 34,
      lateCount: 1,
      absentCount: 9,
      avgQuizScorePct: 73,
      assessedModulesCount: 8,
      salesforceRecordsTotal: 147,
      leadsCount: 33,
    });
    mockStudentDetailsTrailhead.mockResolvedValue({ totalPoints: 3330, totalBadges: 26 });
    mockStudentDetailsSandboxActivity.mockResolvedValue({
      totalLast30Days: 15,
      dailySeries: [{ date: '2 Nov', isoDate: '2026-11-02', logins: 2 }],
    });
    mockStudentDetailsTrailheadTrend.mockResolvedValue({
      studentFirstName: 'Aarav',
      hasHistoricalData: true,
      series: [{ date: '13 Oct', studentPoints: 1800, batchAvgPoints: 2100 }],
    });
    mockStudentDetailsSfRecords.mockResolvedValue({
      connected: true,
      practiceOrg: { orgName: 'SRM Sandbox', orgId: '00D1', salesforceUsername: 'aarav.sharma.tbiz@cc-practice.org', salesforceUserId: '0051' },
      lastSyncedAt: new Date().toISOString(),
      items: [
        { label: 'Leads', apiName: 'Lead', color: '#1A8CFF', count: 39 },
        { label: 'Placement Drive', apiName: 'Placement_Drive__c', showApiName: true, color: '#D97706', count: 6 },
      ],
    });
    mockStudentDetailsSfMetadata.mockImplementation((_id, moduleKey) => {
      if (moduleKey) {
        return Promise.resolve({
          moduleDetail: {
            moduleKey,
            title: 'Validation Rules',
            records: [{ ValidationName: 'Require_Email', SobjectType: 'Lead' }],
          },
        });
      }
      return Promise.resolve({
        connected: true,
        lastSyncedRelative: '10 min ago',
        categories: [
          { num: 1, name: 'All Object List', description: 'REST · Describe Global (sobjects)', moduleKey: 'objects:all', count: 136 },
          { num: 4, name: 'All Validation Rules', description: 'Tooling · ValidationRule', moduleKey: 'validation-rules', count: 3 },
        ],
      });
    });
    mockStudentDetailsAttendance.mockResolvedValue({
      records: [
        { sessionNumber: 44, title: 'Capstone build & mentoring', moduleCode: 'M9', dateLabel: 'Thu, 26 Nov 2026', trainerName: 'Karthik Raman', attendance: 'Present' },
      ],
      totalRecords: 12,
      showingAll: false,
    });
    mockStudentDetailsUpdateCert.mockResolvedValue({ certified: true, updatedByName: 'Dr. Priya', updatedAt: new Date().toISOString() });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/coordinator/students/stu-1']}>
          <Routes>
            <Route path="/coordinator/students/:studentId" element={<CoordinatorStudentDetailsPage />} />
            <Route path="/coordinator/students" element={<div>Students List Destination</div>} />
          </Routes>
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('Aarav Sharma');
    expect(container.textContent).toContain('Back to All students');
    expect(container.textContent).toContain('Sync with Salesforce');
    expect(container.textContent).toContain('Salesforce Certified');
    expect(container.textContent).toContain('Certificate Downloaded');
    expect(container.textContent).toContain('3,330');
    expect(container.textContent).toContain('73%');
    expect(container.textContent).toContain('Salesforce Sandbox login activity');
    expect(container.textContent).toContain('Trailhead points trend');
    expect(container.textContent).toContain('My Salesforce practice org');
    expect(container.textContent).toContain('Placement_Drive__c');
    expect(container.textContent).toContain('Salesforce org metadata');
    expect(container.textContent).toContain('All Validation Rules');
    expect(container.textContent).toContain('#44 · Capstone build & mentoring');

    // Toggle Salesforce certification switch
    const certSwitch = container.querySelector('button[aria-label="Toggle Salesforce Certified status"]');
    await act(async () => {
      certSwitch.click();
    });
    expect(mockStudentDetailsUpdateCert).toHaveBeenCalledWith('stu-1', true);

    // Click metadata count opens cached metadata modal
    const ruleBtn = container.querySelector('button[title="Inspect All Validation Rules"]');
    await act(async () => {
      ruleBtn.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(container.textContent).toContain('Require_Email');
  });

  it('renders CoordinatorSessionsPage with 4 summary cards, batch/status/module/date filters, sessions table, pagination, detail & edit modals', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'COLLEGE_COORDINATOR';

    const sampleSessions = Array.from({ length: 12 }, (_, idx) => ({
      id: `b-1:${idx + 16}`,
      batchId: 'b-1',
      batchCode: idx % 2 === 0 ? 'SRM-CHN-B3' : 'SRM-CHN-B2',
      sessionNumber: idx + 16,
      title: idx === 0 ? 'Quotes & products' : `Session Topic ${idx + 16}`,
      moduleCode: 'M3',
      moduleName: 'Sales Cloud',
      moduleLabel: 'M3 · Sales Cloud',
      scheduledDate: '2026-12-07',
      dateLabel: 'Mon, 7 Dec 2026',
      timeRange: idx % 2 === 0 ? '7:00 AM – 9:00 AM' : '4:00 PM – 6:00 PM',
      trainerName: idx % 2 === 0 ? 'Arjun Mehta' : 'Neha Verma',
      status: 'UPCOMING',
      attendancePct: null,
    }));

    mockCoordinatorSessionsList.mockResolvedValue({
      college: { id: 'col-1', name: 'SRM Institute' },
      summary: {
        todayCount: 3,
        next7DaysCount: 10,
        totalSessions: 135,
        completedSessions: 90,
        deliveredPct: 67,
        avgAttendancePct: 88,
      },
      filters: {
        batches: [
          { id: 'b-1', code: 'SRM-CHN-B3', name: 'Batch 3' },
          { id: 'b-2', code: 'SRM-CHN-B2', name: 'Batch 2' },
        ],
        modules: [{ code: 'M3', name: 'Sales Cloud', label: 'M3 · Sales Cloud' }],
      },
      items: sampleSessions,
      pagination: { total: 45, page: 1, limit: 12, pages: 4, startIndex: 1, endIndex: 12 },
    });

    mockCoordinatorSessionsDetail.mockResolvedValue({
      session: sampleSessions[0],
      roster: [
        { studentId: 'stu-1', regNo: 'SRM001', fullName: 'Aarav Sharma', email: 'a@srm.edu', attendanceStatus: 'Present' },
      ],
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/coordinator/sessions']}>
          <CoordinatorSessionsPage />
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('Sessions');
    expect(container.textContent).toContain('Upcoming and past sessions with attendance for your college');
    expect(container.textContent).toContain('3');
    expect(container.textContent).toContain('10');
    expect(container.textContent).toContain('90');
    expect(container.textContent).toContain('of 135 planned (67%)');
    expect(container.textContent).toContain('88%');
    expect(container.textContent).toContain('#16 · Quotes & products');
    expect(container.textContent).toContain('Arjun Mehta');
    expect(container.textContent).toContain('Showing 1–12 of 45');

    // View session details opens SessionDetailModal
    const viewBtn = container.querySelector('button[aria-label="View session #16 Quotes & products"]');
    await act(async () => {
      viewBtn.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(container.textContent).toContain('Student Attendance Roster (1)');
    await act(async () => {
      container.querySelector('button[aria-label="Close session details"]').click();
    });

    // Edit session opens EditSessionModal
    const editBtn = container.querySelector('button[aria-label="Edit session #16 Quotes & products"]');
    await act(async () => {
      editBtn.click();
    });
    expect(container.textContent).toContain('Edit Session #16');
  });

  it('renders CoordinatorLeaderboardPage with 4 category tabs, podium cards, batch filter, 15/page table, and search', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'COLLEGE_COORDINATOR';

    const items = Array.from({ length: 15 }, (_, idx) => ({
      rank: idx + 1,
      studentId: `stu-${idx + 1}`,
      fullName: idx === 0 ? 'Ananya Nair' : idx === 1 ? 'Pooja Patel' : idx === 2 ? 'Sneha Chatterjee' : `Learner ${idx + 1}`,
      initials: idx === 0 ? 'AN' : idx === 1 ? 'PP' : idx === 2 ? 'SC' : `L${idx + 1}`,
      email: `learner${idx + 1}@srmist.edu.in`,
      batchCode: 'SRM-CHN-B1',
      trailheadRank: idx < 8 ? 'Explorer' : 'Hiker',
      trailheadPoints: 5850 - idx * 60,
      badgesCount: 53 - idx,
      attendancePct: 100,
      sandboxLogins30d: 18,
      scoreLabel: idx === 0 ? '5,850' : idx === 1 ? '5,790' : '5,715',
    }));

    mockCoordinatorLeaderboardGet.mockResolvedValue({
      college: { id: 'col-1', name: 'SRM Institute' },
      category: 'attendance',
      filters: {
        batches: [{ id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1' }],
      },
      topThree: items.slice(0, 3),
      items,
      pagination: { total: 123, page: 1, limit: 15, pages: 9, startIndex: 1, endIndex: 15 },
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/coordinator/leaderboard']}>
          <CoordinatorLeaderboardPage />
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('Leaderboard');
    expect(container.textContent).toContain('Attendance %');
    expect(container.textContent).toContain('Sandbox logins (30d)');
    expect(container.textContent).toContain('Trailhead points');
    expect(container.textContent).toContain('Badges');
    expect(container.textContent).toContain('1ST');
    expect(container.textContent).toContain('2ND');
    expect(container.textContent).toContain('3RD');
    expect(container.textContent).toContain('Ananya Nair');
    expect(container.textContent).toContain('Pooja Patel');
    expect(container.textContent).toContain('Sneha Chatterjee');
    expect(container.textContent).toContain('Showing 1–15 of 123');

    // Switch category tab triggers new fetch
    const pointsTab = Array.from(container.querySelectorAll('button[role="tab"]')).find((b) =>
      b.textContent.includes('Trailhead points'),
    );
    await act(async () => {
      pointsTab.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(mockCoordinatorLeaderboardGet).toHaveBeenLastCalledWith(
      expect.objectContaining({ category: 'points', page: 1, limit: 15 }),
    );
  });

  it('renders CoordinatorTrailheadPage with 4 KPI cards, weekly bar chart, rank donut, profiles table, and Refresh from Salesforce', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'COLLEGE_COORDINATOR';

    const rows = Array.from({ length: 12 }, (_, idx) => ({
      id: `stu-${idx + 1}`,
      studentId: `REG-${idx + 1}`,
      fullName: idx === 0 ? 'Aarav Sharma' : `Learner ${idx + 1}`,
      initials: idx === 0 ? 'AS' : `L${idx + 1}`,
      email: `learner${idx + 1}@srmist.edu.in`,
      batchCode: 'SRM-CHN-B1',
      trailblazerUsername: idx === 0 ? 'aaravsharma426' : `user${idx + 1}`,
      profileUrl: idx === 0 ? 'https://www.salesforce.com/trailblazer/aaravsharma426' : `https://www.salesforce.com/trailblazer/user${idx + 1}`,
      rank: idx < 6 ? 'Explorer' : 'Hiker',
      totalPoints: 3210 + idx * 50,
      totalBadges: 26,
      totalTrailsCompleted: 3,
      totalSuperbadges: 0,
      sevenDayGain: 395,
    }));

    mockCoordinatorTrailheadGet.mockResolvedValue({
      college: { id: 'col-1', name: 'SRM Institute' },
      summary: {
        totalPoints: 344845,
        avgPoints: 2781,
        totalBadges: 2829,
        totalTrailsCompleted: 350,
        totalSuperbadges: 25,
        linkedProfilesCount: 124,
        totalStudentsCount: 124,
        lastSyncedAt: new Date().toISOString(),
      },
      weeklyPoints: [
        { weekLabel: '27 Nov', points: 54000 },
        { weekLabel: '4 Dec', points: 59000 },
      ],
      rankDistribution: [
        { rank: 'Hiker', count: 67, pct: 54, color: '#CBD5E1' },
        { rank: 'Explorer', count: 57, pct: 46, color: '#1E88E5' },
      ],
      totalRankedStudents: 124,
      filters: {
        batches: [{ id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1' }],
        ranks: ['Explorer', 'Hiker'],
      },
      items: rows,
      pagination: { total: 124, page: 1, limit: 12, pages: 11, startIndex: 1, endIndex: 12 },
    });

    mockCoordinatorTrailheadRefresh.mockResolvedValue({
      syncedCount: 124,
      skippedCount: 0,
      failedCount: 0,
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/coordinator/trailhead']}>
          <CoordinatorTrailheadPage />
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('Trailhead Tracking');
    expect(container.textContent).toContain('Refresh from Salesforce');
    expect(container.textContent).toMatch(/3,?44,?845/);
    expect(container.textContent).toContain('2,829');
    expect(container.textContent).toContain('350');
    expect(container.textContent).toContain('25');
    expect(container.textContent).toContain('Points earned per week');
    expect(container.textContent).toContain('Trailhead rank distribution');
    expect(container.textContent).toContain('Student Trailhead profiles');
    expect(container.textContent).toContain('@aaravsharma426');
    expect(container.textContent).toContain('+395');
    expect(container.textContent).toContain('Showing 1–12 of 124');

    // Trigger Refresh from Salesforce
    const refreshBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Refresh from Salesforce'),
    );
    await act(async () => {
      refreshBtn.click();
    });
    expect(mockCoordinatorTrailheadRefresh).toHaveBeenCalledTimes(1);
  });

  it('renders CoordinatorReportsPage with all 7 report cards, global batch filter, Attendance Matrix batch picker, and CSV downloads', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'COLLEGE_COORDINATOR';

    mockCoordinatorReportsOverview.mockResolvedValue({
      college: { id: 'col-1', name: 'SRM Institute' },
      batches: [
        { id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch A' },
        { id: 'b-2', code: 'SRM-CHN-B2', name: 'Batch B' },
      ],
      reports: [
        { key: 'student_master_list', rowCount: 42 },
        { key: 'trailhead_tracking', rowCount: 42 },
        { key: 'sandbox_login_activity', rowCount: 42 },
        { key: 'attendance_summary', rowCount: 42 },
        { key: 'attendance_matrix', rowCount: 42 },
        { key: 'session_schedule', rowCount: 90 },
        { key: 'salesforce_practice_org_data', rowCount: 42 },
      ],
    });

    mockCoordinatorReportsDownload.mockResolvedValue(new Blob(['col1,col2\n1,2'], { type: 'text/csv' }));
    if (!URL.createObjectURL) URL.createObjectURL = vi.fn(() => 'blob:mock');
    if (!URL.revokeObjectURL) URL.revokeObjectURL = vi.fn();

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/coordinator/reports']}>
          <CoordinatorReportsPage />
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('Reports');
    expect(container.textContent).toContain('Student master list');
    expect(container.textContent).toContain('Trailhead tracking');
    expect(container.textContent).toContain('Sandbox login activity');
    expect(container.textContent).toContain('Attendance summary');
    expect(container.textContent).toContain('Attendance matrix (by batch)');
    expect(container.textContent).toContain('Session schedule');
    expect(container.textContent).toContain('Salesforce practice-org data');

    const downloadButtons = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent.includes('Download CSV'),
    );
    expect(downloadButtons).toHaveLength(7);

    // Click Download CSV on the first card (student_master_list)
    await act(async () => {
      downloadButtons[0].click();
    });
    expect(mockCoordinatorReportsDownload).toHaveBeenCalledWith('student_master_list', 'all');

    // Click Download CSV on Attendance matrix (index 4) passes selected batch b-1
    await act(async () => {
      downloadButtons[4].click();
    });
    expect(mockCoordinatorReportsDownload).toHaveBeenCalledWith('attendance_matrix', 'b-1');
  });

  it('renders Coordinator ProfilePage with dynamic profile details, show/hide toggles, client validation, and password update', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'COLLEGE_COORDINATOR';
    mockAuthState.refreshUser = vi.fn();
    mockAuthState.user = { id: 'u-coord', fullName: 'Dr. Priya Nair', role: { code: 'COLLEGE_COORDINATOR' } };

    mockCoordinatorProfileGet.mockResolvedValue({
      id: 'coord-1',
      fullName: 'Dr. Priya Nair',
      initials: 'PN',
      roleLabel: 'College Manager',
      title: 'Programme Coordinator',
      email: 'priya.nair@srmist.edu.in',
      mobileNumber: '+91 9584246978',
      collegeName: 'SRM Institute of Science & Technology — Chennai Campus',
      status: 'ACTIVE',
      hasPassword: true,
    });
    mockCoordinatorProfileChangePassword.mockResolvedValue({
      ok: true,
      message: 'Password updated successfully.',
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/profile']}>
          <ProfilePage />
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('My profile');
    expect(container.textContent).toContain('Your account details and security settings');
    expect(container.textContent).toContain('PN');
    expect(container.textContent).toContain('Dr. Priya Nair');
    expect(container.textContent).toContain('College Manager');
    expect(container.textContent).toContain('Active');
    expect(container.textContent).toContain('priya.nair@srmist.edu.in');
    expect(container.textContent).toContain('+91 9584246978');
    expect(container.textContent).toContain('Programme Coordinator');
    expect(container.textContent).toContain('Change password');
    expect(container.textContent).toContain('At least 8 characters, with letters and numbers.');

    const curInput = container.querySelector('#coord-current-password');
    const newInput = container.querySelector('#coord-new-password');
    const confInput = container.querySelector('#coord-confirm-password');
    const showCurBtn = container.querySelector('button[aria-label="Show Current password"]');

    expect(curInput.type).toBe('password');
    await act(async () => {
      showCurBtn.click();
    });
    expect(curInput.type).toBe('text');

    // Submit with mismatched passwords triggers client-side validation error
    const setVal = (el, v) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(el, v);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };

    await act(async () => {
      setVal(curInput, 'OldPass123');
      setVal(newInput, 'NewPass123');
      setVal(confInput, 'Different123');
    });
    const form = container.querySelector('form');
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    expect(container.textContent).toContain('Passwords do not match.');
    expect(mockCoordinatorProfileChangePassword).not.toHaveBeenCalled();

    // Valid matching passwords submits cleanly
    await act(async () => {
      setVal(confInput, 'NewPass123');
    });
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(mockCoordinatorProfileChangePassword).toHaveBeenCalledWith({
      currentPassword: 'OldPass123',
      newPassword: 'NewPass123',
      confirmNewPassword: 'NewPass123',
    });
    expect(container.textContent).toContain('Password updated successfully.');
  });

  it('hides all Salesforce/Trailhead numbers on MySalesforceData when Sandbox is NOT verified', async () => {
    vi.mocked(dashboardService.student).mockResolvedValueOnce({
      student: {
        studentId: 'STU90002',
        fullName: 'Unverified Student',
        verificationStatus: 'NOT_CONNECTED',
      },
      salesforceConnection: {
        verified: false,
        status: 'NOT_CONNECTED',
        statusLabel: 'Not Connected',
        message:
          'Your Salesforce Sandbox account has not been verified yet. Please connect and verify your Salesforce account to access your Salesforce performance data.',
      },
      salesforceSummary: { connected: false, verified: false, counts: null },
      practiceOrgRecords: null,
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/salesforce-data']}>
          <MySalesforceData />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Your Salesforce Sandbox account has not been verified yet.');
    expect(container.textContent).toContain('Verify Sandbox Identity');
    expect(container.textContent).toContain('Connect via Salesforce PKCE');
    expect(container.textContent).toContain('Sandbox verification required');
    expect(container.textContent).toContain('Org build progress locked');
    expect(container.textContent).not.toContain('49');
    expect(container.textContent).not.toContain('33');
    expect(container.textContent).not.toContain('aarav.sharma.tbiz@cc-practice.org');
  });

  it('shows Salesforce Verification Health breakdown on AdminDashboardPage', async () => {
    mockAdminDashboard.mockResolvedValueOnce({
      totals: {
        totalColleges: 2,
        totalStudents: 10,
        activeStudents: 9,
        inactiveStudents: 1,
        totalTrainers: 2,
        totalCoordinators: 2,
        totalSandboxes: 3,
        activeSandboxes: 3,
        totalInquiries: 1,
        verifiedSalesforceStudents: 4,
        unverifiedSalesforceStudents: 6,
        failedLoginCount: 1,
      },
      salesforceVerificationSummary: {
        totalStudents: 10,
        verifiedCount: 4,
        pendingCount: 2,
        notConnectedCount: 1,
        expiredCount: 1,
        revokedCount: 1,
        failedCount: 1,
        errorCount: 0,
      },
      trailheadSummary: {
        linkedProfilesCount: 8,
        totalPoints: 42500,
        totalBadges: 310,
        totalSuperbadges: 12,
        totalTrailsCompleted: 28,
      },
      studentsByCollege: [],
      studentsBySandbox: [],
      studentsByBatch: [],
      recentLoginActivity: [],
      failedLoginAttempts: [],
      recentInquiries: [],
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/dashboard']}>
          <AdminDashboardPage />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('Verified SF Accounts');
    expect(container.textContent).toContain('6 unverified');
    expect(container.textContent).toContain('Salesforce Sandbox Verification Health');
    expect(container.textContent).toContain('Expired');
    expect(container.textContent).toContain('Revoked');
    expect(container.textContent).toContain('Trailhead Learning Overview (All Students)');
    expect(container.textContent).toContain('42,500');
  });

  it('shows Trailhead points, rank, and badges on StudentDashboardPage even when Salesforce Sandbox is unverified', async () => {
    vi.mocked(dashboardService.student).mockResolvedValueOnce({
      student: { studentId: 'STU90099', fullName: 'Rohan Mehta', batch: { code: 'SRM-CHN-B1' } },
      salesforceConnection: {
        verified: false,
        status: 'PENDING_VERIFICATION',
        statusLabel: 'Pending Verification',
        message:
          'Your Salesforce Sandbox account has not been verified yet. Please connect and verify your Salesforce account to access your Salesforce performance data.',
      },
      salesforceSummary: { connected: false, verified: false, counts: null },
      trailheadSummary: {
        connected: true,
        profile: {
          trailblazerUsername: 'rkashyap83',
          currentRank: 'Ranger',
          totalPoints: 51375,
          totalBadges: 113,
          totalTrailsCompleted: 8,
          totalSuperbadges: 0,
        },
        rankProgress: { currentRank: 'Ranger' },
      },
      practiceOrgRecords: null,
      sandboxActivity: null,
      sessionsSummary: { summary: { totalSessions: 10, completedSessions: 5, attendancePct: 85 }, sessions: [] },
      batchRank: { rank: 2, batchSize: 12, batchCode: 'SRM-CHN-B1' },
      leaderboardPreview: [
        { rank: 1, initials: 'RM', fullName: 'Rohan Mehta', batchCode: 'SRM-CHN-B1', trailheadRank: 'Ranger', trailheadPoints: 51375, isCurrentUser: true },
      ],
    });

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/student/dashboard']}>
          <StudentDashboardPage />
        </MemoryRouter>,
      );
    });

    expect(container.textContent).toContain('51,375');
    expect(container.textContent).toContain('113');
    expect(container.textContent).toContain('Ranger rank');
    expect(container.textContent).toContain('#2');
    expect(container.textContent).toContain('Your Salesforce Sandbox account has not been verified yet.');
    expect(container.textContent).toContain('Sandbox login activity locked');
    expect(container.textContent).toContain('Practice org data locked');
    expect(container.textContent).toContain('Org metadata locked');
  });

  it('renders AdminLeaderboardPage with metric tabs, college/batch filters, podium, 15/page table, N/A fallbacks, search, and CSV export', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'SUPER_ADMIN';

    const items = Array.from({ length: 15 }, (_, idx) => ({
      rank: idx + 1,
      studentId: `adm-stu-${idx + 1}`,
      fullName:
        idx === 0
          ? 'Reyansh Menon'
          : idx === 1
            ? 'Riya Iyer'
            : idx === 2
              ? 'Nisha Verma'
              : `Learner ${idx + 1}`,
      initials: idx === 0 ? 'RM' : idx === 1 ? 'RI' : idx === 2 ? 'NV' : `L${idx + 1}`,
      email: `learner${idx + 1}@srmist.edu.in`,
      collegeId: 'col-1',
      collegeCode: 'SRM',
      collegeName: 'SRM Institute',
      batchCode: 'SRM-CHN-B1',
      trailheadRank: idx === 14 ? null : idx < 5 ? 'Explorer' : 'Hiker',
      trailheadPoints: idx === 14 ? null : 3605 - idx * 45,
      badgesCount: idx === 14 ? null : 35 - idx,
      attendancePct: 100,
      salesforceVerified: idx !== 1,
      sandboxLogins30d: idx === 1 ? null : 33 - idx,
      scoreLabel: '100%',
    }));

    mockAdminLeaderboardGet.mockResolvedValue({
      category: 'attendance',
      filters: {
        colleges: [
          { id: 'col-1', code: 'SRM', name: 'SRM Institute' },
          { id: 'col-2', code: 'KIIT', name: 'KIIT University' },
        ],
        batches: [
          { id: 'bat-1', code: 'SRM-CHN-B1', name: 'Batch 1', collegeId: 'col-1' },
          { id: 'bat-2', code: 'KIIT-BBS-B1', name: 'Batch 2', collegeId: 'col-2' },
        ],
      },
      topThree: items.slice(0, 3),
      items,
      pagination: { total: 373, page: 1, limit: 15, pages: 25, startIndex: 1, endIndex: 15 },
    });
    mockAdminLeaderboardExportCsv.mockResolvedValue(new Blob(['Rank,Learner Name\n1,Reyansh Menon']));

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/leaderboard']}>
          <AdminLeaderboardPage />
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('Leaderboard');
    expect(container.textContent).toContain('All colleges');
    expect(container.textContent).toContain('All batches');
    expect(container.textContent).toContain('Reyansh Menon');
    expect(container.textContent).toContain('Riya Iyer');
    expect(container.textContent).toContain('Nisha Verma');
    expect(container.textContent).toContain('Showing 1–15 of 373');
    expect(container.textContent).toContain('N/A');

    // Switch to Trailhead points metric preserves filters
    const pointsTab = Array.from(container.querySelectorAll('button[role="tab"]')).find((b) =>
      b.textContent.includes('Trailhead points'),
    );
    await act(async () => {
      pointsTab.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(mockAdminLeaderboardGet).toHaveBeenLastCalledWith(
      expect.objectContaining({
        category: 'points',
        collegeId: 'all',
        batchId: 'all',
        page: 1,
        limit: 15,
      }),
    );

    // Search input uses "Find a learner..." placeholder
    const searchInput = container.querySelector('input[placeholder="Find a learner..."]');
    expect(searchInput).not.toBeNull();
  });

  it('renders AdminTrailheadPage with college/batch filters, 4 KPI cards, charts, 12/page table, N/A fallbacks, and Refresh from Salesforce', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'SUPER_ADMIN';

    const items = Array.from({ length: 12 }, (_, idx) => ({
      id: `adm-th-${idx + 1}`,
      studentId: `REG-${idx + 1}`,
      fullName: idx === 0 ? 'Aarav Sharma' : idx === 1 ? 'Nisha Kumar' : `Learner ${idx + 1}`,
      initials: idx === 0 ? 'AS' : idx === 1 ? 'NK' : `L${idx + 1}`,
      email: `th${idx + 1}@srmist.edu.in`,
      batchCode: 'SRM-CHN-B1',
      trailblazerUsername: idx === 11 ? null : `learner_${idx + 1}`,
      profileUrl: idx === 11 ? null : `https://www.salesforce.com/trailblazer/learner_${idx + 1}`,
      rank: idx === 11 ? null : idx < 4 ? 'Explorer' : 'Hiker',
      totalPoints: idx === 11 ? null : 3540 - idx * 100,
      totalBadges: idx === 11 ? null : 33 - idx,
      totalTrailsCompleted: idx === 11 ? null : 4,
      totalSuperbadges: idx === 11 ? null : idx % 2,
      sevenDayGain: idx === 11 ? null : 243 + idx * 10,
    }));

    mockAdminTrailheadGet.mockResolvedValue({
      summary: {
        totalPoints: 484485,
        avgPoints: 1299,
        totalBadges: 3841,
        totalTrailsCompleted: 409,
        totalSuperbadges: 18,
        linkedProfilesCount: 373,
        totalStudentsCount: 373,
        lastSyncedAt: '2026-12-16T07:30:00.000Z',
      },
      weeklyPoints: [
        { weekLabel: '24 Sep', points: 0 },
        { weekLabel: '10 Dec', points: 148000 },
      ],
      rankDistribution: [
        { rank: 'Hiker', count: 309, pct: 83, color: '#1E88E5' },
        { rank: 'Explorer', count: 16, pct: 4, color: '#0284C7' },
      ],
      totalRankedStudents: 373,
      filters: {
        colleges: [{ id: 'col-1', code: 'SRM', name: 'SRM Institute' }],
        batches: [{ id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1', collegeId: 'col-1' }],
        ranks: ['Hiker', 'Explorer'],
      },
      items,
      pagination: { total: 373, page: 1, limit: 12, pages: 32, startIndex: 1, endIndex: 12 },
    });
    mockAdminTrailheadRefresh.mockResolvedValue({
      totalAttempted: 12,
      syncedCount: 11,
      skippedCount: 1,
      failedCount: 0,
    });
    mockAdminTrailheadExportCsv.mockResolvedValue(new Blob(['Student Name\nAarav Sharma']));

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/trailhead']}>
          <AdminTrailheadPage />
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('Trailhead Tracking');
    expect(container.textContent).toContain('All colleges');
    expect(container.textContent).toContain('All batches');
    expect(container.textContent).toContain((484485).toLocaleString());
    expect(container.textContent).toContain('3,841');
    expect(container.textContent).toContain('409');
    expect(container.textContent).toContain('Points earned per week');
    expect(container.textContent).toContain('Trailhead rank distribution');
    expect(container.textContent).toContain('Student Trailhead profiles');
    expect(container.textContent).toContain('Aarav Sharma');
    expect(container.textContent).toContain('Showing 1–12 of 373');
    expect(container.textContent).toContain('N/A');

    // Search placeholder matches requirement
    const searchInput = container.querySelector('input[placeholder="Search student or username..."]');
    expect(searchInput).not.toBeNull();

    // Refresh button triggers backend sync endpoint
    const refreshBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Refresh from Salesforce'),
    );
    await act(async () => {
      refreshBtn.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(mockAdminTrailheadRefresh).toHaveBeenCalledWith({
      collegeId: 'all',
      batchId: 'all',
    });
  });

  it('renders AdminReportsPage with All colleges, All batches, 7 report cards, Attendance matrix picker, and CSV downloads', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'SUPER_ADMIN';

    mockAdminReportsOverview.mockResolvedValue({
      colleges: [
        { id: 'col-1', code: 'SRM', name: 'SRM Institute' },
        { id: 'col-2', code: 'KIIT', name: 'KIIT University' },
      ],
      batches: [
        { id: 'b-1', code: 'SRM-CHN · Batch A', name: 'Batch A', collegeId: 'col-1' },
      ],
      reports: [],
    });
    mockAdminReportsDownload.mockResolvedValue(new Blob(['Student Name\nAarav Sharma']));

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/admin/reports']}>
          <AdminReportsPage />
        </MemoryRouter>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('Reports');
    expect(container.textContent).toContain('Download CSV exports for review meetings and college coordinators');
    expect(container.textContent).toContain('All colleges');
    expect(container.textContent).toContain('All batches');
    expect(container.textContent).toContain('Student master list');
    expect(container.textContent).toContain('Trailhead tracking');
    expect(container.textContent).toContain('Sandbox login activity');
    expect(container.textContent).toContain('Attendance summary');
    expect(container.textContent).toContain('Attendance matrix (by batch)');
    expect(container.textContent).toContain('Session schedule');
    expect(container.textContent).toContain('Salesforce practice-org data');

    const downloadButtons = Array.from(container.querySelectorAll('button')).filter((b) =>
      b.textContent.includes('Download CSV'),
    );
    expect(downloadButtons).toHaveLength(7);

    await act(async () => {
      downloadButtons[0].click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(mockAdminReportsDownload).toHaveBeenCalledWith('student_master_list', {
      collegeId: 'all',
      batchId: 'all',
    });
  });

  it('renders AdminStudentsPage with 5 KPI cards, college/batch filters, header actions, 12/page table, and CSV export', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'SUPER_ADMIN';

    const items = Array.from({ length: 12 }, (_, idx) => ({
      id: `adm-s-${idx + 1}`,
      studentId: `REG-${idx + 1}`,
      fullName: idx === 0 ? 'Aarav Sharma' : idx === 1 ? 'Saanvi Nair' : `Student ${idx + 1}`,
      initials: idx === 0 ? 'AS' : idx === 1 ? 'SN' : `S${idx + 1}`,
      email: idx === 0 ? 'aarav.sharma@srmist.edu.in' : `stu${idx + 1}@srmist.edu.in`,
      batchCode: 'SRM-CHN-B1',
      programmeName: idx % 2 === 0 ? 'MBA' : 'B.Tech',
      salesforceVerified: true,
      salesforceVerificationStatus: 'VERIFIED',
      salesforceVerificationLabel: 'Verified',
      salesforceCertified: idx === 1,
      trailheadPoints: 2315 + idx * 50,
      sandboxLogins30d: 16 + idx,
      attendancePct: 81,
      lastSandboxLoginRelative: '2 days ago',
      certificateDownloaded: idx === 3,
      status: 'ACTIVE',
    }));

    mockAdminStudentsFilters.mockResolvedValue({
      colleges: [{ id: 'col-1', code: 'SRM', name: 'SRM Institute' }],
      batches: [{ id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1', collegeId: 'col-1' }],
      programmes: ['MBA', 'B.Tech'],
      courses: [],
      trainers: [],
      sandboxes: [],
    });
    mockAdminStudentsList.mockResolvedValue({
      statistics: {
        totalStudents: 382,
        activeStudents: 373,
        weeklyActive: 317,
        weeklyActivePct: 85,
        avgAttendancePct: 89,
        totalSessionsDelivered: 127,
        certificateDownloaded: 104,
        certificateDownloadedPct: 27,
        salesforceCertified: 75,
        salesforceCertifiedPct: 20,
      },
      filters: {
        colleges: [{ id: 'col-1', code: 'SRM', name: 'SRM Institute' }],
        batches: [{ id: 'b-1', code: 'SRM-CHN-B1', name: 'Batch 1', collegeId: 'col-1' }],
        programmes: ['MBA', 'B.Tech'],
      },
      items,
      pagination: { total: 126, page: 1, limit: 12, pages: 11, startIndex: 1, endIndex: 12 },
    });
    mockAdminStudentsExportCsv.mockResolvedValue(new Blob(['Student Name\nAarav Sharma']));

    await act(async () => {
      root.render(
        <ConfirmProvider>
          <MemoryRouter initialEntries={['/admin/students']}>
            <AdminStudentsPage />
          </MemoryRouter>
        </ConfirmProvider>,
      );
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });

    expect(container.textContent).toContain('Students');
    expect(container.textContent).toContain('All students across partner colleges — managed through Salesforce');
    expect(container.textContent).toContain('Sync all with Salesforce');
    expect(container.textContent).toContain('Import CSV');
    expect(container.textContent).toContain('Add student');
    expect(container.textContent).toContain('382');
    expect(container.textContent).toContain('317');
    expect(container.textContent).toContain('89%');
    expect(container.textContent).toContain('104');
    expect(container.textContent).toContain('75');
    expect(container.textContent).toContain('All colleges');
    expect(container.textContent).toContain('All batches');
    expect(container.textContent).toContain('Aarav Sharma');
    expect(container.textContent).toContain('Showing 1–12 of 126');

    const exportBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Export CSV'),
    );
    await act(async () => {
      exportBtn.click();
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(mockAdminStudentsExportCsv).toHaveBeenCalledWith(
      expect.objectContaining({
        collegeId: 'all',
        batchId: 'all',
        salesforceCertified: 'all',
        certificateDownloaded: 'all',
        programme: 'all',
      }),
    );
  });

  it('AdminCollegesPage renders KPI cards, college rows, Add College modal, and CSV export', async () => {
    const createObjUrlOrig = URL.createObjectURL;
    const revokeObjUrlOrig = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:colleges');
    URL.revokeObjectURL = vi.fn();

    try {
      await act(async () => {
        root.render(
          <ConfirmProvider>
            <MemoryRouter initialEntries={['/admin/colleges']}>
              <Routes>
                <Route path="/admin/colleges" element={<AdminCollegesPage />} />
                <Route path="/admin/colleges/:id" element={<div>College Detail Target</div>} />
              </Routes>
            </MemoryRouter>
          </ConfirmProvider>,
        );
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
      });

      expect(container.textContent).toContain('Colleges');
      expect(container.textContent).toContain(
        'Partner institutions enrolled in the Salesforce training programme',
      );
      expect(container.textContent).toContain('Add college');
      expect(container.textContent).toContain('382');
      expect(container.textContent).toContain('10');
      expect(container.textContent).toContain('SRM Institute of Science & Technology');
      expect(container.textContent).toContain('Chennai Campus · SRM-CHN');
      expect(container.textContent).toContain('Chennai, Tamil Nadu');
      expect(container.textContent).toContain('Dr. Priya Nair');
      expect(container.textContent).toContain('97%');
      expect(container.textContent).toContain('89%');
      expect(container.textContent).toContain('Showing 1–1 of 1');

      // Open Add college modal and confirm all 10 fields exist
      const addBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Add college'),
      );
      await act(async () => {
        addBtn.click();
      });
      expect(container.textContent).toContain('College Name');
      expect(container.textContent).toContain('College Code');
      expect(container.textContent).toContain('Campus Name');
      expect(container.textContent).toContain('College Manager');
      expect(container.textContent).toContain('Manager Email');
      expect(container.textContent).toContain('Contact Number');
      expect(container.textContent).toContain('College Status');

      // Verify Add College modal separates scrollable form body from pinned footer buttons
      const dialog = container.querySelector('[role="dialog"]');
      const scrollBody = dialog?.querySelector('form > div.overflow-y-auto');
      const submitBtn = dialog?.querySelector('button[type="submit"]');
      expect(scrollBody).not.toBeNull();
      expect(submitBtn).not.toBeNull();
      expect(scrollBody.contains(submitBtn)).toBe(false);

      const closeModalBtn = container.querySelector('button[aria-label="Close modal"]');
      await act(async () => {
        closeModalBtn.click();
      });

      const exportBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Export CSV'),
      );
      await act(async () => {
        exportBtn.click();
      });
      expect(URL.createObjectURL).toHaveBeenCalled();
    } finally {
      URL.createObjectURL = createObjUrlOrig;
      URL.revokeObjectURL = revokeObjUrlOrig;
    }
  });

  it('AdminBatchesPage renders 4 KPI cards, college/batch filters, sessions table, Materials, Schedule Session modal, and CSV export', async () => {
    const createObjUrlOrig = URL.createObjectURL;
    const revokeObjUrlOrig = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn().mockReturnValue('blob:batches');
    URL.revokeObjectURL = vi.fn();

    mockAuthState.user = { userId: 'u-admin', fullName: 'Admin User', email: 'admin@ccc.edu' };
    mockAuthState.roleCode = 'ADMIN';

    mockAdminSessionsList.mockResolvedValue({
      summary: {
        todayCount: 8,
        next7DaysCount: 54,
        totalSessions: 450,
        completedSessions: 127,
        upcomingSessions: 323,
        cancelledSessions: 0,
        deliveredPct: 28,
        avgAttendancePct: 89,
      },
      filters: {
        colleges: [
          { id: 'col-srm', code: 'SRM-CHN', name: 'SRM Institute' },
          { id: 'col-kiit', code: 'KIIT-BBS', name: 'KIIT University' },
        ],
        batches: [
          { id: 'b-1', code: 'SRM-CHN-B2', name: 'Evening Batch', collegeId: 'col-srm', trainerId: 't-1', trainerName: 'Neha Verma' },
        ],
        allBatches: [
          { id: 'b-1', code: 'SRM-CHN-B2', name: 'Evening Batch', collegeId: 'col-srm', trainerId: 't-1', trainerName: 'Neha Verma' },
          { id: 'b-2', code: 'KIIT-BBS-B1', name: 'Morning Batch', collegeId: 'col-kiit', trainerId: 't-2', trainerName: 'Rahul Iyer' },
        ],
        trainers: [
          { id: 't-1', trainerId: 'TRN-1', fullName: 'Neha Verma', collegeId: 'col-srm' },
          { id: 't-2', trainerId: 'TRN-2', fullName: 'Rahul Iyer', collegeId: 'col-kiit' },
        ],
        modules: [
          { code: 'M4', name: 'Business Analysis', label: 'M4 · Business Analysis' },
          { code: 'M6', name: 'Analytics & Viz', label: 'M6 · Analytics & Viz' },
        ],
      },
      items: [
        {
          id: 'b-1:19',
          collegeId: 'col-srm',
          batchId: 'b-1',
          batchCode: 'SRM-CHN-B2',
          batchName: 'Evening Batch',
          sessionNumber: 19,
          title: 'BRD & user-story writing',
          moduleCode: 'M4',
          moduleLabel: 'M4 · Business Analysis',
          scheduledDate: '2026-12-10',
          dateLabel: 'Thu, 10 Dec 2026',
          timeRange: '4:00 PM – 6:00 PM',
          trainerId: 't-1',
          trainerName: 'Neha Verma',
          materials: 'https://trailhead.salesforce.com/brd',
          description: 'Interactive BRD sprint',
          status: 'UPCOMING',
          attendancePct: null,
        },
      ],
      pagination: { total: 347, page: 1, limit: 12, pages: 29, startIndex: 1, endIndex: 12 },
    });
    mockAdminSessionsExportCsv.mockResolvedValue(new Blob(['Date,Batch\n'], { type: 'text/csv' }));

    try {
      await act(async () => {
        root.render(
          <MemoryRouter initialEntries={['/admin/batches']}>
            <AdminBatchesPage />
          </MemoryRouter>,
        );
      });
      await act(async () => {
        await new Promise((r) => setTimeout(r, 30));
      });

      expect(container.textContent).toContain('Batches');
      expect(container.textContent).toContain('Schedule session');
      expect(container.textContent).toContain('8');
      expect(container.textContent).toContain('54');
      expect(container.textContent).toContain('127');
      expect(container.textContent).toContain('89%');
      expect(container.textContent).toContain('All colleges');
      expect(container.textContent).toContain('All batches');
      expect(container.textContent).toContain('SRM-CHN-B2');
      expect(container.textContent).toContain('#19 · BRD & user-story writing');
      expect(container.textContent).toContain('Neha Verma');
      expect(container.textContent).toContain('Showing 1–12 of 347');

      // Materials modal opens on Materials click
      const materialsBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Materials'),
      );
      await act(async () => {
        materialsBtn.click();
      });
      expect(container.textContent).toContain('Session Materials');
      expect(container.textContent).toContain('https://trailhead.salesforce.com/brd');
      await act(async () => {
        container.querySelector('button[aria-label="Close materials modal"]').click();
      });

      // Schedule session modal opens with all required fields
      const scheduleBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Schedule session'),
      );
      await act(async () => {
        scheduleBtn.click();
      });
      expect(container.textContent).toContain('Session Topic');
      expect(container.textContent).toContain('Start Time');
      expect(container.textContent).toContain('End Time');
      expect(container.textContent).toContain('Session Materials');
      expect(container.textContent).toContain('Session Description');
      await act(async () => {
        container.querySelector('button[aria-label="Close session modal"]').click();
      });

      // Export CSV triggers download
      const exportBtn = Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent.includes('Export CSV'),
      );
      await act(async () => {
        exportBtn.click();
      });
      expect(mockAdminSessionsExportCsv).toHaveBeenCalled();
      expect(URL.createObjectURL).toHaveBeenCalled();
    } finally {
      URL.createObjectURL = createObjUrlOrig;
      URL.revokeObjectURL = revokeObjUrlOrig;
    }
  });

  it('renders Legend, DonutChart, and HorizontalBars with duplicate labels without React duplicate-key warnings', async () => {
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          <div>
            <Legend
              items={[
                { key: 'sbx-1', label: 'Sandbox 02 (0 verified)', color: '#3385f0', value: 1 },
                { key: 'sbx-2', label: 'Sandbox 02 (0 verified)', color: '#7c5cff', value: 2 },
                { label: 'Sandbox 02 (0 verified)', color: '#14a8b8', value: 3 },
              ]}
            />
            <DonutChart
              items={[
                { key: 'sbx-1', label: 'Sandbox 02', color: '#3385f0', value: 1 },
                { label: 'Sandbox 02', color: '#7c5cff', value: 2 },
              ]}
              center={{ value: 3, label: 'students' }}
            />
            <HorizontalBars
              items={[
                { key: 'b-1', label: 'B1 (SRM)', value: 5 },
                { label: 'B1 (SRM)', value: 7 },
              ]}
            />
          </div>,
        );
      });

      const dupKeyCalls = errSpy.mock.calls.filter((args) =>
        args.some((a) => String(a).includes('same key')),
      );
      expect(dupKeyCalls).toHaveLength(0);
      expect(container.textContent).toContain('Sandbox 02 (0 verified)');
    } finally {
      await act(async () => {
        root.unmount();
      });
      container.remove();
      errSpy.mockRestore();
    }
  });

  it('renders responsive Header hamburger menu with ARIA attributes, auto-close on navigation, Escape, and outside pointerdown', async () => {
    const onNavigateSection = vi.fn();
    const onApplyNow = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          <MemoryRouter initialEntries={['/']}>
            <Header
              scrolled
              activeSection="programmes"
              onNavigateSection={onNavigateSection}
              onApplyNow={onApplyNow}
            />
          </MemoryRouter>,
        );
      });

      const toggleBtn = container.querySelector('button[aria-controls="mobile-navigation-drawer"]');
      const drawer = container.querySelector('#mobile-navigation-drawer');
      expect(toggleBtn).not.toBeNull();
      expect(drawer).not.toBeNull();
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
      expect(drawer.getAttribute('aria-hidden')).toBe('true');

      const closedNavLink = drawer.querySelector('nav[aria-label="Mobile navigation"] a[href="#platforms"]');
      expect(closedNavLink.getAttribute('tabindex')).toBe('-1');

      // Open mobile drawer
      await act(async () => {
        toggleBtn.click();
      });
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
      expect(drawer.getAttribute('aria-hidden')).toBe('false');
      expect(closedNavLink.getAttribute('tabindex')).toBeNull();

      // Clicking a mobile nav link navigates and closes the mobile menu automatically
      await act(async () => {
        closedNavLink.click();
      });
      expect(onNavigateSection).toHaveBeenCalledWith('#platforms');
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
      expect(drawer.getAttribute('aria-hidden')).toBe('true');

      // Re-open and test Escape closes drawer
      await act(async () => {
        toggleBtn.click();
      });
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
      await act(async () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');

      // Re-open and test outside pointerdown (touch/mouse) closes drawer
      await act(async () => {
        toggleBtn.click();
      });
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
      await act(async () => {
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      });
      expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    } finally {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });

  it('Topbar dropdowns support touch pointerdown, mutual exclusion, Escape, and ARIA controls', async () => {
    mockAuthState.isAuthenticated = true;
    mockAuthState.roleCode = 'STUDENT';
    mockAuthState.user = { id: 'stu-topbar-1', fullName: 'Aarav Sharma' };

    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          <MemoryRouter initialEntries={['/student/dashboard']}>
            <Topbar title="Dashboard" onToggleNav={vi.fn()} />
          </MemoryRouter>,
        );
      });

      const notifBtn = container.querySelector('button[aria-controls="topbar-notifications-popover"]');
      const userBtn = container.querySelector('button[aria-controls="topbar-user-menu"]');
      const notifMenu = container.querySelector('#topbar-notifications-popover');
      const userMenu = container.querySelector('#topbar-user-menu');

      expect(notifBtn.getAttribute('aria-expanded')).toBe('false');
      expect(userBtn.getAttribute('aria-expanded')).toBe('false');

      // Open notifications
      await act(async () => {
        notifBtn.click();
      });
      expect(notifBtn.getAttribute('aria-expanded')).toBe('true');
      expect(notifMenu.getAttribute('aria-hidden')).toBe('false');

      // Opening user menu closes notifications cleanly (mutual exclusion)
      await act(async () => {
        userBtn.click();
      });
      expect(userBtn.getAttribute('aria-expanded')).toBe('true');
      expect(userMenu.getAttribute('aria-hidden')).toBe('false');
      expect(notifBtn.getAttribute('aria-expanded')).toBe('false');

      // Outside pointerdown closes open dropdown
      await act(async () => {
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      });
      expect(userBtn.getAttribute('aria-expanded')).toBe('false');
      expect(userMenu.getAttribute('aria-hidden')).toBe('true');

      // Escape closes notifications
      await act(async () => {
        notifBtn.click();
      });
      expect(notifBtn.getAttribute('aria-expanded')).toBe('true');
      await act(async () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      expect(notifBtn.getAttribute('aria-expanded')).toBe('false');
    } finally {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });

  it('ModalPortal portals to document.body when #root exists, locks body scroll, centers overlay, and handles Escape safely', async () => {
    const fakeRoot = document.createElement('div');
    fakeRoot.id = 'root';
    const mountNode = document.createElement('div');
    fakeRoot.appendChild(mountNode);
    document.body.appendChild(fakeRoot);

    const onClose = vi.fn();
    const root = createRoot(mountNode);

    try {
      await act(async () => {
        root.render(
          <ModalPortal open onClose={onClose}>
            <div role="dialog" aria-modal="true" className="my-auto mx-auto w-full max-w-[540px]">
              Portal Modal Content
            </div>
          </ModalPortal>,
        );
      });

      // Portaled outside mountNode directly under document.body
      expect(mountNode.querySelector('[role="dialog"]')).toBeNull();
      const bodyDialog = document.body.querySelector('[role="dialog"]');
      expect(bodyDialog).not.toBeNull();
      expect(bodyDialog.textContent).toContain('Portal Modal Content');

      const backdrop = bodyDialog.parentElement;
      expect(backdrop.className).toContain('fixed');
      expect(backdrop.className).toContain('inset-0');
      expect(backdrop.className).toContain('w-full');
      expect(backdrop.className).toContain('max-w-full');
      expect(backdrop.className).toContain('overflow-x-hidden');
      expect(backdrop.className).toContain('justify-center');
      expect(backdrop.className).toContain('overflow-y-auto');

      // Body scroll is locked while open
      expect(document.documentElement.style.overflow).toBe('hidden');
      expect(document.body.style.overflow).toBe('hidden');

      // Escape triggers onClose
      await act(async () => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      expect(onClose).toHaveBeenCalledTimes(1);

      // Unmounting restores body scroll cleanly
      await act(async () => {
        root.unmount();
      });
      expect(document.documentElement.style.overflow).toBe('');
      expect(document.body.style.overflow).toBe('');
    } finally {
      fakeRoot.remove();
    }
  });

  it('AddStudentModal uses responsive viewport bounds and CSS isolates overflow-x-auto containment', async () => {
    const fakeRoot = document.createElement('div');
    fakeRoot.id = 'root';
    const mountNode = document.createElement('div');
    fakeRoot.appendChild(mountNode);
    document.body.appendChild(fakeRoot);

    const root = createRoot(mountNode);
    const modalOptions = {
      batches: [{ id: 'b1', code: 'B1', name: 'Batch 1' }],
      courses: [],
      trainers: [],
      sandboxes: [],
    };
    try {
      await act(async () => {
        root.render(
          <AddStudentModal
            open
            options={modalOptions}
            onClose={() => {}}
            onSaved={() => {}}
          />,
        );
      });

      const dialog = document.body.querySelector('[role="dialog"]');
      expect(dialog).not.toBeNull();
      expect(dialog.className).toContain('w-full');
      expect(dialog.className).toContain('max-w-[680px]');
      expect(dialog.className).toContain('max-h-[calc(100dvh-24px)]');

      const cssPath = path.resolve(process.cwd(), 'src/styles/styles.css');
      const cssSource = fs.readFileSync(cssPath, 'utf8');
      expect(cssSource).toMatch(/\.overflow-x-auto\s*\{[\s\S]*contain:\s*layout/);
    } finally {
      await act(async () => {
        root.unmount();
      });
      fakeRoot.remove();
    }
  });
});
