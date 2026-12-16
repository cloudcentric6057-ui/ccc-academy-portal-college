import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const adminSessionsService = {
  list: (params = {}) => unwrap(api.get('/admin/sessions', { params })),

  createSession: (payload) => unwrap(api.post('/admin/sessions', payload)),

  getDetail: (batchId, sessionNumber) =>
    unwrap(api.get(`/admin/sessions/${batchId}/${sessionNumber}`)),

  updateSession: (batchId, sessionNumber, payload) =>
    unwrap(api.put(`/admin/sessions/${batchId}/${sessionNumber}`, payload)),

  exportCsvBlob: async (params = {}) => {
    const res = await api.get('/admin/sessions/export-csv', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};
