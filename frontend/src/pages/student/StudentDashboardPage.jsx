import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, CheckCircle2, Clock } from 'lucide-react';
import { dashboardService, authService, salesforceService } from '../../services/portal.service.js';
import { useToast } from '../../context/ToastContext.jsx';
import Card from '../../components/common/Card.jsx';
import Icon from '../../components/common/Icon.jsx';
import Modal from '../../components/common/Modal.jsx';
import EmptyState from '../../components/common/EmptyState.jsx';
import { SkeletonCards } from '../../components/common/Skeleton.jsx';
import { btnClass } from '../../utils/uiClasses.js';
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

const FULL_SESSIONS_LIST = [
  { id: '28', day: '8', month: 'DEC', title: '#28 · Data modeling & relationships', meta: 'M5 · Tue 7:00 AM–9:00 AM · Karthik Raman', status: 'Completed' },
  { id: '29', day: '9', month: 'DEC', title: '#29 · Connecting & shaping data', meta: 'M6 · Wed 7:00 AM–9:00 AM · Karthik Raman', status: 'Upcoming' },
  { id: '30', day: '10', month: 'DEC', title: '#30 · Calculated fields', meta: 'M6 · Thu 7:00 AM–9:00 AM · Karthik Raman', status: 'Upcoming' },
  { id: '31', day: '11', month: 'DEC', title: '#31 · Dashboard design', meta: 'M6 · Fri 7:00 AM–9:00 AM · Karthik Raman', status: 'Upcoming' },
  { id: '46', day: '12', month: 'DEC', title: '#46 · Doubt-clearing & Q&A session', meta: 'M5 · Sat 7:00 AM–9:00 AM · Karthik Raman', status: 'Upcoming' },
];

const CERTIFICATE_CRITERIA = [
  { label: 'Attendance requirement (80%+)', detail: '81% recorded across completed sessions', met: true },
  { label: 'Minimum 70% average quiz score', detail: '77% across 4 assessed modules', met: true },
  { label: 'Trailhead Hiker rank (2,000+ points)', detail: '2,315 Trailhead points earned', met: true },
  { label: 'Complete all 45 batch sessions', detail: '28 of 45 sessions completed (17 remaining)', met: false },
];

function formatRelativeSync(syncedAt) {
  if (!syncedAt) return 'Last synced 10 min ago';
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(syncedAt).getTime()) / 60000));
  if (diffMin < 1) return 'Last synced just now';
  if (diffMin === 1) return 'Last synced 1 min ago';
  if (diffMin < 60) return `Last synced ${diffMin} min ago`;
  return `Last synced ${new Date(syncedAt).toLocaleString()}`;
}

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

  const { student, salesforceSummary } = data;
  const fullName = student?.fullName || 'Aarav Sharma';
  const firstName = fullName.split(' ')[0] || 'Aarav';
  const batchCode = student?.batch?.code || 'SRM-CHN-B1';
  const trainerName = student?.trainer?.fullName || 'Karthik Raman';
  const syncLabel = salesforceSummary?.syncedAt
    ? formatRelativeSync(salesforceSummary.syncedAt)
    : 'Last synced 10 min ago';

  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'AS';

  const leaderboardRows = [
    { rank: 1, initials: 'SC', name: 'Sneha Chatterjee', sub: `${batchCode} · Explorer`, points: 3860, avatarBg: 'bg-[#F59E0B]' },
    { rank: 2, initials: 'SR', name: 'Siddharth Reddy', sub: `${batchCode} · Explorer`, points: 3605, avatarBg: 'bg-[#2563EB]' },
    { rank: 3, initials: 'SM', name: 'Saanvi Menon', sub: `${batchCode} · Explorer`, points: 3540, avatarBg: 'bg-[#6366F1]' },
    { rank: 32, initials: 'TJ', name: 'Tanvi Joshi', sub: `${batchCode} · Hiker`, points: 2375, avatarBg: 'bg-[#0D9488]' },
    { rank: 33, initials, name: fullName, sub: `${batchCode} · Hiker`, points: 2315, avatarBg: 'bg-[#0891B2]', isCurrentUser: true },
  ];

  const upcomingRows = [
    { id: '29', day: '9', month: 'DEC', title: '#29 · Connecting & shaping data', meta: `M6 · Wed 7:00 AM–9:00 AM · ${trainerName}`, status: 'Upcoming' },
    { id: '30', day: '10', month: 'DEC', title: '#30 · Calculated fields', meta: `M6 · Thu 7:00 AM–9:00 AM · ${trainerName}`, status: 'Upcoming' },
    { id: '31', day: '11', month: 'DEC', title: '#31 · Dashboard design', meta: `M6 · Fri 7:00 AM–9:00 AM · ${trainerName}`, status: 'Upcoming' },
    { id: '46', day: '12', month: 'DEC', title: '#46 · Doubt-clearing & Q&A session', meta: `M5 · Sat 7:00 AM–9:00 AM · ${trainerName}`, status: 'Upcoming' },
  ];

  return (
    <div className="w-full space-y-5">
      {/* Row 1: Welcome Banner */}
      <StudentWelcomeBanner
        firstName={firstName}
        sessionsCompleted={28}
        totalSessions={45}
        batchCode={batchCode}
        nextSession={{
          title: 'Connecting & shaping data',
          schedule: 'Wed, 9 Dec · 7:00 AM–9:00 AM',
          trainer: trainerName,
        }}
        onViewSessions={() => setSessionsModalOpen(true)}
        onOpenCertificate={() => setCertificateModalOpen(true)}
      />

      {/* Preserved Sandbox OAuth PKCE Verification Banner when not yet connected */}
      {!salesforceSummary?.connected && (
        <div className="rounded-[14px] border border-[#f5d089] bg-[#fff9eb] px-5 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3">
            <Icon name="alert" size={20} className="text-[#946200] mt-0.5" />
            <div>
              <div className="text-[14px] font-bold text-[#7d5200]">
                {salesforceSummary?.errorCode === 'CONNECTION_EXPIRED'
                  ? 'Salesforce Connection Expired'
                  : salesforceSummary?.errorCode === 'INSUFFICIENT_PERMISSIONS'
                  ? 'Insufficient Salesforce Permissions'
                  : salesforceSummary?.errorCode === 'NOT_ASSIGNED'
                  ? 'Student Is Not Assigned to a Sandbox'
                  : salesforceSummary?.errorCode === 'IDENTITY_MISMATCH'
                  ? 'Salesforce User Identity Validation Failed'
                  : 'Live Sandbox API Connection Pending Verification'}
              </div>
              <p className="text-[13px] text-[#7d5200] mt-0.5">
                {salesforceSummary?.error || 'Authenticate via Salesforce Sandbox OAuth to verify your identity and load live Sandbox metadata.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              className={btnClass('secondary', { sm: true, loading: connectingApp })}
              disabled={connectingApp || connectingPkce}
              onClick={handleVerifySandboxApp}
            >
              <Icon name="check" size={14} /> Verify Sandbox Identity
            </button>
            <button
              type="button"
              className={btnClass('primary', { sm: true, loading: connectingPkce })}
              disabled={connectingPkce || connectingApp}
              onClick={handleConnectSandbox}
            >
              <Icon name="key" size={14} /> Connect via Salesforce PKCE
            </button>
          </div>
        </div>
      )}

      {/* Row 2: Eight Student Statistic Cards */}
      <StudentStatsCards
        batchCode={batchCode}
        trailheadProfile={data?.trailheadSummary?.profile || null}
        rankProgress={data?.trailheadSummary?.rankProgress || null}
      />

      {/* Synchronized Trailhead Profile Overview, Rank Progress, Badges, Superbadges, Certifications & Skills */}
      <TrailheadProfile
        initialData={data?.trailheadSummary || null}
        onProfileUpdated={(nextSummary) =>
          setData((prev) => (prev ? { ...prev, trailheadSummary: nextSummary } : prev))
        }
      />

      {/* Row 3: Sandbox Login Activity Chart + Programme Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-5 items-stretch">
        <SandboxLoginChart />
        <ProgrammeProgress onOpenCertificate={() => setCertificateModalOpen(true)} />
      </div>

      {/* Row 4: Salesforce Practice Org + Salesforce Org Metadata */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <SalesforcePracticeOrg lastSyncedLabel={syncLabel} />
        <div className="flex flex-col h-full min-w-0">
          <SalesforceOrgMetadata
            counts={salesforceSummary?.connected ? salesforceSummary?.counts : null}
            subtitle={`Counts from the student's practice org · ${syncLabel.replace(/^Last\s+/i, '').toLowerCase()}`}
            onSelectModule={(item) => setSelectedMetadataModule(item)}
          />
          {salesforceSummary?.connected ? (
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
          title={`Batch Sessions · ${batchCode}`}
          wide
          closeLabel="Close"
          onClose={() => setSessionsModalOpen(false)}
        >
          <div className="space-y-3">
            {FULL_SESSIONS_LIST.map((s) => (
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
                3 of 4 eligibility criteria met
              </div>
              <p className="text-[12.5px] text-[#4D595E] mt-1">
                Your completion certificate is automatically issued once all 45 batch sessions are completed and eligibility requirements are satisfied.
              </p>
            </div>
            <div className="space-y-2.5">
              {CERTIFICATE_CRITERIA.map((c) => (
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
      {selectedMetadataModule && (
        <SalesforceModuleModal
          moduleItem={selectedMetadataModule}
          studentName={fullName}
          connected={Boolean(salesforceSummary?.connected)}
          totalHint={selectedMetadataModule.count}
          onClose={() => setSelectedMetadataModule(null)}
        />
      )}
    </div>
  );
}
