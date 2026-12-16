import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const adminLeaderboardService = {
  getLeaderboard: (params = {}) =>
    unwrap(api.get('/admin/leaderboard', { params })),

  exportCsvBlob: async (params = {}) => {
    const res = await api.get('/admin/leaderboard/export-csv', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};
