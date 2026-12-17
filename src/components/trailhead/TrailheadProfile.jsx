import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../../context/ToastContext.jsx';
import { trailheadIntegrationService } from '../../services/trailhead/trailheadIntegrationService.js';
import TrailheadOverview from './TrailheadOverview.jsx';
import TrailheadStatsCards from './TrailheadStatsCards.jsx';
import TrailblazerRankCard from './TrailblazerRankCard.jsx';
import TrailheadBadges from './TrailheadBadges.jsx';
import TrailheadSuperbadges from './TrailheadSuperbadges.jsx';
import TrailheadCertifications from './TrailheadCertifications.jsx';
import TrailheadSkills from './TrailheadSkills.jsx';
import TrailheadCommunity from './TrailheadCommunity.jsx';
import TrailheadImportModal from './TrailheadImportModal.jsx';

export default function TrailheadProfile({ initialData = null, onProfileUpdated }) {
  const showToast = useToast();
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(!initialData);
  const [syncing, setSyncing] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const onUpdateRef = useRef(onProfileUpdated);
  onUpdateRef.current = onProfileUpdated;
  const loadedOnceRef = useRef(Boolean(initialData));

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await trailheadIntegrationService.getProfile();
      setData(res);
      if (res?.connected) onUpdateRef.current?.(res);
    } catch {
      // Non-fatal fallback if unconfigured
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialData) {
      setData(initialData);
      setLoading(false);
      loadedOnceRef.current = true;
    } else if (!loadedOnceRef.current) {
      loadedOnceRef.current = true;
      loadProfile();
    }
  }, [initialData, loadProfile]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await trailheadIntegrationService.sync();
      setData(res);
      onUpdateRef.current?.(res);
      showToast(res?.syncMessage || 'Trailhead sync complete.');
    } catch (err) {
      showToast(err?.message || 'Unable to sync Trailhead achievements right now.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleImport = async (exportData) => {
    const res = await trailheadIntegrationService.sync(exportData);
    setData(res);
    onUpdateRef.current?.(res);
    showToast('Verified Trailhead achievements imported.');
  };

  if (loading && !data) {
    return (
      <div className="h-36 rounded-[16px] bg-white border border-[#E8EEF1] animate-pulse" />
    );
  }

  return (
    <div className="space-y-5">
      <TrailheadOverview
        data={data}
        syncing={syncing}
        onSync={handleSync}
        onOpenImport={() => setImportOpen(true)}
      />

      {data?.connected ? (
        <>
          <TrailheadStatsCards
            profile={data.profile}
            rankProgress={data.rankProgress}
            badges={data.badges}
            superbadges={data.superbadges}
            certifications={data.certifications}
            syncLogs={data.syncLogs}
          />

          <TrailblazerRankCard profile={data.profile} rankProgress={data.rankProgress} />

          <TrailheadBadges badges={data.badges} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
            <TrailheadSuperbadges superbadges={data.superbadges} />
            <TrailheadCertifications certifications={data.certifications} />
          </div>

          <TrailheadSkills skills={data.skills} />

          <TrailheadCommunity profile={data.profile} />
        </>
      ) : null}

      <TrailheadImportModal
        open={importOpen}
        username={data?.profile?.trailblazerUsername}
        initialProfile={data?.profile}
        onClose={() => setImportOpen(false)}
        onSubmitImport={handleImport}
      />
    </div>
  );
}
