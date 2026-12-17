import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const coordinatorReportsService = {
  getOverview: (batchId = 'all') =>
    unwrap(
      api.get('/coordinator/reports/overview', {
        params: batchId && batchId !== 'all' ? { batchId } : {},
      }),
    ),

  downloadCsvBlob: async (reportKey, batchId = 'all') => {
    const res = await api.get(`/coordinator/reports/export/${reportKey}`, {
      params: batchId && batchId !== 'all' ? { batchId } : {},
      responseType: 'blob',
    });
    return res.data;
  },
};
