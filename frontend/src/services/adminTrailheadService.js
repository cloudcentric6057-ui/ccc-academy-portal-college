import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const adminTrailheadService = {
  getOverview: (params = {}) =>
    unwrap(api.get('/admin/trailhead', { params })),

  refreshFromSalesforce: ({ collegeId, batchId } = {}) =>
    unwrap(
      api.post('/admin/trailhead/refresh', {
        collegeId: collegeId && collegeId !== 'all' ? collegeId : undefined,
        batchId: batchId && batchId !== 'all' ? batchId : undefined,
      }),
    ),

  exportCsvBlob: async (params = {}) => {
    const res = await api.get('/admin/trailhead/export-csv', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};
