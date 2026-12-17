import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Database,
  RefreshCw,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { dashboardService, authService, salesforceService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import Modal from '../../components/common/Modal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { SkeletonCards } from '../../components/common/Skeleton.jsx';
import { btnClass } from '../../utils/uiClasses.js';
import SalesforceVerificationBanner from '../../components/common/SalesforceVerificationBanner.jsx';
import { isSfVerified, normalizeSfConnection } from '../../utils/salesforceVerification.js';
import StudentWelcomeBanner from '../../components/student-dashboard/StudentWelcomeBanner.jsx';
import StudentStatsCards from '../../components/student-dashboard/StudentStatsCards.jsx';
import SandboxLoginChart from '../../components/student-dashboard/SandboxLoginChart.jsx';
import ProgrammeProgress from '../../components/student-dashboard/ProgrammeProgress.jsx';
import SalesforcePracticeOrg from '../../components/student-dashboard/SalesforcePracticeOrg.jsx';
import SalesforceOrgMetadata from '../../components/student-dashboard/SalesforceOrgMetadata.jsx';
import UpcomingSessions from '../../components/student-dashboard/UpcomingSessions.jsx';
import StudentLeaderboard from '../../components/student-dashboard/StudentLeaderboard.jsx';
import SalesforceModuleModal from '../../components/student-dashboard/SalesforceModuleModal.jsx';
import TrailheadProfile from '../../components/trailhead/TrailheadProfile.jsx';

function formatRelativeSync(syncedAt) {
  if (!syncedAt) return 'Not synced yet';
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(syncedAt).getTime()) / 60000));
  if (diffMin < 1) return 'Last synced just now';
  if (diffMin === 1) return 'Last synced 1 min ago';
  if (diffMin < 60) return `Last synced ${diffMin} min ago`;
  return `Last synced ${new Date(syncedAt).toLocaleString()}`;
}

function formatSessionParts(session, fallbackTrainer) {
  if (!session) return null;
  const dateObj = session.sessionDate ? new Date(session.sessionDate) : null;
  const day = dateObj && !Number.isNaN(dateObj.getTime()) ? String(dateObj.getDate()) : '--';
  const month =
    dateObj && !Number.isNaN(dateObj.getTime())
      ? dateObj.toLocaleString('en-US', { month: 'short' }).toUpperCase()
      : '---';
  const schedule = dateObj && !Number.isNaN(dateObj.getTime())
    ? `${dateObj.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}${session.timeLabel ? ` · ${session.timeLabel}` : ''}`
    : session.timeLabel || '';
  return {
    id: session.id,
    day,
    month,
    title: `${session.sessionNumber ? `#${session.sessionNumber} · ` : ''}${session.title || 'Session'}`,
    rawTitle: session.title || 'Session',
    meta: [session.moduleCode || session.moduleTitle, schedule, session.trainerName || fallbackTrainer]
      .filter(Boolean)
      .join(' · '),
    schedule,
    trainer: session.trainerName || fallbackTrainer || '--',
    status: session.status === 'COMPLETED' ? 'Completed' : session.status === 'CANCELLED' ? 'Cancelled' : 'Upcoming',
  };
}

const AVATAR_BG_LIST = [
  'bg-[#F59E0B]',
  'bg-[#2563EB]',
  'bg-[#6366F1]',
  'bg-[#0D9488]',
  'bg-[#0891B2]',
];

export default function StudentDashboardPage() {
  const navigate = useNavigate();
  const showToast = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [connectingPkce, setConnectingPkce] = useState(false);
  const [connectingApp, setConnectingApp] = useState(false);
  const [error, setError] = useState('');

  const [sessionsModalOpen, setSessionsModalOpen] = useState(false);
  const [certificateModalOpen, setCertificateModalOpen] = useState(false);
  const [selectedMetadataModule, setSelectedMetadataModule] = useState(null);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const dash = await dashboardService.student();
      setData(dash);
    } catch (e) {
      setError(e?.message || 'Unable to load student workspace');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSyncLive = async () => {
    setSyncing(true);
    try {
      const overview = await salesforceService.sync();
      setData((prev) =>
        prev
          ? {
              ...prev,
              salesforceSummary: {
                connected: true,
                source: overview.source,
                syncStatus: overview.syncStatus,
                syncedAt: overview.syncedAt,
                durationMs: overview.durationMs,
                totalObjects: overview.counts.totalObjects,
                customObjectsCount: overview.counts.customObjects,
                standardObjectsCount: overview.counts.standardObjects,
                counts: overview.counts,
                failedModules: overview.failedModules,
                sampleObjects: overview.sampleObjects,
                recentSyncs: overview.recentSyncs,
                recentApiLogs: overview.recentApiLogs,
              },
            }
          : prev,
      );
      showToast(`Live Sandbox metadata synced (${overview.syncStatus}).`);
    } catch (e) {
      showToast(e?.message || 'Unable to refresh live Sandbox metadata.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleConnectSandbox = async () => {
    setConnectingPkce(true);
    try {
      const res = await authService.connectStudentSandbox();
      window.location.href = res.authorizationUrl;
    } catch (e) {
      showToast(e?.message || 'Unable to start Salesforce Sandbox OAuth.', 'error');
      setConnectingPkce(false);
    }
  };

  const handleVerifySandboxApp = async () => {
    setConnectingApp(true);
    try {
      const res = await authService.connectStudentSandboxApp();
      showToast(`Connected & verified ${res.sandbox?.name || 'Sandbox'} as ${res.verifiedIdentity?.username}.`);
      await load();
    } catch (e) {
      showToast(e?.message || 'Connected App verification failed.', 'error');
    } finally {
      setConnectingApp(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full space-y-5">
        <SkeletonCards count={4} />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="w-full space-y-5">
        <Card>
          <EmptyState
            icon="alert"
            title="Unable to load Sandbox Dashboard"
            msg={error || 'Verify your active enrollment and Salesforce OAuth session.'}
          />
          <div className="text-center pb-2">
            <button type="button" className={btnClass('primary')} onClick={load}>
              <Icon name="refresh" size={16} /> Retry
            </button>
          </div>
        </Card>
      </div>
    );
  }

  const {
    student,
    salesforceConnection,
    salesforceSummary,
    trailheadSummary,
    practiceOrgRecords,
    sandboxActivity,
    sessionsSummary,
    quizzes,
    batchRank,
    leaderboardPreview,
  } = data;

  const sfConn = normalizeSfConnection(salesforceConnection || salesforceSummary || student);
  const verified = sfConn.verified && isSfVerified(sfConn) && Boolean(salesforceSummary?.connected ?? sfConn.verified);

  const fullName = student?.fullName || 'Student';
  const firstName = fullName.split(' ')[0] || 'Student';
  const batchCode = student?.batch?.code || '';
  const trainerName = student?.trainer?.fullName || '';
  const syncLabel = verified && salesforceSummary?.syncedAt
    ? formatRelativeSync(salesforceSummary.syncedAt)
    : verified
      ? 'Connected · Ready to sync'
      : 'Not verified yet';

  // Sessions summary from real backend
  const sessStats = sessionsSummary?.summary || {};
  const sessionsDone = sessStats.completedSessions ?? 0;
  const totalSessions = sessStats.totalSessions ?? 0;
  const remainingSessions = Math.max(0, totalSessions - sessionsDone);
  const programmePct = totalSessions > 0 ? Math.round((sessionsDone / totalSessions) * 100) : 0;
  const attendancePct = sessStats.attendancePct ?? null;

  const rawSessions = Array.isArray(sessionsSummary?.sessions) ? sessionsSummary.sessions : [];
  const nextRaw = sessionsSummary?.nextSession || rawSessions.find((s) => s.status === 'UPCOMING') || null;
  const nextFormatted = formatSessionParts(nextRaw, trainerName);
  const upcomingRows = rawSessions
    .filter((s) => s.status !== 'COMPLETED' && s.status !== 'CANCELLED')
    .slice(0, 4)
    .map((s) => formatSessionParts(s, trainerName));
  const modalSessionsList = rawSessions.slice(0, 10).map((s) => formatSessionParts(s, trainerName));

  // Trailhead metrics (independent of Salesforce Sandbox verification)
  const thConnected = Boolean(trailheadSummary?.connected && trailheadSummary?.profile);
  const thProfile = trailheadSummary?.profile || null;
  const thRank = trailheadSummary?.rankProgress || null;
  const thPoints =
    thProfile?.totalPoints !== null && thProfile?.totalPoints !== undefined
      ? Number(thProfile.totalPoints)
      : null;
  const thBadges =
    thProfile?.totalBadges !== null && thProfile?.totalBadges !== undefined
      ? Number(thProfile.totalBadges)
      : null;

  // Salesforce Sandbox metrics (strictly gated on Sandbox OAuth verification)
  const loginSeries =
    verified && Array.isArray(sandboxActivity?.daily30Days) ? sandboxActivity.daily30Days : [];
  const practiceItems =
    verified && Array.isArray(practiceOrgRecords?.items) ? practiceOrgRecords.items : [];
  const leaderboardRows = Array.isArray(leaderboardPreview)
    ? leaderboardPreview.map((entry, idx) => ({
        rank: entry.rank,
        initials:
          entry.initials ||
          String(entry.fullName || 'ST')
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((p) => p[0].toUpperCase())
            .join(''),
        name: entry.fullName,
        sub: `${entry.batchCode || batchCode} · ${entry.trailheadRank || 'Unranked'}`,
        points: entry.trailheadPoints ?? 0,
        avatarBg: AVATAR_BG_LIST[idx % AVATAR_BG_LIST.length],
        isCurrentUser: Boolean(entry.isCurrentUser),
      }))
    : [];

  const statCards = [
    {
      label: 'Trailhead points',
      value: thPoints !== null ? thPoints.toLocaleString() : '--',
      sub: thRank?.currentRank || thProfile?.currentRank
        ? `${thRank?.currentRank || thProfile?.currentRank} rank`
        : 'Link Trailblazer in My Profile',
      icon: Award,
      iconBg: 'bg-[#EFEAFF]',
      iconColor: 'text-[#6D4AFF]',
    },
    {
      label: 'Badges earned',
      value: thBadges !== null ? thBadges.toLocaleString() : '--',
      sub: thProfile
        ? `${thProfile.totalTrailsCompleted ?? 0} trails · ${thProfile.totalSuperbadges ?? 0} superbadges`
        : 'Trailhead profile unavailable',
      icon: Star,
      iconBg: 'bg-[#FFF4DB]',
      iconColor: 'text-[#C87D00]',
    },
    {
      label: 'Sandbox logins (30 days)',
      value:
        verified && sandboxActivity?.last30Days !== null && sandboxActivity?.last30Days !== undefined
          ? String(sandboxActivity.last30Days)
          : '--',
      sub: !verified
        ? 'Verify Sandbox to unlock'
        : `${sandboxActivity?.total ?? 0} total`,
      icon: Activity,
      iconBg: 'bg-[#E6F0FE]',
      iconColor: 'text-[#1A6FE0]',
    },
    {
      label: 'Attendance',
      value: attendancePct !== null && attendancePct !== undefined ? `${attendancePct}%` : '--',
      sub:
        attendancePct !== null && attendancePct !== undefined
          ? attendancePct >= 80
            ? 'Meets 80%+ for certificate'
            : 'Below 80% requirement'
          : 'No sessions recorded yet',
      subClassName: attendancePct !== null && attendancePct >= 80 ? 'text-[#0B7A50] font-semibold' : undefined,
      icon: CalendarCheck,
      iconBg: 'bg-[#E1F5EC]',
      iconColor: 'text-[#0B7A50]',
    },
    {
      label: 'Batch rank',
      value: batchRank?.rank != null ? `#${batchRank.rank}` : '--',
      sub: batchRank?.batchSize
        ? `of ${batchRank.batchSize} in ${batchRank.batchCode || batchCode}`
        : 'No batch peers ranked yet',
      icon: Trophy,
      iconBg: 'bg-[#FDEAEA]',
      iconColor: 'text-[#D63B43]',
    },
    {
      label: 'Salesforce records',
      value:
        verified && practiceOrgRecords?.totalRecords !== undefined
          ? Number(practiceOrgRecords.totalRecords).toLocaleString()
          : '--',
      sub: !verified
        ? 'Verify Sandbox to unlock'
        : practiceOrgRecords
          ? `${practiceOrgRecords.leadsCount ?? 0} leads created`
          : 'No records synced yet',
      icon: Database,
      iconBg: 'bg-[#DFF5F7]',
      iconColor: 'text-[#0C6F7B]',
    },
    {
      label: 'Avg quiz score',
      value: quizzes?.avgScorePct !== null && quizzes?.avgScorePct !== undefined ? `${quizzes.avgScorePct}%` : '--',
      sub:
        quizzes?.assessedModulesCount > 0
          ? `${quizzes.assessedModulesCount} modules assessed`
          : 'No modules assessed yet',
      icon: Target,
      iconBg: 'bg-[#E8F1FF]',
      iconColor: 'text-[#2563EB]',
    },
    {
      label: 'Sandbox login streak',
      value:
        verified && sandboxActivity?.currentStreakDays !== null && sandboxActivity?.currentStreakDays !== undefined
          ? `${sandboxActivity.currentStreakDays} days`
          : '--',
      sub: !verified
        ? 'Verify Sandbox to unlock'
        : sandboxActivity?.lastLoginAt
          ? `Last login ${new Date(sandboxActivity.lastLoginAt).toLocaleDateString()}`
          : 'No Sandbox logins recorded',
      icon: Zap,
      iconBg: 'bg-[#FEF3C7]',
      iconColor: 'text-[#B45309]',
    },
  ];

  const certificateCriteriaList = [
    {
      label: 'Salesforce Sandbox verified',
      detail: verified ? 'Identity verified for assigned practice Sandbox' : 'Pending Sandbox verification',
      met: verified,
    },
    {
      label: 'Attendance requirement (80%+)',
      detail:
        attendancePct !== null && attendancePct !== undefined
          ? `${attendancePct}% recorded across completed sessions`
          : 'No completed sessions recorded yet',
      met: attendancePct !== null && attendancePct >= 80,
    },
    {
      label: 'Trailhead Hiker rank (2,000+ points)',
      detail:
        thPoints !== null
          ? `${thPoints.toLocaleString()} Trailhead points earned`
          : 'Connect your Trailblazer username in My Profile',
      met: thPoints !== null && thPoints >= 2000,
    },
    {
      label: `Complete all ${totalSessions || 'batch'} sessions`,
      detail:
        totalSessions > 0
          ? `${sessionsDone} of ${totalSessions} sessions completed (${remainingSessions} remaining)`
          : 'Session schedule not populated yet',
      met: totalSessions > 0 && remainingSessions === 0,
    },
  ];
  const criteriaMetCount = certificateCriteriaList.filter((c) => c.met).length;

  return (
    <div className="w-full space-y-5">
      {/* Row 1: Welcome Banner */}
      <StudentWelcomeBanner
        firstName={firstName}
        sessionsCompleted={sessionsDone}
        totalSessions={totalSessions}
        batchCode={batchCode || 'Not assigned'}
        nextSession={
          nextFormatted
            ? {
                title: nextFormatted.rawTitle,
                schedule: nextFormatted.schedule,
                trainer: nextFormatted.trainer,
              }
            : null
        }
        onViewSessions={() => setSessionsModalOpen(true)}
        onOpenCertificate={() => setCertificateModalOpen(true)}
      />

      {/* Sandbox OAuth PKCE Verification Banner when not yet connected & verified */}
      {!verified && (
        <SalesforceVerificationBanner
          connection={sfConn}
          connectingApp={connectingApp}
          connectingPkce={connectingPkce}
          onVerifyIdentity={handleVerifySandboxApp}
          onConnectPkce={handleConnectSandbox}
        />
      )}

      {/* Row 2: Eight Student Statistic Cards */}
      <StudentStatsCards
        stats={statCards}
        batchCode={batchCode}
        verified={verified}
        trailheadProfile={thProfile}
        rankProgress={thRank}
      />

      {/* Synchronized Trailhead Profile Overview, Rank Progress, Badges, Superbadges, Certifications & Skills (always independent of Sandbox) */}
      {!thConnected ? (
        <div
          data-testid="trailhead-unlinked-banner"
          className="rounded-[14px] border border-[#dce5eb] bg-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-[var(--shadow-card)]"
        >
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[10px] bg-[#EFEAFF] text-[#6D4AFF] flex items-center justify-center shrink-0">
              <Award size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <strong className="text-[13.5px] font-bold text-[#1B2124]">
                  Trailhead profile unavailable
                </strong>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F1F5F9] text-[#475569]">
                  Not Linked
                </span>
              </div>
              <p className="text-[12.5px] text-[#5C6B73] m-0 mt-0.5">
                Enter your Trailblazer username in My Profile to display live Trailhead points, rank, badges, and certifications.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className={btnClass('outline', { sm: true })}
          >
            Connect in My Profile
          </button>
        </div>
      ) : null}

      <TrailheadProfile
        initialData={trailheadSummary || null}
        onProfileUpdated={(nextSummary) =>
          setData((prev) => (prev ? { ...prev, trailheadSummary: nextSummary } : prev))
        }
      />

      {/* Row 3: Sandbox Login Activity Chart + Programme Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-5 items-stretch">
        <SandboxLoginChart data={loginSeries} verified={verified} />
        <ProgrammeProgress
          percent={programmePct}
          sessionsDone={sessionsDone}
          remaining={remainingSessions}
          attendanceNote="80%+ attendance required"
          criteriaNote={`${criteriaMetCount} of ${certificateCriteriaList.length} eligibility criteria met · issued after completion`}
          onOpenCertificate={() => setCertificateModalOpen(true)}
        />
      </div>

      {/* Row 4: Salesforce Practice Org + Salesforce Org Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <SalesforcePracticeOrg
          items={practiceItems}
          verified={verified}
          lastSyncedLabel={syncLabel}
        />
        <div className="flex flex-col h-full min-w-0">
          <SalesforceOrgMetadata
            counts={verified ? salesforceSummary?.counts : null}
            verified={verified}
            subtitle={verified ? `Counts from your practice org · ${syncLabel}` : undefined}
            onSelectModule={(item) => setSelectedMetadataModule(item)}
          />
          {verified ? (
            <div className="mt-2 flex justify-end">
              <button
                type="button"
                disabled={syncing}
                onClick={handleSyncLive}
                className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#1A6FE0] hover:underline bg-transparent border-0 p-0 disabled:opacity-50"
              >
                <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
                <span>{syncing ? 'Syncing live metadata…' : 'Sync live Sandbox metadata'}</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Row 5: Upcoming Sessions + Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <UpcomingSessions
          sessions={upcomingRows}
          onViewAllSessions={() => navigate('/student/sessions')}
        />
        <StudentLeaderboard
          entries={leaderboardRows}
          batchCode={batchCode}
          onViewAll={() => navigate('/student/leaderboard')}
        />
      </div>

      {/* Sessions Schedule Modal */}
      {sessionsModalOpen && (
        <Modal
          title={`Batch Sessions · ${batchCode || 'Schedule'}`}
          wide
          closeLabel="Close"
          onClose={() => setSessionsModalOpen(false)}
        >
          {modalSessionsList.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="No sessions recorded yet"
              msg="Sessions scheduled for your batch will appear here."
            />
          ) : (
            <div className="space-y-3">
              {modalSessionsList.map((s) => (
                <div
                  key={s.id}
                  className="rounded-[12px] bg-[#F8FAFC] border border-[#EDF2F5] px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-[10px] bg-[#E8F2FF] text-[#1A6FE0] flex flex-col items-center justify-center shrink-0">
                      <span className="text-[14px] font-extrabold leading-none">{s.day}</span>
                      <span className="text-[10px] font-bold uppercase mt-0.5 leading-none">{s.month}</span>
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-bold text-[#1B2124]">{s.title}</div>
                      <div className="text-[12px] text-[#5C6B73]">{s.meta}</div>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-bold ${
                      s.status === 'Completed'
                        ? 'bg-[#E1F5EC] text-[#0B7A50]'
                        : 'bg-[#E6F2FF] text-[#1A6FE0]'
                    }`}
                  >
                    {s.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Modal>
      )}

      {/* Certificate & Eligibility Modal */}
      {certificateModalOpen && (
        <Modal
          title="Completion Certificate & Eligibility"
          closeLabel="Close"
          onClose={() => setCertificateModalOpen(false)}
        >
          <div className="space-y-4">
            <div className="rounded-[12px] bg-[#E8F2FF] border border-[#D4E6FF] p-4">
              <div className="text-[14px] font-bold text-[#1B2124]">
                {criteriaMetCount} of {certificateCriteriaList.length} eligibility criteria met
              </div>
              <p className="text-[12.5px] text-[#4D595E] mt-1">
                Your completion certificate is automatically issued once Salesforce Sandbox verification and all eligibility requirements are satisfied.
              </p>
            </div>
            <div className="space-y-2.5">
              {certificateCriteriaList.map((c) => (
                <div
                  key={c.label}
                  className="rounded-[10px] border border-[#EDF2F5] px-3.5 py-3 flex items-start gap-3"
                >
                  {c.met ? (
                    <CheckCircle2 size={18} className="text-[#0B7A50] mt-0.5 shrink-0" />
                  ) : (
                    <Clock size={18} className="text-[#1A6FE0] mt-0.5 shrink-0" />
                  )}
                  <div>
                    <div className="text-[13px] font-bold text-[#1B2124]">{c.label}</div>
                    <div className="text-[12px] text-[#5C6B73] mt-0.5">{c.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Modal>
      )}

      {/* Metadata Module Explorer Modal (opened when clicking any metadata count) */}
      {selectedMetadataModule && verified && (
        <SalesforceModuleModal
          moduleItem={selectedMetadataModule}
          studentName={fullName}
          connected={verified}
          totalHint={selectedMetadataModule.count}
          onClose={() => setSelectedMetadataModule(null)}
        />
      )}
    </div>
  );
}
