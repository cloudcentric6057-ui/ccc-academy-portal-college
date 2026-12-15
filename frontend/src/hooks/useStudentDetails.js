import { useCallback, useEffect, useState } from 'react';
import { studentDetailsService } from '../services/studentDetailsService.js';

export function useStudentDetails(studentId) {
  const [profile, setProfile] = useState(null);
  const [statistics, setStatistics] = useState(null);
  const [trailhead, setTrailhead] = useState(null);
  const [sandboxActivity, setSandboxActivity] = useState(null);
  const [trailheadTrend, setTrailheadTrend] = useState(null);
  const [salesforceRecords, setSalesforceRecords] = useState(null);
  const [salesforceMetadata, setSalesforceMetadata] = useState(null);
  const [attendance, setAttendance] = useState(null);

  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [updatingCert, setUpdatingCert] = useState(false);
  const [updatingCertDownload, setUpdatingCertDownload] = useState(false);
  const [loadingAllAttendance, setLoadingAllAttendance] = useState(false);
  const [error, setError] = useState('');
  const [notFound, setNotFound] = useState(false);

  const loadAll = useCallback(async () => {
    if (!studentId) return;
    setLoading(true);
    setError('');
    setNotFound(false);

    try {
      const [
        profRes,
        statRes,
        thRes,
        sbActRes,
        trendRes,
        recordsRes,
        metaRes,
        attRes,
      ] = await Promise.all([
        studentDetailsService.getProfile(studentId),
        studentDetailsService.getStatistics(studentId),
        studentDetailsService.getTrailhead(studentId),
        studentDetailsService.getSandboxActivity(studentId),
        studentDetailsService.getTrailheadTrend(studentId),
        studentDetailsService.getSalesforceRecords(studentId),
        studentDetailsService.getSalesforceMetadata(studentId),
        studentDetailsService.getAttendance(studentId, 8),
      ]);

      setProfile(profRes);
      setStatistics(statRes);
      setTrailhead(thRes);
      setSandboxActivity(sbActRes);
      setTrailheadTrend(trendRes);
      setSalesforceRecords(recordsRes);
      setSalesforceMetadata(metaRes);
      setAttendance(attRes);
    } catch (err) {
      if (err?.statusCode === 404 || err?.statusCode === 403) {
        setNotFound(true);
      }
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to load student details.',
      );
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const syncWithSalesforce = useCallback(async () => {
    if (!studentId || syncing) return null;
    setSyncing(true);
    try {
      const res = await studentDetailsService.syncSalesforce(studentId);
      await loadAll();
      return res;
    } finally {
      setSyncing(false);
    }
  }, [studentId, syncing, loadAll]);

  const updateCertification = useCallback(
    async (certified) => {
      if (!studentId || updatingCert) return null;
      setUpdatingCert(true);
      try {
        const override = await studentDetailsService.updateCertification(
          studentId,
          certified,
        );
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                certificationStatus: {
                  ...prev.certificationStatus,
                  salesforceCertified: prev.certificationStatus?.verifiedViaSalesforce
                    ? true
                    : Boolean(certified),
                  manualOverride: override,
                },
              }
            : prev,
        );
        return override;
      } finally {
        setUpdatingCert(false);
      }
    },
    [studentId, updatingCert],
  );

  const updateCertificateStatus = useCallback(
    async (downloaded) => {
      if (!studentId || updatingCertDownload) return null;
      setUpdatingCertDownload(true);
      try {
        const override = await studentDetailsService.updateCertificateStatus(
          studentId,
          downloaded,
        );
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                certificateDownloadStatus: {
                  ...prev.certificateDownloadStatus,
                  certificateDownloaded: Boolean(downloaded),
                  manualOverride: override,
                },
              }
            : prev,
        );
        return override;
      } finally {
        setUpdatingCertDownload(false);
      }
    },
    [studentId, updatingCertDownload],
  );

  const loadAllAttendance = useCallback(
    async (showAll = true) => {
      if (!studentId) return;
      setLoadingAllAttendance(true);
      try {
        const res = await studentDetailsService.getAttendance(
          studentId,
          showAll ? 'all' : 8,
        );
        setAttendance(res);
      } finally {
        setLoadingAllAttendance(false);
      }
    },
    [studentId],
  );

  const loadMetadataDetail = useCallback(
    async (moduleKey) => {
      if (!studentId || !moduleKey) return null;
      const res = await studentDetailsService.getSalesforceMetadata(
        studentId,
        moduleKey,
      );
      return res?.moduleDetail || null;
    },
    [studentId],
  );

  return {
    profile,
    statistics,
    trailhead,
    sandboxActivity,
    trailheadTrend,
    salesforceRecords,
    salesforceMetadata,
    attendance,
    loading,
    syncing,
    updatingCert,
    updatingCertDownload,
    loadingAllAttendance,
    error,
    notFound,
    syncWithSalesforce,
    updateCertification,
    updateCertificateStatus,
    loadAllAttendance,
    loadMetadataDetail,
    reload: loadAll,
  };
}
