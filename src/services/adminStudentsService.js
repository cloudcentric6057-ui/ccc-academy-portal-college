import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const adminStudentsService = {
  list: (params = {}) => unwrap(api.get('/admin/students', { params })),

  getStatistics: (collegeId, batchId) =>
    unwrap(
      api.get('/admin/students/statistics', {
        params: {
          ...(collegeId && collegeId !== 'all' ? { collegeId } : {}),
          ...(batchId && batchId !== 'all' ? { batchId } : {}),
        },
      }),
    ),

  getFilters: (collegeId) =>
    unwrap(
      api.get('/admin/students/filters', {
        params: collegeId && collegeId !== 'all' ? { collegeId } : {},
      }),
    ),

  getOne: (id) => unwrap(api.get(`/admin/students/${id}`)),

  create: (payload) => unwrap(api.post('/admin/students', payload)),

  update: (id, payload) => unwrap(api.put(`/admin/students/${id}`, payload)),

  remove: (id) => unwrap(api.delete(`/admin/students/${id}`)),

  previewCsv: (formData) =>
    unwrap(
      api.post('/admin/students/import-csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    ),

  importCsv: (formData) =>
    unwrap(
      api.post('/admin/students/import-csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    ),

  syncSalesforce: (payload = {}) =>
    unwrap(api.post('/admin/students/sync-salesforce', payload)),

  exportCsvBlob: async (params = {}) => {
    const res = await api.get('/admin/students/export-csv', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },

  downloadTemplateBlob: async () => {
    const res = await api.get('/admin/students/template-csv', {
      responseType: 'blob',
    });
    return res.data;
  },
};

export const adminStudentDetailsService = {
  getProfile: (studentId) =>
    unwrap(api.get(`/admin/students/${studentId}/profile`)),

  getStatistics: (studentId) =>
    unwrap(api.get(`/admin/students/${studentId}/statistics`)),

  getTrailhead: (studentId) =>
    unwrap(api.get(`/admin/students/${studentId}/trailhead`)),

  getSandboxActivity: (studentId) =>
    unwrap(api.get(`/admin/students/${studentId}/sandbox-activity`)),

  getTrailheadTrend: (studentId) =>
    unwrap(api.get(`/admin/students/${studentId}/trailhead-trend`)),

  getSalesforceRecords: (studentId) =>
    unwrap(api.get(`/admin/students/${studentId}/salesforce-records`)),

  getSalesforceMetadata: (studentId, moduleKey) =>
    unwrap(
      api.get(`/admin/students/${studentId}/salesforce-metadata`, {
        params: moduleKey ? { moduleKey } : {},
      }),
    ),

  getAttendance: (studentId, limit = 8) =>
    unwrap(
      api.get(`/admin/students/${studentId}/attendance`, {
        params: { limit },
      }),
    ),

  syncSalesforce: (studentId) =>
    unwrap(api.post(`/admin/students/${studentId}/sync-salesforce`)),

  updateCertification: (studentId, certified) =>
    unwrap(
      api.put(`/admin/students/${studentId}/certification`, {
        certified: Boolean(certified),
      }),
    ),

  updateCertificateStatus: (studentId, downloaded) =>
    unwrap(
      api.put(`/admin/students/${studentId}/certificate-status`, {
        downloaded: Boolean(downloaded),
      }),
    ),
};
