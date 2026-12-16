import { useCallback, useEffect, useState } from 'react';
import { studentDetailsService } from '../services/studentDetailsService.js';

export function useStudentDetails(studentId, service = studentDetailsService) {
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
        service.getProfile(studentId),
        service.getStatistics(studentId),
        service.getTrailhead(studentId),
        service.getSandboxActivity(studentId),
        service.getTrailheadTrend(studentId),
        service.getSalesforceRecords(studentId),
        service.getSalesforceMetadata(studentId),
        service.getAttendance(studentId, 8),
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
  }, [studentId, service]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const syncWithSalesforce = useCallback(async () => {
    if (!studentId || syncing) return null;
    setSyncing(true);
    try {
      const res = await service.syncSalesforce(studentId);
      await loadAll();
      return res;
    } finally {
      setSyncing(false);
    }
  }, [studentId, syncing, loadAll, service]);

  const updateCertification = useCallback(
    async (certified) => {
      if (!studentId || updatingCert) return null;
      setUpdatingCert(true);
      try {
        const override = await service.updateCertification(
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
    [studentId, updatingCert, service],
  );

  const updateCertificateStatus = useCallback(
    async (downloaded) => {
      if (!studentId || updatingCertDownload) return null;
      setUpdatingCertDownload(true);
      try {
        const override = await service.updateCertificateStatus(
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
    [studentId, updatingCertDownload, service],
  );

  const loadAllAttendance = useCallback(
    async (showAll = true) => {
      if (!studentId) return;
      setLoadingAllAttendance(true);
      try {
        const res = await service.getAttendance(
          studentId,
          showAll ? 'all' : 8,
        );
        setAttendance(res);
      } finally {
        setLoadingAllAttendance(false);
      }
    },
    [studentId, service],
  );

  const loadMetadataDetail = useCallback(
    async (moduleKey) => {
      if (!studentId || !moduleKey) return null;
      const res = await service.getSalesforceMetadata(
        studentId,
        moduleKey,
      );
      return res?.moduleDetail || null;
    },
    [studentId, service],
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
