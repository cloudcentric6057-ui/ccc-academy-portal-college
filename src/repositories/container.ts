import { prisma } from '../lib/prisma';
import { AppConfigService } from '../lib/env';
import { EncryptionService } from '../lib/encryption';
import { AuditLogsService } from '../services/audit-logs.service';
import { NotificationsService } from '../services/notifications.service';
import { SettingsService } from '../services/settings.service';
import { RolesService } from '../services/roles.service';
import { UsersService } from '../services/users.service';
import { CollegesService } from '../services/colleges.service';
import { CoursesService } from '../services/courses.service';
import { TrainersService } from '../services/trainers.service';
import { CoordinatorsService } from '../services/coordinators.service';
import { CoordinatorProfileService } from '../services/coordinator-profile.service';
import { BatchesService } from '../services/batches.service';
import { StudentsService } from '../services/students.service';
import { CoordinatorStudentsService } from '../services/coordinator-students.service';
import { CoordinatorStudentDetailsService } from '../services/coordinator-student-details.service';
import { SandboxesService } from '../services/sandboxes.service';
import { SandboxAssignmentsService } from '../services/sandbox-assignments.service';
import { PostmanCollectionsService } from '../services/postman-collections.service';
import { SalesforceOAuthService } from '../services/salesforce-oauth.service';
import { SalesforceVerificationService } from '../services/salesforce-verification.service';
import { SalesforceApiService } from '../services/salesforce-api.service';
import { AdminSalesforceService } from '../services/admin-salesforce.service';
import { AuthService } from '../services/auth.service';
import { TrailheadService } from '../services/trailhead.service';
import { TrailheadProfileService } from '../services/trailhead-profile.service';
import { TrailheadSyncService } from '../services/trailhead-sync.service';
import { TrailheadCertificationService } from '../services/trailhead-certification.service';
import { CoordinatorTrailheadService } from '../services/coordinator-trailhead.service';
import { AdminTrailheadService } from '../services/admin-trailhead.service';
import { StudentSessionsService } from '../services/student-sessions.service';
import { StudentLeaderboardService } from '../services/student-leaderboard.service';
import { DashboardService } from '../services/dashboard.service';
import { CoordinatorDashboardService } from '../services/coordinator-dashboard.service';
import { CoordinatorSessionsService } from '../services/coordinator-sessions.service';
import { AdminSessionsService } from '../services/admin-sessions.service';
import { CoordinatorLeaderboardService } from '../services/coordinator-leaderboard.service';
import { AdminLeaderboardService } from '../services/admin-leaderboard.service';
import { CertificatesEligibilityService } from '../services/certificates-eligibility.service';
import { CertificatesService } from '../services/certificates.service';
import { ReportsService } from '../services/reports.service';
import { CoordinatorReportsService } from '../services/coordinator-reports.service';
import { InquiriesService } from '../services/inquiries.service';

export function createServiceContainer() {
  const config = new AppConfigService();
  const encryption = new EncryptionService(config);
  const auditLogs = new AuditLogsService(prisma);
  const notifications = new NotificationsService(prisma);
  const settings = new SettingsService(prisma, auditLogs);
  const roles = new RolesService(prisma);
  const users = new UsersService(prisma);
  const sfOAuth = new SalesforceOAuthService(prisma, encryption);
  const sfVerification = new SalesforceVerificationService(prisma, sfOAuth);
  const sfApi = new SalesforceApiService(prisma, encryption, sfOAuth);
  const adminSalesforce = new AdminSalesforceService(prisma, sfApi, auditLogs, sfVerification, sfOAuth);
  const auth = new AuthService(prisma, config, encryption, auditLogs, sfOAuth);
  const colleges = new CollegesService(prisma, auditLogs);
  const courses = new CoursesService(prisma);
  const trainers = new TrainersService(prisma, auditLogs);
  const coordinators = new CoordinatorsService(prisma, auditLogs);
  const coordinatorProfile = new CoordinatorProfileService(prisma, auditLogs);
  const batches = new BatchesService(prisma, auditLogs);
  const students = new StudentsService(prisma, auditLogs, notifications, sfVerification);
  const coordinatorStudents = new CoordinatorStudentsService(prisma, auditLogs, students, sfVerification);
  const coordinatorStudentDetails = new CoordinatorStudentDetailsService(prisma, auditLogs, sfVerification, sfApi);
  const sandboxes = new SandboxesService(prisma, encryption, auditLogs);
  const sandboxAssignments = new SandboxAssignmentsService(prisma, auditLogs, notifications);
  const postmanCollections = new PostmanCollectionsService(prisma, auditLogs);
  const trailhead = new TrailheadService(prisma);
  const trailheadProfile = new TrailheadProfileService(prisma, auditLogs, sfVerification);
  const trailheadSync = new TrailheadSyncService(prisma, auditLogs, trailheadProfile, sfVerification);
  const trailheadCerts = new TrailheadCertificationService(prisma);
  const coordinatorTrailhead = new CoordinatorTrailheadService(prisma, auditLogs, sfVerification);
  const adminTrailhead = new AdminTrailheadService(prisma, auditLogs, sfVerification);
  const studentSessions = new StudentSessionsService(prisma);
  const studentLeaderboard = new StudentLeaderboardService(prisma, trailhead, sfVerification);
  const dashboard = new DashboardService(
    prisma,
    sfApi,
    trailhead,
    trailheadProfile,
    sfVerification,
    studentSessions,
  );
  const coordinatorDashboard = new CoordinatorDashboardService(prisma, sfVerification);
  const coordinatorSessions = new CoordinatorSessionsService(prisma, auditLogs);
  const adminSessions = new AdminSessionsService(prisma, auditLogs);
  const coordinatorLeaderboard = new CoordinatorLeaderboardService(prisma, sfVerification);
  const adminLeaderboard = new AdminLeaderboardService(prisma, sfVerification, trailhead);
  const certificatesEligibility = new CertificatesEligibilityService(
    prisma,
    studentSessions,
    trailheadProfile,
    sfVerification,
  );
  const certificates = new CertificatesService(prisma, auditLogs, certificatesEligibility);
  const reports = new ReportsService(prisma);
  const coordinatorReports = new CoordinatorReportsService(prisma, auditLogs, sfVerification);
  const inquiries = new InquiriesService(prisma);

  return {
    config,
    encryption,
    auditLogs,
    notifications,
    settings,
    roles,
    users,
    sfOAuth,
    sfVerification,
    sfApi,
    adminSalesforce,
    auth,
    colleges,
    courses,
    trainers,
    coordinators,
    coordinatorProfile,
    batches,
    students,
    coordinatorStudents,
    coordinatorStudentDetails,
    sandboxes,
    sandboxAssignments,
    postmanCollections,
    trailhead,
    trailheadProfile,
    trailheadSync,
    trailheadCerts,
    coordinatorTrailhead,
    adminTrailhead,
    studentSessions,
    studentLeaderboard,
    dashboard,
    coordinatorDashboard,
    coordinatorSessions,
    adminSessions,
    coordinatorLeaderboard,
    adminLeaderboard,
    certificatesEligibility,
    certificates,
    reports,
    coordinatorReports,
    inquiries,
  };
}

export type ServiceContainer = ReturnType<typeof createServiceContainer>;

const globalForContainer = globalThis as unknown as {
  __cccContainer?: ServiceContainer;
};

export function getServices(): ServiceContainer {
  if (!globalForContainer.__cccContainer) {
    globalForContainer.__cccContainer = createServiceContainer();
  }
  return globalForContainer.__cccContainer;
}
