import { useCallback, useEffect, useRef, useState } from 'react';
import { adminReportsService } from '../services/adminReportsService.js';

export function useAdminReports() {
  const [collegeId, setCollegeId] = useState('all');
  const [batchId, setBatchId] = useState('all');
  const [matrixBatchId, setMatrixBatchId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [downloadingKey, setDownloadingKey] = useState(null);

  const hasLoadedRef = useRef(false);
  const seqRef = useRef(0);

  const load = useCallback(async (forceInitial = false) => {
    const seq = ++seqRef.current;
    if (hasLoadedRef.current && !forceInitial) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError('');

    try {
      const res = await adminReportsService.getOverview({ collegeId, batchId });
      if (seq !== seqRef.current) return;
      hasLoadedRef.current = true;
      setData(res);
      const firstBatch = res?.batches?.[0]?.id || '';
      setMatrixBatchId((prev) => {
        if (batchId !== 'all' && res?.batches?.some((b) => b.id === batchId)) {
          return batchId;
        }
        if (prev && res?.batches?.some((b) => b.id === prev)) {
          return prev;
        }
        return firstBatch;
      });
    } catch (err) {
      if (seq !== seqRef.current) return;
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to load reports.',
      );
    } finally {
      if (seq === seqRef.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [collegeId, batchId]);

  useEffect(() => {
    load(false);
  }, [load]);

  const handleCollegeChange = useCallback((nextCollege) => {
    const val = nextCollege || 'all';
    setCollegeId(val);
    setBatchId('all');
    setMatrixBatchId('');
  }, []);

  const handleBatchChange = useCallback((nextBatch) => {
    const val = nextBatch || 'all';
    setBatchId(val);
    if (val !== 'all') {
      setMatrixBatchId(val);
    }
  }, []);

  const downloadReport = useCallback(
    async (reportKey) => {
      if (downloadingKey) return null;
      setDownloadingKey(reportKey);
      try {
        const effectiveBatch =
          reportKey === 'attendance_matrix'
            ? matrixBatchId || (batchId !== 'all' ? batchId : data?.batches?.[0]?.id || 'all')
            : batchId;
        const blob = await adminReportsService.downloadCsvBlob(reportKey, {
          collegeId,
          batchId: effectiveBatch,
        });
        const fileName = `${reportKey.replace(/_/g, '-')}.csv`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        return { fileName };
      } finally {
        setDownloadingKey(null);
      }
    },
    [downloadingKey, matrixBatchId, collegeId, batchId, data?.batches],
  );

  return {
    collegeId,
    batchId,
    matrixBatchId,
    data,
    loading,
    refreshing,
    error,
    downloadingKey,
    setCollegeId: handleCollegeChange,
    setBatchId: handleBatchChange,
    setMatrixBatchId,
    downloadReport,
    reload: () => load(true),
  };
}
