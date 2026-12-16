import React from 'react';
import { Routes, Route, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AuthProvider, useAuth, homePathForRole } from './contexts/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ConfirmProvider } from './context/ConfirmContext.jsx';
import ProtectedRoute from './guards/ProtectedRoute.jsx';
import { resolveApiBaseUrl } from './services/api.js';
import { authService } from './services/portal.service.js';

import LoginPage from './pages/auth/LoginPage.jsx';
import Home from './pages/Home.jsx';
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';
import AdminLeaderboardPage from './pages/admin/AdminLeaderboardPage.jsx';
import AdminTrailheadPage from './pages/admin/AdminTrailheadPage.jsx';
import CollegesPage from './pages/admin/CollegesPage.jsx';
import CollegeDetailPage from './pages/admin/CollegeDetailPage.jsx';
import { adminStudentDetailsService } from './services/adminStudentsService.js';
import StudentsPage from './pages/admin/StudentsPage.jsx';
import StudentDetailPage from './pages/admin/StudentDetailPage.jsx';
import TrainersPage from './pages/admin/TrainersPage.jsx';
import CoordinatorsPage from './pages/admin/CoordinatorsPage.jsx';
import BatchesPage from './pages/admin/BatchesPage.jsx';
import SandboxesPage from './pages/admin/SandboxesPage.jsx';
import SandboxDetailPage from './pages/admin/SandboxDetailPage.jsx';
import PostmanCollectionsPage from './pages/admin/PostmanCollectionsPage.jsx';
import SandboxAssignmentsPage from './pages/admin/SandboxAssignmentsPage.jsx';
import AdminSandboxMonitoringPage from './pages/admin/AdminSandboxMonitoringPage.jsx';
import AdminSandboxComparisonPage from './pages/admin/AdminSandboxComparisonPage.jsx';
import AdminStudentSandboxPage from './pages/admin/AdminStudentSandboxPage.jsx';
import AuditLogsPage from './pages/admin/AuditLogsPage.jsx';
import InquiriesPage from './pages/admin/InquiriesPage.jsx';
import ReportsPage from './pages/admin/ReportsPage.jsx';
import SettingsPage from './pages/admin/SettingsPage.jsx';

import CoordinatorDashboardPage from './pages/coordinator/CoordinatorDashboardPage.jsx';
import CoordinatorStudentsPage from './components/coordinator/students/StudentsPage.jsx';
import CoordinatorStudentDetailsPage from './components/coordinator/students/details/StudentDetailsPage.jsx';
import CoordinatorSessionsPage from './pages/coordinator/CoordinatorSessionsPage.jsx';
import CoordinatorLeaderboardPage from './pages/coordinator/CoordinatorLeaderboardPage.jsx';
import CoordinatorTrailheadPage from './pages/coordinator/CoordinatorTrailheadPage.jsx';
import CoordinatorReportsPage from './pages/coordinator/CoordinatorReportsPage.jsx';
import CoordinatorProfilePage from './components/coordinator/profile/CoordinatorProfilePage.jsx';
import TrainerDashboardPage from './pages/trainer/TrainerDashboardPage.jsx';
import StudentDashboardPage from './pages/student/StudentDashboardPage.jsx';
import MySalesforceData from './pages/student/MySalesforceData.jsx';
import ObjectExplorerPage from './pages/student/ObjectExplorerPage.jsx';
import RecordsExplorerPage from './pages/student/RecordsExplorerPage.jsx';
import MetadataExplorerPage from './pages/student/MetadataExplorerPage.jsx';
import StudentActivityLogsPage from './pages/student/StudentActivityLogsPage.jsx';
import {
  StudentPerformancePage,
  StudentSessionsPage,
  StudentLeaderboardPage,
  StudentCertificatePage,
} from './pages/student/StudentModulePages.jsx';
import ProfilePage from './pages/shared/ProfilePage.jsx';
import CertificateVerificationPage from './pages/public/CertificateVerificationPage.jsx';

const ADMIN_ROLES = ['SUPER_ADMIN', 'ADMIN'];
const STAFF_ROLES = ['SUPER_ADMIN', 'ADMIN', 'COLLEGE_COORDINATOR', 'TRAINER'];
const ALL_ROLES = ['SUPER_ADMIN', 'ADMIN', 'COLLEGE_COORDINATOR', 'TRAINER', 'STUDENT'];

function FallbackRedirect() {
  const { isAuthenticated, roleCode, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={isAuthenticated ? homePathForRole(roleCode) : '/login'} replace />;
}

function OAuthCallbackForwarder() {
  React.useEffect(() => {
    const apiBase = resolveApiBaseUrl();
    window.location.replace(`${apiBase}/auth/salesforce/callback${window.location.search || ''}`);
  }, []);
  return null;
}

const pendingHandoffs = new Map();

function OAuthCompleteHandler() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  React.useEffect(() => {
    const handoff = searchParams.get('handoff') || '';
    const nextPath = searchParams.get('next') || '';
    if (!handoff) {
      navigate('/login?oauth_error=Missing+OAuth+handoff+token.', { replace: true });
      return;
    }

    let promise = pendingHandoffs.get(handoff);
    if (!promise) {
      promise = authService.completeOAuthHandoff(handoff);
      pendingHandoffs.set(handoff, promise);
    }

    let cancelled = false;
    promise
      .then(async () => {
        const profile = await refreshUser();
        if (cancelled) return;
        const safeNext = nextPath.startsWith('/') ? nextPath : homePathForRole(profile?.role?.code);
        navigate(safeNext, { replace: true });
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = encodeURIComponent(err?.message || 'Unable to complete Salesforce sign-in.');
        navigate(`/login?oauth_error=${msg}`, { replace: true });
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams, navigate, refreshUser]);

  return (
    <div className="min-h-screen grid place-items-center bg-[#f4f8fa] text-[#1b2124] text-[14px] font-semibold">
      Completing Salesforce sign-in…
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <ConfirmProvider>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/home" element={<Home />} />
            <Route path="/login" element={<LoginPage initialMode="student" />} />
            <Route path="/login/student" element={<LoginPage initialMode="student" />} />
            <Route path="/login/trainer" element={<LoginPage initialMode="trainer" />} />
            <Route path="/login/coordinator" element={<LoginPage initialMode="coordinator" />} />
            <Route path="/verify-certificate/:certificateId" element={<CertificateVerificationPage />} />
            <Route path="/login/admin" element={<LoginPage initialMode="admin" />} />
            <Route path="/auth/salesforce/callback" element={<OAuthCallbackForwarder />} />
            <Route path="/auth/oauth-complete" element={<OAuthCompleteHandler />} />

            {/* Super Admin & Admin */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Admin Dashboard">
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/colleges"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Colleges">
                  <CollegesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/colleges/:id"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="College Detail">
                  <CollegeDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/batches"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES} title="Batches">
                  <BatchesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/students"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES} title="Students">
                  <StudentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/students/:id"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES} title="Student Detail">
                  <CoordinatorStudentDetailsPage
                    detailsService={adminStudentDetailsService}
                    defaultBackTo="/admin/students"
                  />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/leaderboard"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Leaderboard">
                  <AdminLeaderboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/trailhead"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Trailhead Tracking">
                  <AdminTrailheadPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/students/:id/salesforce"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Student Sandbox Inspector">
                  <AdminStudentSandboxPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/sandbox-monitoring"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Student Sandbox Monitoring">
                  <AdminSandboxMonitoringPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/sandbox-comparison"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Sandbox Comparison & Sync">
                  <AdminSandboxComparisonPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/trainers"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Trainers">
                  <TrainersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/coordinators"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Coordinators">
                  <CoordinatorsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/sandboxes"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Salesforce Orgs & Sandboxes">
                  <SandboxesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/sandboxes/:id"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Sandbox Detail">
                  <SandboxDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/assignments"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Sandbox Assignments">
                  <SandboxAssignmentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/postman"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Postman Collections">
                  <PostmanCollectionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/inquiries"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Website Inquiries">
                  <InquiriesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/audit-logs"
              element={
                <ProtectedRoute allowedRoles={ADMIN_ROLES} title="Audit & Login Logs">
                  <AuditLogsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute allowedRoles={STAFF_ROLES} title="Reports">
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <ProtectedRoute allowedRoles={['SUPER_ADMIN']} title="Settings & RBAC">
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            {/* Coordinator */}
            <Route
              path="/coordinator/dashboard"
              element={
                <ProtectedRoute allowedRoles={['COLLEGE_COORDINATOR']} title="Coordinator Dashboard">
                  <CoordinatorDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/coordinator/students"
              element={
                <ProtectedRoute allowedRoles={['COLLEGE_COORDINATOR']} title="Students">
                  <CoordinatorStudentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/coordinator/students/:studentId"
              element={
                <ProtectedRoute allowedRoles={['COLLEGE_COORDINATOR']} title="Student Detail">
                  <CoordinatorStudentDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/coordinator/sessions"
              element={
                <ProtectedRoute allowedRoles={['COLLEGE_COORDINATOR']} title="Sessions">
                  <CoordinatorSessionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/coordinator/leaderboard"
              element={
                <ProtectedRoute allowedRoles={['COLLEGE_COORDINATOR']} title="Leaderboard">
                  <CoordinatorLeaderboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/coordinator/trailhead"
              element={
                <ProtectedRoute allowedRoles={['COLLEGE_COORDINATOR']} title="Trailhead Tracking">
                  <CoordinatorTrailheadPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/coordinator/reports"
              element={
                <ProtectedRoute allowedRoles={['COLLEGE_COORDINATOR']} title="Reports">
                  <CoordinatorReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/coordinator/profile"
              element={
                <ProtectedRoute allowedRoles={['COLLEGE_COORDINATOR']} title="My Profile">
                  <CoordinatorProfilePage />
                </ProtectedRoute>
              }
            />

            {/* Trainer */}
            <Route
              path="/trainer/dashboard"
              element={
                <ProtectedRoute allowedRoles={['TRAINER']} title="Trainer Dashboard">
                  <TrainerDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* Student */}
            <Route
              path="/student/dashboard"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="Student Dashboard">
                  <StudentDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/salesforce-data"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="My Salesforce Data">
                  <MySalesforceData />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/objects"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="Object Explorer">
                  <ObjectExplorerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/records"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="Records Explorer">
                  <RecordsExplorerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/metadata"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="Metadata & Dev Components">
                  <MetadataExplorerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/sync-activity"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="Recent Sync & Login Activity">
                  <StudentActivityLogsPage mode="sync-activity" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/api-logs"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="Recent Salesforce API Request Logs">
                  <StudentActivityLogsPage mode="api-logs" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/performance"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="Performance">
                  <StudentPerformancePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/sessions"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="Sessions">
                  <StudentSessionsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/leaderboard"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="Leaderboard">
                  <StudentLeaderboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/certificate"
              element={
                <ProtectedRoute allowedRoles={['STUDENT']} title="Certificate">
                  <StudentCertificatePage />
                </ProtectedRoute>
              }
            />

            {/* Shared Profile */}
            <Route
              path="/profile"
              element={
                <ProtectedRoute allowedRoles={ALL_ROLES} title="My Profile">
                  <ProfilePage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<FallbackRedirect />} />
          </Routes>
        </ConfirmProvider>
      </ToastProvider>
    </AuthProvider>
  );
}
