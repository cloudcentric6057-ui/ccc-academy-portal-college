import React from 'react';
import { Calendar, Check, Clock, Layers } from 'lucide-react';
import SessionStatCard from './SessionStatCard.jsx';

export default function SessionStatsCards({ stats }) {
  const attended = stats?.attendedCount ?? 0;
  const missed = stats?.missedCount ?? 0;
  const late = stats?.lateCount ?? 0;
  const attendancePct = stats?.attendancePct;
  const meetsCert = Boolean(stats?.meetsCertificateRequirement);
  const upcoming = stats?.upcomingCount ?? 0;
  const completed = stats?.completedCount ?? 0;
  const totalSyllabus = stats?.totalSyllabusSessions ?? Math.max(completed, 45);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <SessionStatCard
        icon={Check}
        iconBg="bg-[#E7F8EE]"
        iconColor="text-[#16A34A]"
        label="Sessions attended"
        value={String(attended)}
        subtext={`${missed} missed · ${late} late`}
      />
      <SessionStatCard
        icon={Calendar}
        iconBg="bg-[#F3E8FF]"
        iconColor="text-[#9333EA]"
        label="Attendance"
        value={attendancePct !== null && attendancePct !== undefined ? `${attendancePct}%` : '—'}
        subtext={
          attendancePct !== null && attendancePct !== undefined
            ? meetsCert
              ? 'Meets 80%+ certificate requirement'
              : 'Needs 80%+ for certificate'
            : 'No sessions marked yet'
        }
        subtextTone={
          attendancePct !== null && attendancePct !== undefined
            ? meetsCert
              ? 'success'
              : 'warning'
            : 'default'
        }
      />
      <SessionStatCard
        icon={Clock}
        iconBg="bg-[#E8F2FF]"
        iconColor="text-[#1A6FE0]"
        label="Upcoming"
        value={String(upcoming)}
        subtext="sessions scheduled"
      />
      <SessionStatCard
        icon={Layers}
        iconBg="bg-[#FEF3C7]"
        iconColor="text-[#D97706]"
        label="Completed"
        value={String(completed)}
        subtext={`of ${totalSyllabus} total`}
      />
    </div>
  );
}
