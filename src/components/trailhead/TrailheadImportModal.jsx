import React, { useState } from 'react';
import { Award, CheckCircle2, ExternalLink, RefreshCw, ShieldCheck, Upload, X } from 'lucide-react';
import Modal from '../common/Modal.jsx';
import { INPUT_CLS } from '../../utils/uiClasses.js';

export default function TrailheadImportModal({
  open,
  username,
  initialProfile,
  onClose,
  onSubmitImport,
}) {
  const [totalPoints, setTotalPoints] = useState(
    initialProfile?.totalPoints !== null && initialProfile?.totalPoints !== undefined
      ? String(initialProfile.totalPoints)
      : '',
  );
  const [totalBadges, setTotalBadges] = useState(
    initialProfile?.totalBadges !== null && initialProfile?.totalBadges !== undefined
      ? String(initialProfile.totalBadges)
      : '',
  );
  const [totalSuperbadges, setTotalSuperbadges] = useState(
    initialProfile?.totalSuperbadges !== null && initialProfile?.totalSuperbadges !== undefined
      ? String(initialProfile.totalSuperbadges)
      : '',
  );
  const [totalTrailsCompleted, setTotalTrailsCompleted] = useState(
    initialProfile?.totalTrailsCompleted !== null && initialProfile?.totalTrailsCompleted !== undefined
      ? String(initialProfile.totalTrailsCompleted)
      : '',
  );
  const [currentRank, setCurrentRank] = useState(initialProfile?.currentRank || '');
  const [agentblazerStatus, setAgentblazerStatus] = useState(initialProfile?.agentblazerStatus || '');
  const [jsonExport, setJsonExport] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const parseOptInt = (v) => {
    const t = String(v || '').trim();
    if (!t) return undefined;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : NaN;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    let payload = {};
    if (jsonExport.trim()) {
      try {
        const parsed = JSON.parse(jsonExport.trim());
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          setError('JSON export must be an object containing verified Trailhead summary/arrays.');
          return;
        }
        payload = { ...parsed };
      } catch {
        setError('Invalid JSON format. Check your authorized Trailhead export JSON.');
        return;
      }
    }

    const pts = parseOptInt(totalPoints);
    const bdgs = parseOptInt(totalBadges);
    const sbdgs = parseOptInt(totalSuperbadges);
    const trails = parseOptInt(totalTrailsCompleted);
    if ([pts, bdgs, sbdgs, trails].some((n) => Number.isNaN(n))) {
      setError('Numeric counts must be valid non-negative integers.');
      return;
    }

    if (pts !== undefined) payload.totalPoints = pts;
    if (bdgs !== undefined) payload.totalBadges = bdgs;
    if (sbdgs !== undefined) payload.totalSuperbadges = sbdgs;
    if (trails !== undefined) payload.totalTrailsCompleted = trails;
    if (currentRank.trim()) payload.currentRank = currentRank.trim();
    if (agentblazerStatus.trim()) payload.agentblazerStatus = agentblazerStatus.trim();

    if (Object.keys(payload).length === 0) {
      setError('Enter verified Trailhead metrics or paste an authorized export JSON.');
      return;
    }

    setBusy(true);
    try {
      await onSubmitImport?.(payload);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Unable to import verified Trailhead data.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Import Verified Trailhead Data · @${username || 'trailblazer'}`}
      wide
      closeLabel="Close"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="rounded-[12px] bg-[#EAF2FF] border border-[#CFE2FF] px-4 py-3 text-[12.5px] text-[#1E3A5F] flex items-start gap-2.5">
          <ShieldCheck size={16} className="text-[#1A6FE0] mt-0.5 shrink-0" />
          <div>
            Your portal automatically syncs public points, rank, badges, certifications, and skills from{' '}
            <a
              href={`https://www.salesforce.com/trailblazer/${encodeURIComponent(username || '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-[#1A6FE0] underline inline-flex items-center gap-0.5"
            >
              your public Trailblazer profile <ExternalLink size={11} />
            </a>
            . Use this form only if your profile is Private or to supplement authorized details.
          </div>
        </div>

        {error ? (
          <div className="rounded-[10px] bg-[#FEE2E2] border border-[#FECACA] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#B91C1C]">
            {error}
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <div>
            <label className="block text-[12px] font-bold text-[#1B2124] mb-1">Total Points</label>
            <input
              type="number"
              min="0"
              className={INPUT_CLS}
              placeholder="e.g. 12500"
              value={totalPoints}
              onChange={(e) => setTotalPoints(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-[#1B2124] mb-1">Total Badges</label>
            <input
              type="number"
              min="0"
              className={INPUT_CLS}
              placeholder="e.g. 24"
              value={totalBadges}
              onChange={(e) => setTotalBadges(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-[#1B2124] mb-1">Superbadges</label>
            <input
              type="number"
              min="0"
              className={INPUT_CLS}
              placeholder="e.g. 2"
              value={totalSuperbadges}
              onChange={(e) => setTotalSuperbadges(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-[#1B2124] mb-1">Trails Completed</label>
            <input
              type="number"
              min="0"
              className={INPUT_CLS}
              placeholder="e.g. 4"
              value={totalTrailsCompleted}
              onChange={(e) => setTotalTrailsCompleted(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-[#1B2124] mb-1">Trailblazer Rank</label>
            <input
              type="text"
              className={INPUT_CLS}
              placeholder="Auto-calculated or override"
              value={currentRank}
              onChange={(e) => setCurrentRank(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-[12px] font-bold text-[#1B2124] mb-1">Agentblazer Status</label>
            <input
              type="text"
              className={INPUT_CLS}
              placeholder="Optional (e.g. Champion)"
              value={agentblazerStatus}
              onChange={(e) => setAgentblazerStatus(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="block text-[12px] font-bold text-[#1B2124] mb-1">
            Authorized Trailhead Export JSON (badges, certifications, skills, communityStats — optional)
          </label>
          <textarea
            rows={5}
            className={`${INPUT_CLS} !min-h-[100px] font-mono text-[12px]`}
            placeholder='{"badges":[{"badgeName":"Data Modeling","badgeCategory":"MODULES","pointsAwarded":500,"earnedAt":"2026-11-20"}],"certifications":[{"certificationName":"Salesforce Administrator","certificationCategory":"Administrator"}],"skills":[{"skillName":"CRM","proficiency":85}]}'
            value={jsonExport}
            onChange={(e) => setJsonExport(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] border border-[#DCE5EB] bg-white hover:bg-[#F8FAFC] text-[13px] font-semibold text-[#4D595E] cursor-pointer"
          >
            <X size={14} /> Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[10px] bg-[#1A6FE0] hover:bg-[#155BB8] text-white text-[13px] font-semibold cursor-pointer disabled:opacity-50"
          >
            {busy ? <RefreshCw size={14} className="animate-spin" /> : <Upload size={14} />}
            <span>{busy ? 'Saving…' : 'Save Verified Data'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
