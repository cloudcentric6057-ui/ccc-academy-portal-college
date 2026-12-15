import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const coordinatorTrailheadService = {
  getOverview: (params = {}) =>
    unwrap(api.get('/coordinator/trailhead', { params })),

  refreshFromSalesforce: (batchId) =>
    unwrap(
      api.post('/coordinator/trailhead/refresh', {
        batchId: batchId && batchId !== 'all' ? batchId : undefined,
      }),
    ),

  exportCsvBlob: async (params = {}) => {
    const res = await api.get('/coordinator/trailhead/export-csv', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};
