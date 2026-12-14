import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { sessionService } from '../../services/sessions/sessionService.js';
import SessionsHeader from '../../components/student-sessions/SessionsHeader.jsx';
import SessionStatsCards from '../../components/student-sessions/SessionStatsCards.jsx';
import SessionSpotlightCard from '../../components/student-sessions/SessionSpotlightCard.jsx';
import SessionListingTabs from '../../components/student-sessions/SessionListingTabs.jsx';
import SessionResourcesModal from '../../components/student-sessions/SessionResourcesModal.jsx';

function SessionsSkeleton() {
  return (
    <div className="space-y-5 animate-pulse" aria-label="Loading sessions">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-[92px] rounded-[14px] bg-white border border-[#E7EEF2]" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="h-[190px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        <div className="h-[190px] rounded-[16px] bg-white border border-[#E7EEF2]" />
      </div>
      <div className="h-[360px] rounded-[16px] bg-white border border-[#E7EEF2]" />
    </div>
  );
}

export default function StudentSessions() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resourceState, setResourceState] = useState({ session: null, tab: 'readings' });

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await sessionService.getStudentSessions();
      setData(res);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to load session schedule right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleOpenResources = useCallback((session, tab = 'readings') => {
    setResourceState({ session, tab });
  }, []);

  const handleCloseResources = useCallback(() => {
    setResourceState({ session: null, tab: 'readings' });
  }, []);

  return (
    <div className="w-full space-y-5">
      <SessionsHeader
        batchCode={data?.student?.batchCode}
        scheduleLabel={data?.student?.scheduleLabel}
        trainerName={data?.student?.trainerName}
      />

      {loading && !data ? (
        <SessionsSkeleton />
      ) : error && !data ? (
        <div className="bg-white rounded-[16px] border border-[#FECACA] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
              <AlertCircle size={20} />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[#1B2124]">Unable to load Sessions</h2>
              <p className="text-[13px] text-[#5C6B73] mt-0.5">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={loadSessions}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1A6FE0] text-white text-[13px] font-semibold hover:bg-[#155BB8] cursor-pointer shrink-0"
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          <SessionStatsCards stats={data?.stats} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
            <SessionSpotlightCard
              variant="next"
              session={data?.nextSession}
              onOpenResources={handleOpenResources}
            />
            <SessionSpotlightCard
              variant="last"
              session={data?.lastSession}
              onOpenResources={handleOpenResources}
            />
          </div>

          <SessionListingTabs
            upcoming={data?.upcoming || []}
            completed={data?.completed || []}
            attendanceHistory={data?.attendanceHistory || []}
            curriculum={data?.curriculum || []}
            onOpenResources={handleOpenResources}
          />
        </>
      )}

      <SessionResourcesModal
        session={resourceState.session}
        initialTab={resourceState.tab}
        onClose={handleCloseResources}
      />
    </div>
  );
}
