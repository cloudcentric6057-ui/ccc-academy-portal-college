import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const coordinatorLeaderboardService = {
  getLeaderboard: (params = {}) =>
    unwrap(api.get('/coordinator/leaderboard', { params })),

  exportCsvBlob: async (params = {}) => {
    const res = await api.get('/coordinator/leaderboard/export-csv', {
      params,
      responseType: 'blob',
    });
    return res.data;
  },
};
