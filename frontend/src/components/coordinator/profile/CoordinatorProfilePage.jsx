import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { coordinatorProfileService } from '../../../services/coordinatorProfileService.js';
import { useAuth } from '../../../contexts/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import CoordinatorProfileCard from './CoordinatorProfileCard.jsx';
import ChangePasswordCard from './ChangePasswordCard.jsx';

function ProfileSkeleton() {
  return (
    <div className="w-full space-y-5 animate-pulse" aria-label="Loading Profile">
      <div className="h-[52px] rounded-[12px] bg-white border border-[#E7EEF2]" />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] gap-5">
        <div className="h-[340px] rounded-[16px] bg-white border border-[#E7EEF2]" />
        <div className="h-[290px] rounded-[16px] bg-white border border-[#E7EEF2]" />
      </div>
    </div>
  );
}

export default function CoordinatorProfilePage() {
  const { refreshUser } = useAuth();
  const showToast = useToast();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await coordinatorProfileService.getProfile();
      setProfile(res);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to load coordinator profile.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (loading && !profile) {
    return <ProfileSkeleton />;
  }

  if (error && !profile) {
    return (
      <div className="w-full bg-white rounded-[16px] border border-[#FECACA] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-[10px] bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
            <AlertCircle size={20} />
          </div>
          <div>
            <h2 className="text-[15px] font-bold text-[#1B2124]">
              Unable to load profile
            </h2>
            <p className="text-[13px] text-[#5C6B73] mt-0.5">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadProfile}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1E88E5] text-white text-[13px] font-semibold hover:bg-[#1976D2] cursor-pointer shrink-0"
        >
          <RefreshCw size={14} />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  return (
    <div className="w-full space-y-5">
      <header>
        <h1
          id="page-title"
          tabIndex={-1}
          className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] text-[#1B2124] leading-tight focus:outline-none"
        >
          My profile
        </h1>
        <p className="text-[13px] text-[#5C6B73] mt-1">
          Your account details and security settings
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] gap-5 items-start">
        <CoordinatorProfileCard profile={profile} />
        <ChangePasswordCard
          hasPassword={profile?.hasPassword !== false}
          onSuccess={(msg) => {
            showToast(msg, 'success');
            refreshUser?.();
          }}
        />
      </div>
    </div>
  );
}
