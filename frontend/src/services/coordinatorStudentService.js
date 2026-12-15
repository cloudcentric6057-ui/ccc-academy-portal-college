import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const coordinatorStudentService = {
  list: (params = {}) => unwrap(api.get('/coordinator/students', { params })),

  getStatistics: (batchId) =>
    unwrap(
      api.get('/coordinator/students/statistics', {
        params: batchId && batchId !== 'all' ? { batchId } : {},
      }),
    ),

  getFilters: () => unwrap(api.get('/coordinator/students/filters')),

  getOne: (id) => unwrap(api.get(`/coordinator/students/${id}`)),

  create: (payload) => unwrap(api.post('/coordinator/students', payload)),

  update: (id, payload) => unwrap(api.put(`/coordinator/students/${id}`, payload)),

  remove: (id) => unwrap(api.delete(`/coordinator/students/${id}`)),

  previewCsv: (formData) =>
    unwrap(
      api.post('/coordinator/students/import-csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    ),

  importCsv: (formData) =>
    unwrap(
      api.post('/coordinator/students/import-csv', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      }),
    ),

  syncSalesforce: (payload = {}) =>
    unwrap(api.post('/coordinator/students/sync-salesforce', payload)),

  exportCsvBlob: async (params = {}) => {
    const res = await api.get('/coordinator/students/export-csv', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },

  downloadTemplateBlob: async () => {
    const res = await api.get('/coordinator/students/template-csv', {
      responseType: 'blob',
    });
    return res.data;
  },
};
