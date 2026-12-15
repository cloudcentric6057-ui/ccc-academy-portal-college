import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthenticatedContextUser } from '../../common/decorators/auth.decorators';

export type SessionStatus = 'UPCOMING' | 'COMPLETED';
export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Not marked';

export interface SessionResourceItem {
  id: string;
  title: string;
  type: 'readings' | 'videos' | 'assignments';
  duration?: string;
  url?: string | null;
  summary: string;
}

export interface StudentSessionRecord {
  id: string;
  sessionNumber: number;
  title: string;
  moduleCode: string;
  moduleName: string;
  scheduledDate: string; // YYYY-MM-DD
  dayNumber: string;
  monthLabel: string;
  dayOfWeek: string;
  fullDateLabel: string;
  timeRange: string;
  mode: string;
  trainerName: string;
  status: SessionStatus;
  attendanceStatus: AttendanceStatus;
  resources: {
    readings: SessionResourceItem[];
    videos: SessionResourceItem[];
    assignments: SessionResourceItem[];
  };
}

interface ModuleDefinition {
  title: string;
  subtitle: string;
}

const MODULE_META: Record<string, ModuleDefinition> = {
  M1: {
    title: 'Module 1 · Salesforce Platform Foundations',
    subtitle: 'Platform architecture & CRM fundamentals · Salesforce Certified Associate',
  },
  M2: {
    title: 'Module 2 · Salesforce Administrator Essentials',
    subtitle: 'Setup, security model, declarative automation · Salesforce Certified Administrator',
  },
  M3: {
    title: 'Module 3 · Salesforce CRM — Sales Cloud',
    subtitle: 'Lead-to-opportunity, forecasting, territory & quota · Salesforce Certified Sales Representative',
  },
  M4: {
    title: 'Module 4 · Business Analysis Essentials',
    subtitle: 'Requirements, BRD/user stories, process mapping · Salesforce Certified Business Analyst',
  },
  M5: {
    title: 'Module 5 · Data Cloud — Enterprise Data & BI',
    subtitle: 'Data harmonization, identity resolution, segments · Salesforce Certified Data Cloud Consultant',
  },
  M6: {
    title: 'Module 6 · Data Analytics & Visualization',
    subtitle: 'Dashboards, calculations, data storytelling · Tableau Desktop Specialist',
  },
  M7: {
    title: 'Module 7 · Agentforce — AI Agent Building',
    subtitle: 'Agent Builder, topics/actions, grounding, testing · Salesforce Certified Agentforce Specialist',
  },
  M8: {
    title: 'Module 8 · AI for Managers with Agentforce',
    subtitle: 'Responsible AI, governance, ROI & adoption · Salesforce Certified AI Associate',
  },
  M9: {
    title: 'Module 9 · Capstone Project (Declarative)',
    subtitle: 'End-to-end configured business scenario · Capstone evaluation',
  },
};

const UPCOMING_PLAN: Array<[number, string, string, string]> = [
  [29, 'Connecting & shaping data', 'M6', '2026-12-09'],
  [30, 'Calculated fields', 'M6', '2026-12-10'],
  [31, 'Dashboard design', 'M6', '2026-12-11'],
  [46, 'Doubt-clearing & Q&A session', 'M5', '2026-12-12'],
  [32, 'Data storytelling', 'M6', '2026-12-14'],
  [33, 'Analytics workshop', 'M6', '2026-12-15'],
  [34, 'Agentforce overview', 'M7', '2026-12-16'],
  [35, 'Agent Builder basics', 'M7', '2026-12-17'],
  [36, 'Topics & actions', 'M7', '2026-12-18'],
  [47, 'Certification exam-readiness coaching', 'M5', '2026-12-19'],
  [37, 'Grounding with Data Cloud', 'M7', '2026-12-21'],
  [38, 'Guardrails & testing', 'M7', '2026-12-22'],
  [39, 'Prompt templates in Flow', 'M7', '2026-12-23'],
  [40, 'Apex & Flow orchestration', 'M7', '2026-12-24'],
  [41, 'AI governance & responsible rollout', 'M8', '2026-12-26'],
  [42, 'Measuring AI ROI & adoption', 'M8', '2026-12-28'],
  [43, 'Agentforce change management', 'M8', '2026-12-29'],
  [44, 'Capstone architecture & build sprint', 'M9', '2026-12-30'],
  [45, 'Final capstone evaluation & showcase', 'M9', '2026-12-31'],
];

const COMPLETED_PLAN: Array<[number, string, string, string, AttendanceStatus]> = [
  [1, 'Salesforce platform & ecosystem overview', 'M1', '2026-10-30', 'Present'],
  [2, 'Sales & Service Cloud, navigation', 'M1', '2026-11-02', 'Present'],
  [3, 'Data model basics: objects, fields, records', 'M1', '2026-11-03', 'Present'],
  [4, 'Career paths & Trailhead onboarding', 'M1', '2026-11-04', 'Present'],
  [5, 'Setup, users & company settings', 'M2', '2026-11-05', 'Present'],
  [6, 'Profiles, roles & permission sets', 'M2', '2026-11-06', 'Present'],
  [7, 'Objects, fields & relationships', 'M2', '2026-11-09', 'Present'],
  [8, 'Page layouts & Lightning App Builder', 'M2', '2026-11-10', 'Absent'],
  [9, 'Flow Builder automation', 'M2', '2026-11-11', 'Present'],
  [10, 'Reports & dashboards', 'M2', '2026-11-12', 'Absent'],
  [11, 'Sandboxes & Admin review', 'M2', '2026-11-13', 'Present'],
  [12, 'Lead management & conversion', 'M3', '2026-11-16', 'Absent'],
  [13, 'Accounts, contacts & opportunities', 'M3', '2026-11-17', 'Present'],
  [14, 'Pipeline & Path management', 'M3', '2026-11-18', 'Present'],
  [15, 'Sales forecasting', 'M3', '2026-11-19', 'Present'],
  [16, 'Quotes & products', 'M3', '2026-11-20', 'Present'],
  [17, 'Territory & quota planning', 'M3', '2026-11-23', 'Present'],
  [18, 'Stakeholder discovery', 'M4', '2026-11-24', 'Present'],
  [19, 'BRD & user-story writing', 'M4', '2026-11-25', 'Present'],
  [20, 'Process mapping', 'M4', '2026-11-26', 'Present'],
  [21, 'Backlog prioritization', 'M4', '2026-11-27', 'Present'],
  [22, 'UAT facilitation', 'M4', '2026-11-30', 'Present'],
  [23, 'Data Cloud architecture', 'M5', '2026-12-01', 'Present'],
  [24, 'Data streams & ingestion', 'M5', '2026-12-02', 'Absent'],
  [25, 'Data model harmonization', 'M5', '2026-12-03', 'Present'],
  [26, 'Identity resolution', 'M5', '2026-12-04', 'Present'],
  [27, 'Calculated insights & segments', 'M5', '2026-12-07', 'Absent'],
  [28, 'Activation to Sales Cloud', 'M5', '2026-12-08', 'Not marked'],
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTHS_TITLE = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDateMeta(isoDate: string) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayNumber = String(dt.getUTCDate());
  const monthIdx = dt.getUTCMonth();
  const dayOfWeek = WEEKDAYS[dt.getUTCDay()] || 'Mon';
  return {
    dayNumber,
    monthLabel: MONTHS[monthIdx] || 'DEC',
    dayOfWeek,
    fullDateLabel: `${dayOfWeek}, ${dayNumber} ${MONTHS_TITLE[monthIdx] || 'Dec'} ${dt.getUTCFullYear()}`,
  };
}

function buildResources(sessionNumber: number, title: string, moduleCode: string) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return {
    readings: [
      {
        id: `read-${sessionNumber}-1`,
        title: `${title} — Study Guide`,
        type: 'readings' as const,
        duration: '12 min read',
        url: `https://trailhead.salesforce.com/en/search/learning?keywords=${encodeURIComponent(title)}`,
        summary: `Core concepts, glossary, and Trailhead alignment notes for Session #${sessionNumber} (${moduleCode}).`,
      },
      {
        id: `read-${sessionNumber}-2`,
        title: `Salesforce Implementation Checklist: ${title}`,
        type: 'readings' as const,
        duration: '8 min read',
        url: `https://help.salesforce.com/s/search-result#q=${encodeURIComponent(title)}`,
        summary: `Step-by-step configuration reference to verify in your assigned practice Sandbox.`,
      },
    ],
    videos: [
      {
        id: `vid-${sessionNumber}-1`,
        title: `Session #${sessionNumber} Walkthrough — ${title}`,
        type: 'videos' as const,
        duration: '42 min',
        url: `https://www.salesforce.com/plus/search?q=${encodeURIComponent(slug)}`,
        summary: `Trainer-guided concept explanation and live Sandbox build demonstration.`,
      },
    ],
    assignments: [
      {
        id: `asg-${sessionNumber}-1`,
        title: `Hands-on Lab #${sessionNumber}: ${title}`,
        type: 'assignments' as const,
        duration: 'Due next session',
        url: null,
        summary: `Complete the declarative build tasks in your assigned Sandbox org and verify record counts in My Salesforce Data.`,
      },
    ],
  };
}

@Injectable()
export class StudentSessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async getStudentSessions(user: AuthenticatedContextUser) {
    if (!user.studentId) throw new NotFoundException('Student profile not found.');

    const student = await this.prisma.student.findUnique({
      where: { id: user.studentId },
      include: {
        user: { select: { id: true, fullName: true, email: true } },
        college: { select: { id: true, name: true, code: true } },
        course: { select: { id: true, name: true, code: true, description: true } },
        batch: {
          select: {
            id: true,
            name: true,
            code: true,
            startDate: true,
            endDate: true,
            description: true,
            trainer: { select: { id: true, fullName: true, email: true } },
            course: { select: { id: true, name: true, code: true, description: true } },
          },
        },
        trainer: { select: { id: true, fullName: true, email: true } },
      },
    });
    if (!student) throw new NotFoundException('Student profile not found.');

    const batchCode = student.batch?.code || 'SRM-CHN-B1';
    const trainerName =
      student.trainer?.fullName || student.batch?.trainer?.fullName || 'Karthik Raman';
    const scheduleLabel =
      (student.batch?.description && student.batch.description.match(/\(([^)]+)\)|Morning[^·\n]*/i)?.[0]) ||
      'Morning (7–9 AM)';
    const timeRangeDefault = '7:00 AM–9:00 AM';

    let storedSessionsRaw: any = null;
    let storedAttendanceRaw: any = null;
    if (this.prisma.systemSetting?.findMany) {
      const settings = await this.prisma.systemSetting
        .findMany({
          where: {
            key: {
              in: [
                `batch_sessions:${student.batchId}`,
                `student_attendance:${student.id}`,
              ],
            },
          },
        })
        .catch(() => []);
      for (const s of settings) {
        if (s.key === `batch_sessions:${student.batchId}`) storedSessionsRaw = s.value;
        if (s.key === `student_attendance:${student.id}`) storedAttendanceRaw = s.value;
      }
    }

    const attendanceMap = new Map<string, AttendanceStatus>();
    if (storedAttendanceRaw && typeof storedAttendanceRaw === 'object') {
      for (const [k, v] of Object.entries(storedAttendanceRaw)) {
        if (v === 'Present' || v === 'Absent' || v === 'Late' || v === 'Not marked') {
          attendanceMap.set(k, v);
        }
      }
    }

    let sessions: StudentSessionRecord[];
    let source: 'DATABASE_SETTINGS' | 'CURRICULUM_SCHEDULE' = 'CURRICULUM_SCHEDULE';

    if (Array.isArray(storedSessionsRaw) && storedSessionsRaw.length > 0) {
      source = 'DATABASE_SETTINGS';
      sessions = storedSessionsRaw.map((row: any, idx: number) => {
        const isoDate = String(row.scheduledDate || '2026-12-09').slice(0, 10);
        const meta = formatDateMeta(isoDate);
        const id = String(row.id || `session-${row.sessionNumber || idx + 1}`);
        const num = Number(row.sessionNumber || idx + 1);
        const modCode = String(row.moduleCode || 'M1');
        const status: SessionStatus =
          String(row.status || '').toUpperCase() === 'COMPLETED' ? 'COMPLETED' : 'UPCOMING';
        const att =
          attendanceMap.get(id) ||
          (row.attendanceStatus as AttendanceStatus) ||
          'Not marked';

        return {
          id,
          sessionNumber: num,
          title: String(row.title || `Session ${num}`),
          moduleCode: modCode,
          moduleName: String(row.moduleName || MODULE_META[modCode]?.title || modCode),
          scheduledDate: isoDate,
          dayNumber: row.dayNumber || meta.dayNumber,
          monthLabel: row.monthLabel || meta.monthLabel,
          dayOfWeek: row.dayOfWeek || meta.dayOfWeek,
          fullDateLabel: row.fullDateLabel || meta.fullDateLabel,
          timeRange: String(row.timeRange || timeRangeDefault),
          mode: String(row.mode || 'On-campus'),
          trainerName: String(row.trainerName || trainerName),
          status,
          attendanceStatus: att,
          resources:
            row.resources && typeof row.resources === 'object'
              ? row.resources
              : buildResources(num, String(row.title || `Session ${num}`), modCode),
        };
      });
    } else {
      const completedRecords: StudentSessionRecord[] = COMPLETED_PLAN.map(
        ([num, title, modCode, isoDate, defaultAtt]) => {
          const meta = formatDateMeta(isoDate);
          const id = `sess-${num}`;
          return {
            id,
            sessionNumber: num,
            title,
            moduleCode: modCode,
            moduleName: MODULE_META[modCode]?.title || modCode,
            scheduledDate: isoDate,
            dayNumber: meta.dayNumber,
            monthLabel: meta.monthLabel,
            dayOfWeek: meta.dayOfWeek,
            fullDateLabel: meta.fullDateLabel,
            timeRange: timeRangeDefault,
            mode: 'On-campus',
            trainerName,
            status: 'COMPLETED',
            attendanceStatus: attendanceMap.get(id) || defaultAtt,
            resources: buildResources(num, title, modCode),
          };
        },
      );

      const upcomingRecords: StudentSessionRecord[] = UPCOMING_PLAN.map(
        ([num, title, modCode, isoDate]) => {
          const meta = formatDateMeta(isoDate);
          const id = `sess-${num}`;
          return {
            id,
            sessionNumber: num,
            title,
            moduleCode: modCode,
            moduleName: MODULE_META[modCode]?.title || modCode,
            scheduledDate: isoDate,
            dayNumber: meta.dayNumber,
            monthLabel: meta.monthLabel,
            dayOfWeek: meta.dayOfWeek,
            fullDateLabel: meta.fullDateLabel,
            timeRange: timeRangeDefault,
            mode: 'On-campus',
            trainerName,
            status: 'UPCOMING',
            attendanceStatus: 'Not marked',
            resources: buildResources(num, title, modCode),
          };
        },
      );

      sessions = [...completedRecords, ...upcomingRecords];
    }

    const upcoming = [...sessions]
      .filter((s) => s.status === 'UPCOMING')
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate) || a.sessionNumber - b.sessionNumber);

    const completed = [...sessions]
      .filter((s) => s.status === 'COMPLETED')
      .sort((a, b) => b.scheduledDate.localeCompare(a.scheduledDate) || b.sessionNumber - a.sessionNumber);

    const attendanceHistory = completed.filter((s) => s.attendanceStatus !== 'Not marked');

    const attendedCount = attendanceHistory.filter((s) => s.attendanceStatus === 'Present').length;
    const missedCount = attendanceHistory.filter((s) => s.attendanceStatus === 'Absent').length;
    const lateCount = attendanceHistory.filter((s) => s.attendanceStatus === 'Late').length;
    const markedCount = attendanceHistory.length;

    const attendancePct =
      markedCount > 0 ? Math.floor(((attendedCount + lateCount) / markedCount) * 100) : null;
    const meetsCertificateRequirement = attendancePct !== null && attendancePct >= 80;

    const coreSyllabusCount = sessions.filter((s) => s.sessionNumber <= 45).length || sessions.length;

    const nextModCode = upcoming[0]?.moduleCode || null;

    // Group dynamically by module ordered M1..M9
    const moduleMap = new Map<
      string,
      {
        moduleCode: string;
        moduleName: string;
        subtitle: string;
        totalSessions: number;
        completedSessions: number;
        upcomingSessions: number;
        hours: number;
        attendedCount: number;
        markedCount: number;
        state: 'completed' | 'active' | 'upcoming';
        sessions: StudentSessionRecord[];
      }
    >();

    const orderedForCurriculum = [...sessions].sort((a, b) => {
      const mA = Number(a.moduleCode.replace(/\D/g, '')) || 99;
      const mB = Number(b.moduleCode.replace(/\D/g, '')) || 99;
      if (mA !== mB) return mA - mB;
      return a.sessionNumber - b.sessionNumber;
    });

    for (const s of orderedForCurriculum) {
      const meta = MODULE_META[s.moduleCode];
      const existing = moduleMap.get(s.moduleCode) || {
        moduleCode: s.moduleCode,
        moduleName: meta?.title || s.moduleName,
        subtitle: meta?.subtitle || '',
        totalSessions: 0,
        completedSessions: 0,
        upcomingSessions: 0,
        hours: 0,
        attendedCount: 0,
        markedCount: 0,
        state: 'upcoming' as const,
        sessions: [],
      };
      existing.totalSessions += 1;
      existing.hours += 2;
      if (s.status === 'COMPLETED') {
        existing.completedSessions += 1;
        if (s.attendanceStatus !== 'Not marked') {
          existing.markedCount += 1;
          if (s.attendanceStatus === 'Present' || s.attendanceStatus === 'Late') {
            existing.attendedCount += 1;
          }
        }
      } else {
        existing.upcomingSessions += 1;
      }
      existing.sessions.push(s);
      moduleMap.set(s.moduleCode, existing);
    }

    const curriculum = Array.from(moduleMap.values()).map((mod) => {
      // M5 in reference has 6 completed / 8 total -> 12 hrs scheduled for core or hours*2, keep totalSessions * 2 (or core <= 45 hours)
      const isCompleted = mod.totalSessions > 0 && mod.completedSessions >= mod.totalSessions;
      const isActive = !isCompleted && (mod.completedSessions > 0 || mod.moduleCode === nextModCode);
      const state: 'completed' | 'active' | 'upcoming' = isCompleted
        ? 'completed'
        : isActive
        ? 'active'
        : 'upcoming';

      const coreModuleSessions = mod.sessions.filter((s) => s.sessionNumber <= 45).length;
      const hours = (coreModuleSessions || mod.totalSessions) * 2;

      return {
        ...mod,
        hours,
        state,
      };
    });

    return {
      source,
      student: {
        id: student.id,
        fullName: student.fullName,
        batchCode,
        batchName: student.batch?.name || batchCode,
        courseName: student.course?.name || student.batch?.course?.name || 'Salesforce Trailhead Academy',
        scheduleLabel,
        trainerName,
      },
      stats: {
        attendedCount,
        missedCount,
        lateCount,
        markedCount,
        attendancePct,
        meetsCertificateRequirement,
        upcomingCount: upcoming.length,
        completedCount: completed.length,
        totalSyllabusSessions: coreSyllabusCount,
      },
      nextSession: upcoming[0] || null,
      lastSession: completed[0] || null,
      upcoming,
      completed,
      attendanceHistory,
      curriculum,
    };
  }
}
