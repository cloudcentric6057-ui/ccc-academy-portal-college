import { dashboardService } from '../portal.service.js';
import { formatSandboxLoginSummary } from './sandboxLoginService.js';
import { formatTrailheadSummary } from './trailheadService.js';
import { buildBatchComparisonItems } from './batchPerformanceService.js';

export const performanceService = {
  async getStudentPerformance(refresh = false) {
    const raw = await dashboardService.studentPerformance(refresh);
    const sandboxLogins = formatSandboxLoginSummary(raw?.sandboxLogins);
    const trailhead = formatTrailheadSummary(raw?.trailhead);
    const comparisons = buildBatchComparisonItems(raw?.batchComparison);

    return {
      student: raw?.student || null,
      sandboxLogins,
      trailhead,
      batchComparison: {
        ...(raw?.batchComparison || {}),
        items: comparisons,
      },
      pointsTrend: Array.isArray(raw?.pointsTrend) ? raw.pointsTrend : [],
      quizzes: raw?.quizzes || { avgScorePct: null, assessedModulesCount: 0 },
      generatedAt: raw?.generatedAt || null,
    };
  },
};
