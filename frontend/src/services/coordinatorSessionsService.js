import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const coordinatorSessionsService = {
  list: (params = {}) => unwrap(api.get('/coordinator/sessions', { params })),

  getDetail: (batchId, sessionNumber) =>
    unwrap(api.get(`/coordinator/sessions/${batchId}/${sessionNumber}`)),

  updateSession: (batchId, sessionNumber, payload) =>
    unwrap(api.put(`/coordinator/sessions/${batchId}/${sessionNumber}`, payload)),

  exportCsvBlob: async (params = {}) => {
    const res = await api.get('/coordinator/sessions/export-csv', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};
