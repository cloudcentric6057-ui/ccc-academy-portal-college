import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const adminReportsService = {
  getOverview: ({ collegeId = 'all', batchId = 'all' } = {}) =>
    unwrap(
      api.get('/admin/reports/overview', {
        params: {
          ...(collegeId && collegeId !== 'all' ? { collegeId } : {}),
          ...(batchId && batchId !== 'all' ? { batchId } : {}),
        },
      }),
    ),

  downloadCsvBlob: async (reportKey, { collegeId = 'all', batchId = 'all' } = {}) => {
    const res = await api.get(`/admin/reports/export/${reportKey}`, {
      params: {
        ...(collegeId && collegeId !== 'all' ? { collegeId } : {}),
        ...(batchId && batchId !== 'all' ? { batchId } : {}),
      },
      responseType: 'blob',
    });
    return res.data;
  },
};
