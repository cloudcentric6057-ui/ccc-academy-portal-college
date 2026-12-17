import { dashboardService } from '../portal.service.js';

export const sessionService = {
  async getStudentSessions() {
    return dashboardService.studentSessions();
  },
};
