import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const authService = {
  me: () => unwrap(api.get('/auth/me')),
  adminLogin: (email, password) => unwrap(api.post('/auth/admin/login', { email, password })),
  studentPasswordLogin: (payload) => unwrap(api.post('/auth/student/login', payload)),
  trainerPasswordLogin: (salesforceProductionUsername, password) =>
    unwrap(api.post('/auth/trainer/login', { salesforceProductionUsername, password })),
  coordinatorPasswordLogin: (salesforceProductionUsername, password) =>
    unwrap(api.post('/auth/coordinator/login', { salesforceProductionUsername, password })),
  changePassword: (payload) => unwrap(api.post('/auth/change-password', payload)),
  updateTrailhead: (trailblazerUsername) => unwrap(api.patch('/auth/trailhead', { trailblazerUsername })),
  connectStudentSandbox: () => unwrap(api.post('/auth/student/connect-sandbox')),
  connectStudentSandboxApp: () => unwrap(api.post('/auth/student/connect-sandbox-app')),
  connectStaffProduction: () => unwrap(api.post('/auth/staff/connect-production')),
  connectAdminSandbox: (sandboxId) => unwrap(api.post(`/auth/admin/connect-sandbox/${encodeURIComponent(sandboxId)}`)),
  initiateStudentLogin: (identifier) => unwrap(api.post('/auth/student/initiate', { identifier })),
  initiateTrainerLogin: (identifier) => unwrap(api.post('/auth/trainer/initiate', { identifier })),
  initiateCoordinatorLogin: (identifier) => unwrap(api.post('/auth/coordinator/initiate', { identifier })),
  initiateStaffLogin: (identifier, role) => unwrap(api.post('/auth/staff/initiate', { identifier, role })),
  completeOAuthHandoff: (handoff) => unwrap(api.post('/auth/oauth/complete', { handoff })),
  logout: () => unwrap(api.post('/auth/logout')),
  revokeUserSessions: (userId) => unwrap(api.post(`/auth/sessions/${userId}/revoke`)),
};

export const dashboardService = {
  admin: () => unwrap(api.get('/dashboard/admin')),
  student: () => unwrap(api.get('/dashboard/student')),
  studentPerformance: (refresh = false) =>
    unwrap(api.get('/dashboard/student/performance', { params: refresh ? { refresh: 'true' } : {} })),
  studentSessions: () => unwrap(api.get('/dashboard/student/sessions')),
  studentLeaderboard: (params) => unwrap(api.get('/dashboard/student/leaderboard', { params })),
  trainer: () => unwrap(api.get('/dashboard/trainer')),
  coordinator: () => unwrap(api.get('/dashboard/coordinator')),
};

export const collegesService = {
  list: (params) => unwrap(api.get('/colleges', { params })),
  get: (id) => unwrap(api.get(`/colleges/${id}`)),
  options: (id) => unwrap(api.get(`/colleges/${id}/options`)),
  create: (data) => unwrap(api.post('/colleges', data)),
  update: (id, data) => unwrap(api.put(`/colleges/${id}`, data)),
  toggleStatus: (id, status) => unwrap(api.patch(`/colleges/${id}/status`, { status })),
  remove: (id) => unwrap(api.delete(`/colleges/${id}`)),
  exportCsvBlob: async (params = {}) => {
    const res = await api.get('/colleges/export-csv', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};

export const coursesService = {
  list: (collegeId) => unwrap(api.get('/courses', { params: collegeId ? { collegeId } : {} })),
  create: (data) => unwrap(api.post('/courses', data)),
  update: (id, data) => unwrap(api.put(`/courses/${id}`, data)),
  remove: (id) => unwrap(api.delete(`/courses/${id}`)),
};

export const trainersService = {
  list: (params) => unwrap(api.get('/trainers', { params })),
  get: (id) => unwrap(api.get(`/trainers/${id}`)),
  create: (data) => unwrap(api.post('/trainers', data)),
  update: (id, data) => unwrap(api.put(`/trainers/${id}`, data)),
  toggleStatus: (id, status) => unwrap(api.patch(`/trainers/${id}/status`, { status })),
  resetPassword: (id, data) => unwrap(api.post(`/trainers/${id}/reset-password`, data)),
  remove: (id) => unwrap(api.delete(`/trainers/${id}`)),
};

export const coordinatorsService = {
  list: (params) => unwrap(api.get('/coordinators', { params })),
  get: (id) => unwrap(api.get(`/coordinators/${id}`)),
  create: (data) => unwrap(api.post('/coordinators', data)),
  update: (id, data) => unwrap(api.put(`/coordinators/${id}`, data)),
  toggleStatus: (id, status) => unwrap(api.patch(`/coordinators/${id}/status`, { status })),
  resetPassword: (id, data) => unwrap(api.post(`/coordinators/${id}/reset-password`, data)),
  remove: (id) => unwrap(api.delete(`/coordinators/${id}`)),
};

export const batchesService = {
  list: (params) => unwrap(api.get('/batches', { params })),
  get: (id) => unwrap(api.get(`/batches/${id}`)),
  create: (data) => unwrap(api.post('/batches', data)),
  update: (id, data) => unwrap(api.put(`/batches/${id}`, data)),
  assignStudents: (id, studentIds) => unwrap(api.post(`/batches/${id}/students`, { studentIds })),
  remove: (id) => unwrap(api.delete(`/batches/${id}`)),
};

export const studentsService = {
  list: (params) => unwrap(api.get('/students', { params })),
  get: (id) => unwrap(api.get(`/students/${id}`)),
  create: (data) => unwrap(api.post('/students', data)),
  update: (id, data) => unwrap(api.put(`/students/${id}`, data)),
  toggleStatus: (id, status) => unwrap(api.patch(`/students/${id}/status`, { status })),
  remove: (id) => unwrap(api.delete(`/students/${id}`)),
  importFile: (formData) =>
    unwrap(
      api.post('/students/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    ),
};

export const sandboxesService = {
  list: (params) => unwrap(api.get('/sandboxes', { params })),
  get: (id) => unwrap(api.get(`/sandboxes/${id}`)),
  create: (data) => unwrap(api.post('/sandboxes', data)),
  update: (id, data) => unwrap(api.put(`/sandboxes/${id}`, data)),
  toggleStatus: (id, status) => unwrap(api.patch(`/sandboxes/${id}/status`, { status })),
  testConnection: (id) => unwrap(api.post(`/sandboxes/${id}/test-connection`)),
  assignBatch: (id, batchId) => unwrap(api.post(`/sandboxes/${id}/assign-batch/${batchId}`)),
  remove: (id) => unwrap(api.delete(`/sandboxes/${id}`)),
};

export const postmanService = {
  list: (salesforceOrgId) =>
    unwrap(api.get('/postman-collections', { params: salesforceOrgId ? { salesforceOrgId } : {} })),
  get: (id) => unwrap(api.get(`/postman-collections/${id}`)),
  importFile: (formData) =>
    unwrap(
      api.post('/postman-collections/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    ),
  remove: (id) => unwrap(api.delete(`/postman-collections/${id}`)),
};

export const assignmentsService = {
  list: (params) => unwrap(api.get('/sandbox-assignments', { params })),
  assignStudent: (data) => unwrap(api.post('/sandbox-assignments/student', data)),
  assignBatch: (data) => unwrap(api.post('/sandbox-assignments/batch', data)),
  revoke: (id, reason) => unwrap(api.patch(`/sandbox-assignments/${id}/revoke`, { reason })),
};

export const salesforceService = {
  status: () => unwrap(api.get('/salesforce/status')),
  overview: (refresh = false) => unwrap(api.get('/salesforce/overview', { params: refresh ? { refresh: 'true' } : {} })),
  sync: () => unwrap(api.post('/salesforce/sync')),
  listObjects: (params) => unwrap(api.get('/salesforce/objects', { params })),
  objectCounts: (names, refresh = false) =>
    unwrap(
      api.get('/salesforce/objects/counts', {
        params: {
          names: Array.isArray(names) ? names.join(',') : names,
          ...(refresh ? { refresh: 'true' } : {}),
        },
      }),
    ),
  describeObject: (apiName, refresh = false) =>
    unwrap(api.get(`/salesforce/objects/${encodeURIComponent(apiName)}`, { params: refresh ? { refresh: 'true' } : {} })),
  queryRecords: (apiName, params) =>
    unwrap(api.get(`/salesforce/records/${encodeURIComponent(apiName)}`, { params })),
  getRecord: (apiName, recordId) =>
    unwrap(api.get(`/salesforce/records/${encodeURIComponent(apiName)}/${encodeURIComponent(recordId)}`)),
  metadata: (kind, params) => unwrap(api.get(`/salesforce/metadata/${kind}`, { params })),
  metadataDetail: (kind, recordId) =>
    unwrap(api.get(`/salesforce/metadata/${kind}/${encodeURIComponent(recordId)}`)),
};

export const adminSalesforceService = {
  monitoring: (params) => unwrap(api.get('/admin/salesforce/monitoring', { params })),
  comparison: (params) => unwrap(api.get('/admin/salesforce/comparison', { params })),
  syncAll: (sandboxIds) => unwrap(api.post('/admin/salesforce/sync-all', sandboxIds ? { sandboxIds } : {})),
  syncSandbox: (sandboxId) => unwrap(api.post(`/admin/salesforce/sandboxes/${encodeURIComponent(sandboxId)}/sync`)),
  syncStudent: (studentId) => unwrap(api.post(`/admin/salesforce/students/${encodeURIComponent(studentId)}/sync`)),
  syncJobs: (params) => unwrap(api.get('/admin/salesforce/sync-jobs', { params })),
  retrySyncRun: (syncId) => unwrap(api.post(`/admin/salesforce/sync-history/${encodeURIComponent(syncId)}/retry`)),
  studentOverview: (studentId, refresh = false) =>
    unwrap(
      api.get(`/admin/salesforce/students/${encodeURIComponent(studentId)}/overview`, {
        params: refresh ? { refresh: 'true' } : {},
      }),
    ),
  studentObjects: (studentId, params) =>
    unwrap(api.get(`/admin/salesforce/students/${encodeURIComponent(studentId)}/objects`, { params })),
  studentObjectDescribe: (studentId, apiName, refresh = false) =>
    unwrap(
      api.get(`/admin/salesforce/students/${encodeURIComponent(studentId)}/objects/${encodeURIComponent(apiName)}`, {
        params: refresh ? { refresh: 'true' } : {},
      }),
    ),
  studentRecords: (studentId, apiName, params) =>
    unwrap(api.get(`/admin/salesforce/students/${encodeURIComponent(studentId)}/records/${encodeURIComponent(apiName)}`, { params })),
  studentRecordDetail: (studentId, apiName, recordId) =>
    unwrap(
      api.get(
        `/admin/salesforce/students/${encodeURIComponent(studentId)}/records/${encodeURIComponent(apiName)}/${encodeURIComponent(recordId)}`,
      ),
    ),
  studentRecordsExportUrl: (studentId, apiName, params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== ''),
    ).toString();
    return `/api/admin/salesforce/students/${encodeURIComponent(studentId)}/records/${encodeURIComponent(apiName)}/export${qs ? `?${qs}` : ''}`;
  },
  studentMetadata: (studentId, kind, params) =>
    unwrap(api.get(`/admin/salesforce/students/${encodeURIComponent(studentId)}/metadata/${kind}`, { params })),
  studentMetadataDetail: (studentId, kind, recordId) =>
    unwrap(
      api.get(`/admin/salesforce/students/${encodeURIComponent(studentId)}/metadata/${kind}/${encodeURIComponent(recordId)}`),
    ),
};

export const auditService = {
  listLogs: (params) => unwrap(api.get('/audit-logs', { params })),
  listLogins: (params) => unwrap(api.get('/audit-logs/logins', { params })),
};

export const reportsService = {
  batches: (collegeId) => unwrap(api.get('/reports/batches', { params: collegeId ? { collegeId } : {} })),
};

export const settingsService = {
  list: () => unwrap(api.get('/settings')),
  update: (key, value, description) => unwrap(api.put(`/settings/${key}`, { value, description })),
  roles: () => unwrap(api.get('/roles')),
  admins: () => unwrap(api.get('/users/admins')),
  createAdmin: (data) => unwrap(api.post('/users/admins', data)),
  toggleUserStatus: (id, isActive) => unwrap(api.patch(`/users/${id}/status`, { isActive })),
};

export const notificationsService = {
  list: () => unwrap(api.get('/notifications')),
  markRead: (id) => unwrap(api.patch(`/notifications/${id}/read`)),
  markAllRead: () => unwrap(api.patch('/notifications/read-all')),
};

export const studentTrailheadService = {
  profile: () => unwrap(api.get('/student/trailhead/profile')),
  connect: (input) => unwrap(api.post('/student/trailhead/connect', { input })),
  verify: (input) => unwrap(api.post('/student/trailhead/verify', { input })),
  updateProfile: (data) => unwrap(api.put('/student/trailhead/profile', data)),
  disconnect: () => unwrap(api.delete('/student/trailhead/profile')),
  sync: (exportData) => unwrap(api.post('/student/trailhead/sync', exportData ? { exportData } : {})),
  syncStatus: () => unwrap(api.get('/student/trailhead/sync-status')),
  statistics: () => unwrap(api.get('/student/trailhead/statistics')),
  badges: (params) => unwrap(api.get('/student/trailhead/badges', { params })),
  superbadges: (params) => unwrap(api.get('/student/trailhead/superbadges', { params })),
  certifications: () => unwrap(api.get('/student/trailhead/certifications')),
  skills: () => unwrap(api.get('/student/trailhead/skills')),
};

export const studentCertificateService = {
  overview: () => unwrap(api.get('/student/certificate')),
  eligibility: () => unwrap(api.get('/student/certificate/eligibility')),
  progress: () => unwrap(api.get('/student/certificate/progress')),
  requirements: () => unwrap(api.get('/student/certificate/requirements')),
  preview: () => unwrap(api.get('/student/certificate/preview')),
  status: () => unwrap(api.get('/student/certificate/status')),
  request: () => unwrap(api.post('/student/certificate/request')),
  downloadBlob: () =>
    api.get('/student/certificate/download', { responseType: 'blob' }).then((r) => r.data),
  verifyPublic: (certificateId) =>
    unwrap(api.get(`/certificates/verify/${encodeURIComponent(certificateId)}`)),
};

export const publicInquiryService = {
  securityPolicy: () => unwrap(api.get('/public/inquiries/security-policy')),
  submit: (payload) => unwrap(api.post('/public/inquiries', payload)),
};

export const inquiriesService = {
  list: (params) => unwrap(api.get('/inquiries', { params })),
  updateStatus: (id, submissionStatus) =>
    unwrap(api.patch(`/inquiries/${id}/status`, { submissionStatus })),
  remove: (id) => unwrap(api.delete(`/inquiries/${id}`)),
  getSecuritySettings: () => unwrap(api.get('/inquiries/security-settings')),
  updateSecuritySettings: (data) => unwrap(api.put('/inquiries/security-settings', data)),
};
