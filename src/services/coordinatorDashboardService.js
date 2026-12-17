import { api } from './api.js';

const unwrap = (p) => p.then((r) => r.data);

export const coordinatorDashboardService = {
  getOverview: () => unwrap(api.get('/coordinator/dashboard/overview')),
  getStudentActivity: () => unwrap(api.get('/coordinator/dashboard/student-activity')),
  getLeaderboard: () => unwrap(api.get('/coordinator/dashboard/leaderboard')),
  getTrailhead: () => unwrap(api.get('/coordinator/dashboard/trailhead')),
  getBatches: () => unwrap(api.get('/coordinator/dashboard/batches')),
  getUpcomingSessions: () => unwrap(api.get('/coordinator/dashboard/upcoming-sessions')),
  getStudentsAttention: () => unwrap(api.get('/coordinator/dashboard/students-attention')),
  getCurriculumProgress: () => unwrap(api.get('/coordinator/dashboard/curriculum-progress')),
};
