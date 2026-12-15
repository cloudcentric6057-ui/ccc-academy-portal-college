import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const studentDetailsService = {
  getProfile: (studentId) =>
    unwrap(api.get(`/coordinator/students/${studentId}/profile`)),

  getStatistics: (studentId) =>
    unwrap(api.get(`/coordinator/students/${studentId}/statistics`)),

  getTrailhead: (studentId) =>
    unwrap(api.get(`/coordinator/students/${studentId}/trailhead`)),

  getSandboxActivity: (studentId) =>
    unwrap(api.get(`/coordinator/students/${studentId}/sandbox-activity`)),

  getTrailheadTrend: (studentId) =>
    unwrap(api.get(`/coordinator/students/${studentId}/trailhead-trend`)),

  getSalesforceRecords: (studentId) =>
    unwrap(api.get(`/coordinator/students/${studentId}/salesforce-records`)),

  getSalesforceMetadata: (studentId, moduleKey) =>
    unwrap(
      api.get(`/coordinator/students/${studentId}/salesforce-metadata`, {
        params: moduleKey ? { moduleKey } : {},
      }),
    ),

  getAttendance: (studentId, limit = 8) =>
    unwrap(
      api.get(`/coordinator/students/${studentId}/attendance`, {
        params: { limit },
      }),
    ),

  syncSalesforce: (studentId) =>
    unwrap(api.post(`/coordinator/students/${studentId}/sync-salesforce`)),

  updateCertification: (studentId, certified) =>
    unwrap(
      api.put(`/coordinator/students/${studentId}/certification`, {
        certified: Boolean(certified),
      }),
    ),

  updateCertificateStatus: (studentId, downloaded) =>
    unwrap(
      api.put(`/coordinator/students/${studentId}/certificate-status`, {
        downloaded: Boolean(downloaded),
      }),
    ),
};
