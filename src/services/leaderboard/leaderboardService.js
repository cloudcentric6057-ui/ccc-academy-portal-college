import { dashboardService } from '../portal.service.js';

export const leaderboardService = {
  async getStudentLeaderboard({ scope = 'batch', category = 'attendance' } = {}) {
    return dashboardService.studentLeaderboard({ scope, category });
  },
};
