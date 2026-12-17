import { RecordStatus } from '@prisma/client';

export type SessionStatusType = 'UPCOMING' | 'COMPLETED' | 'LIVE' | 'CANCELLED';

export interface SessionListQuery {
  page?: number;
  limit?: number;
  collegeId?: string;
  batchId?: string;
  status?: string;
  moduleCode?: string;
  date?: string;
  search?: string;
  sortBy?: string;
  sortOrder?: string;
}

export const SESSION_MODULE_INFO: Record<string, string> = {
  M1: 'Platform Foundations',
  M2: 'Admin Essentials',
  M3: 'Sales Cloud',
  M4: 'Business Analysis',
  M5: 'Data Cloud',
  M6: 'Analytics & Viz',
  M7: 'Agentforce',
  M8: 'AI for Managers',
  M9: 'Capstone',
};

export const BASE_SESSION_TEMPLATES: Array<{
  sessionNumber: number;
  title: string;
  moduleCode: string;
  scheduledDate: string;
  status: SessionStatusType;
}> = [
  { sessionNumber: 1, title: 'Salesforce platform & ecosystem overview', moduleCode: 'M1', scheduledDate: '2026-10-30', status: 'COMPLETED' },
  { sessionNumber: 2, title: 'Sales & Service Cloud, navigation', moduleCode: 'M1', scheduledDate: '2026-11-02', status: 'COMPLETED' },
  { sessionNumber: 3, title: 'Data model basics: objects, fields, records', moduleCode: 'M1', scheduledDate: '2026-11-03', status: 'COMPLETED' },
  { sessionNumber: 4, title: 'Career paths & Trailhead onboarding', moduleCode: 'M1', scheduledDate: '2026-11-04', status: 'COMPLETED' },
  { sessionNumber: 5, title: 'Setup, users & company settings', moduleCode: 'M2', scheduledDate: '2026-11-05', status: 'COMPLETED' },
  { sessionNumber: 6, title: 'Profiles, roles & permission sets', moduleCode: 'M2', scheduledDate: '2026-11-06', status: 'COMPLETED' },
  { sessionNumber: 7, title: 'Objects, fields & relationships', moduleCode: 'M2', scheduledDate: '2026-11-09', status: 'COMPLETED' },
  { sessionNumber: 8, title: 'Page layouts & Lightning App Builder', moduleCode: 'M2', scheduledDate: '2026-11-10', status: 'COMPLETED' },
  { sessionNumber: 9, title: 'Flow Builder automation', moduleCode: 'M2', scheduledDate: '2026-11-11', status: 'COMPLETED' },
  { sessionNumber: 10, title: 'Reports & dashboards', moduleCode: 'M2', scheduledDate: '2026-11-12', status: 'COMPLETED' },
  { sessionNumber: 11, title: 'Sandboxes & Admin review', moduleCode: 'M2', scheduledDate: '2026-11-13', status: 'COMPLETED' },
  { sessionNumber: 12, title: 'Lead management & conversion', moduleCode: 'M3', scheduledDate: '2026-11-16', status: 'COMPLETED' },
  { sessionNumber: 13, title: 'Accounts, contacts & opportunities', moduleCode: 'M3', scheduledDate: '2026-11-17', status: 'COMPLETED' },
  { sessionNumber: 14, title: 'Pipeline & Path management', moduleCode: 'M3', scheduledDate: '2026-11-18', status: 'COMPLETED' },
  { sessionNumber: 15, title: 'Sales forecasting', moduleCode: 'M3', scheduledDate: '2026-11-19', status: 'COMPLETED' },
  { sessionNumber: 16, title: 'Quotes & products', moduleCode: 'M3', scheduledDate: '2026-11-20', status: 'COMPLETED' },
  { sessionNumber: 17, title: 'Territory & quota planning', moduleCode: 'M3', scheduledDate: '2026-11-23', status: 'COMPLETED' },
  { sessionNumber: 18, title: 'Stakeholder discovery', moduleCode: 'M4', scheduledDate: '2026-11-24', status: 'COMPLETED' },
  { sessionNumber: 19, title: 'BRD & user-story writing', moduleCode: 'M4', scheduledDate: '2026-11-25', status: 'COMPLETED' },
  { sessionNumber: 20, title: 'Process mapping', moduleCode: 'M4', scheduledDate: '2026-11-26', status: 'COMPLETED' },
  { sessionNumber: 21, title: 'Backlog prioritization', moduleCode: 'M4', scheduledDate: '2026-11-27', status: 'COMPLETED' },
  { sessionNumber: 22, title: 'UAT facilitation', moduleCode: 'M4', scheduledDate: '2026-11-30', status: 'COMPLETED' },
  { sessionNumber: 23, title: 'Data Cloud architecture', moduleCode: 'M5', scheduledDate: '2026-12-01', status: 'COMPLETED' },
  { sessionNumber: 24, title: 'Data streams & ingestion', moduleCode: 'M5', scheduledDate: '2026-12-02', status: 'COMPLETED' },
  { sessionNumber: 25, title: 'Data model harmonization', moduleCode: 'M5', scheduledDate: '2026-12-03', status: 'COMPLETED' },
  { sessionNumber: 26, title: 'Identity resolution', moduleCode: 'M5', scheduledDate: '2026-12-04', status: 'COMPLETED' },
  { sessionNumber: 27, title: 'Calculated insights & segments', moduleCode: 'M5', scheduledDate: '2026-12-07', status: 'COMPLETED' },
  { sessionNumber: 28, title: 'Activation to Sales Cloud', moduleCode: 'M5', scheduledDate: '2026-12-08', status: 'COMPLETED' },
  { sessionNumber: 29, title: 'Connecting & shaping data', moduleCode: 'M6', scheduledDate: '2026-12-09', status: 'UPCOMING' },
  { sessionNumber: 30, title: 'Calculated fields', moduleCode: 'M6', scheduledDate: '2026-12-10', status: 'UPCOMING' },
  { sessionNumber: 31, title: 'Dashboard design', moduleCode: 'M6', scheduledDate: '2026-12-11', status: 'UPCOMING' },
  { sessionNumber: 46, title: 'Doubt-clearing & Q&A session', moduleCode: 'M5', scheduledDate: '2026-12-12', status: 'UPCOMING' },
  { sessionNumber: 32, title: 'Data storytelling', moduleCode: 'M6', scheduledDate: '2026-12-14', status: 'UPCOMING' },
  { sessionNumber: 33, title: 'Analytics workshop', moduleCode: 'M6', scheduledDate: '2026-12-15', status: 'UPCOMING' },
  { sessionNumber: 34, title: 'Agentforce overview', moduleCode: 'M7', scheduledDate: '2026-12-16', status: 'UPCOMING' },
  { sessionNumber: 35, title: 'Agent Builder basics', moduleCode: 'M7', scheduledDate: '2026-12-17', status: 'UPCOMING' },
  { sessionNumber: 36, title: 'Topics & actions', moduleCode: 'M7', scheduledDate: '2026-12-18', status: 'UPCOMING' },
  { sessionNumber: 47, title: 'Certification exam-readiness coaching', moduleCode: 'M5', scheduledDate: '2026-12-19', status: 'UPCOMING' },
  { sessionNumber: 37, title: 'Grounding with Data Cloud', moduleCode: 'M7', scheduledDate: '2026-12-21', status: 'UPCOMING' },
  { sessionNumber: 38, title: 'Guardrails & testing', moduleCode: 'M7', scheduledDate: '2026-12-22', status: 'UPCOMING' },
  { sessionNumber: 39, title: 'Prompt templates in Flow', moduleCode: 'M7', scheduledDate: '2026-12-23', status: 'UPCOMING' },
  { sessionNumber: 40, title: 'Apex & Flow orchestration', moduleCode: 'M7', scheduledDate: '2026-12-24', status: 'UPCOMING' },
  { sessionNumber: 41, title: 'AI governance & responsible rollout', moduleCode: 'M8', scheduledDate: '2026-12-26', status: 'UPCOMING' },
  { sessionNumber: 42, title: 'Measuring AI ROI & adoption', moduleCode: 'M8', scheduledDate: '2026-12-28', status: 'UPCOMING' },
  { sessionNumber: 43, title: 'Agentforce change management', moduleCode: 'M8', scheduledDate: '2026-12-29', status: 'UPCOMING' },
  { sessionNumber: 44, title: 'Capstone architecture & build sprint', moduleCode: 'M9', scheduledDate: '2026-12-30', status: 'UPCOMING' },
  { sessionNumber: 45, title: 'Final capstone evaluation & showcase', moduleCode: 'M9', scheduledDate: '2026-12-31', status: 'UPCOMING' },
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toIsoDay(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatSessionDateLabel(isoDate: string): string {
  const [y, m, d] = String(isoDate || '2026-12-09').split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
  const wd = WEEKDAYS[dt.getUTCDay()] || 'Mon';
  const mon = SHORT_MONTHS[dt.getUTCMonth()] || 'Dec';
  return `${wd}, ${dt.getUTCDate()} ${mon} ${dt.getUTCFullYear()}`;
}

export function extractTimeRange(description?: string | null): string {
  if (!description) return '7:00 AM – 9:00 AM';
  if (/evening|4[\s–-]*6\s*pm/i.test(description)) return '4:00 PM – 6:00 PM';
  if (/afternoon|2[\s–-]*4\s*pm/i.test(description)) return '2:00 PM – 4:00 PM';
  return '7:00 AM – 9:00 AM';
}

export function format24hTo12h(hhmm?: string | null): string {
  const raw = String(hhmm || '').trim();
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(raw);
  if (!match) return raw;
  const h = Number(match[1]);
  const m = match[2];
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${m} ${suffix}`;
}

export function buildTimeRange(startTime?: string, endTime?: string, fallback?: string): string {
  if (startTime && endTime) {
    return `${format24hTo12h(startTime)} – ${format24hTo12h(endTime)}`;
  }
  return fallback || '7:00 AM – 9:00 AM';
}

export function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function normalizeSessionStatus(val?: string): SessionStatusType | 'ALL' {
  const clean = String(val || 'ALL').trim().toUpperCase();
  if (clean === 'UPCOMING') return 'UPCOMING';
  if (clean === 'COMPLETED') return 'COMPLETED';
  if (clean === 'LIVE' || clean === 'LIVE_NOW') return 'LIVE';
  if (clean === 'CANCELLED' || clean === 'CANCELED') return 'CANCELLED';
  return 'ALL';
}

export function getModuleOptions() {
  return Object.entries(SESSION_MODULE_INFO).map(([code, name]) => ({
    code,
    name,
    label: `${code} · ${name}`,
  }));
}

export function computeSessionsAndSummary(params: {
  batches: Array<{
    id: string;
    code: string;
    name: string;
    description?: string | null;
    collegeId?: string;
    college?: { id: string; code: string; name: string } | null;
    trainerId?: string | null;
    trainer?: { id: string; fullName: string } | null;
  }>;
  students: Array<{
    id: string;
    batchId: string;
    status: RecordStatus | string;
  }>;
  settingsMap: Map<string, any>;
  now?: Date;
}) {
  const now = params.now || new Date();
  const todayIso = toIsoDay(now);
  const sevenDaysEndIso = toIsoDay(new Date(now.getTime() + 7 * 86_400_000));

  const studentsByBatch = new Map<string, typeof params.students>();
  for (const st of params.students) {
    const list = studentsByBatch.get(st.batchId) || [];
    list.push(st);
    studentsByBatch.set(st.batchId, list);
  }

  const rows: any[] = [];
  let completedAttendanceSum = 0;
  let completedAttendanceCount = 0;

  for (const batch of params.batches) {
    const customSessions = params.settingsMap.get(`batch_sessions:${batch.id}`);
    const templateRows =
      Array.isArray(customSessions) && customSessions.length > 0
        ? customSessions.map((r: any, idx: number) => ({
            sessionNumber: Number(r.sessionNumber || idx + 1),
            title: String(r.title || `Session ${idx + 1}`),
            moduleCode: String(r.moduleCode || 'M1').toUpperCase(),
            scheduledDate: String(r.scheduledDate || '2026-12-09').slice(0, 10),
            timeRange: r.timeRange ? String(r.timeRange) : undefined,
            startTime: r.startTime ? String(r.startTime) : undefined,
            endTime: r.endTime ? String(r.endTime) : undefined,
            trainerId: r.trainerId ? String(r.trainerId) : undefined,
            trainerName: r.trainerName ? String(r.trainerName) : undefined,
            materials: r.materials ? String(r.materials) : undefined,
            description: r.description ? String(r.description) : undefined,
            status:
              normalizeSessionStatus(r.status) === 'ALL'
                ? ('UPCOMING' as const)
                : (normalizeSessionStatus(r.status) as SessionStatusType),
          }))
        : BASE_SESSION_TEMPLATES;

    const batchStudents = studentsByBatch.get(batch.id) || [];
    const defaultTimeRange = extractTimeRange(batch.description);
    const defaultTrainerName = batch.trainer?.fullName || 'Assigned Trainer';

    for (const sess of templateRows) {
      const modTitle = SESSION_MODULE_INFO[sess.moduleCode] || 'Curriculum Module';
      let attendedCount = 0;
      let markedCount = 0;

      if (sess.status === 'COMPLETED' && batchStudents.length > 0) {
        for (const st of batchStudents) {
          const rawAtt = params.settingsMap.get(`student_attendance:${st.id}`) || {};
          const explicit = rawAtt[String(sess.sessionNumber)] || rawAtt[sess.title];
          if (explicit === 'Present' || explicit === 'Late') {
            attendedCount += 1;
            markedCount += 1;
          } else if (explicit === 'Absent') {
            markedCount += 1;
          } else if (!explicit && Object.keys(rawAtt).length === 0) {
            markedCount += 1;
            if (st.status === RecordStatus.ACTIVE && sess.sessionNumber % 7 !== 0) {
              attendedCount += 1;
            }
          }
        }
      }

      const attendancePct =
        sess.status === 'COMPLETED' && markedCount > 0
          ? Math.round((attendedCount / markedCount) * 100)
          : null;

      if (attendancePct !== null) {
        completedAttendanceSum += attendancePct;
        completedAttendanceCount += 1;
      }

      const resolvedTimeRange =
        (sess as any).timeRange ||
        buildTimeRange((sess as any).startTime, (sess as any).endTime, defaultTimeRange);

      rows.push({
        id: `${batch.id}:${sess.sessionNumber}`,
        collegeId: batch.college?.id || batch.collegeId || null,
        collegeCode: batch.college?.code || '',
        collegeName: batch.college?.name || '',
        batchId: batch.id,
        batchCode: batch.code,
        batchName: batch.name,
        sessionNumber: sess.sessionNumber,
        title: sess.title,
        moduleCode: sess.moduleCode,
        moduleName: modTitle,
        moduleLabel: `${sess.moduleCode} · ${modTitle}`,
        scheduledDate: sess.scheduledDate,
        dateLabel: formatSessionDateLabel(sess.scheduledDate),
        timeRange: resolvedTimeRange,
        startTime: (sess as any).startTime || null,
        endTime: (sess as any).endTime || null,
        trainerId: (sess as any).trainerId || batch.trainerId || batch.trainer?.id || null,
        trainerName: (sess as any).trainerName || defaultTrainerName,
        materials: (sess as any).materials || '',
        description: (sess as any).description || '',
        status: sess.status,
        attendancePct,
        attendedCount,
        totalStudentsCount: batchStudents.length,
      });
    }
  }

  const totalSessions = rows.length;
  const completedSessions = rows.filter((r) => r.status === 'COMPLETED').length;
  const upcomingSessions = rows.filter(
    (r) => r.status === 'UPCOMING' || r.status === 'LIVE',
  ).length;
  const cancelledSessions = rows.filter((r) => r.status === 'CANCELLED').length;
  const todayCount = rows.filter((r) => r.scheduledDate === todayIso).length;
  const next7DaysCount = rows.filter(
    (r) =>
      (r.status === 'UPCOMING' || r.status === 'LIVE') &&
      r.scheduledDate >= todayIso &&
      r.scheduledDate <= sevenDaysEndIso,
  ).length;
  const deliveredPct =
    totalSessions > 0 ? Math.round((completedSessions / totalSessions) * 100) : 0;
  const avgAttendancePct =
    completedAttendanceCount > 0
      ? Math.round(completedAttendanceSum / completedAttendanceCount)
      : 0;

  return {
    rows,
    summary: {
      todayCount,
      next7DaysCount,
      totalSessions,
      completedSessions,
      upcomingSessions,
      cancelledSessions,
      deliveredPct,
      avgAttendancePct,
    },
  };
}

export function filterAndSortSessionRows(rows: any[], query: SessionListQuery) {
  const statusFilter = normalizeSessionStatus(query.status);
  const modFilter = String(query.moduleCode || 'all').trim().toUpperCase();
  const dateFilter = String(query.date || '').trim();
  const search = String(query.search || '').trim().toLowerCase();

  let filtered = rows.filter((r) => {
    if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
    if (modFilter !== 'ALL' && modFilter !== '' && r.moduleCode !== modFilter) return false;
    if (dateFilter && r.scheduledDate !== dateFilter) return false;
    if (search) {
      const hit =
        r.title.toLowerCase().includes(search) ||
        r.trainerName.toLowerCase().includes(search) ||
        r.batchCode.toLowerCase().includes(search) ||
        r.moduleLabel.toLowerCase().includes(search) ||
        `#${r.sessionNumber}`.includes(search);
      if (!hit) return false;
    }
    return true;
  });

  const sortBy = String(query.sortBy || 'scheduledDate');
  const dir = String(query.sortOrder || 'asc').toLowerCase() === 'desc' ? -1 : 1;

  filtered = [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'batch':
        return dir * a.batchCode.localeCompare(b.batchCode);
      case 'session':
        return dir * (a.sessionNumber - b.sessionNumber);
      case 'trainer':
        return dir * a.trainerName.localeCompare(b.trainerName);
      case 'status':
        return dir * a.status.localeCompare(b.status);
      case 'attendance':
        return dir * ((a.attendancePct ?? -1) - (b.attendancePct ?? -1));
      case 'scheduledDate':
      default: {
        const cmp = a.scheduledDate.localeCompare(b.scheduledDate);
        if (cmp !== 0) return dir * cmp;
        const bCmp = a.batchCode.localeCompare(b.batchCode);
        return bCmp !== 0 ? bCmp : a.sessionNumber - b.sessionNumber;
      }
    }
  });

  return filtered;
}
