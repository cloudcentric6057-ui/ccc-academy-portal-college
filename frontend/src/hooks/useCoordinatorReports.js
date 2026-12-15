import { useCallback, useEffect, useState } from 'react';
import { coordinatorReportsService } from '../services/coordinatorReportsService.js';

export function useCoordinatorReports() {
  const [batchId, setBatchId] = useState('all');
  const [matrixBatchId, setMatrixBatchId] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloadingKey, setDownloadingKey] = useState(null);

  const load = useCallback(async () => {
    if (!data) setLoading(true);
    setError('');
    try {
      const res = await coordinatorReportsService.getOverview(batchId);
      setData(res);
      const firstBatch = res?.batches?.[0]?.id || '';
      setMatrixBatchId((prev) => {
        if (batchId !== 'all') return batchId;
        if (prev && res?.batches?.some((b) => b.id === prev)) return prev;
        return firstBatch;
      });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Unable to load college reports.',
      );
    } finally {
      setLoading(false);
    }
  }, [batchId]);

  useEffect(() => {
    load();
  }, [load]);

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
        const blob = await coordinatorReportsService.downloadCsvBlob(
          reportKey,
          effectiveBatch,
        );
        const fileName = `${reportKey}.csv`;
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
    [downloadingKey, matrixBatchId, batchId, data?.batches],
  );

  return {
    batchId,
    matrixBatchId,
    data,
    loading,
    error,
    downloadingKey,
    setBatchId: handleBatchChange,
    setMatrixBatchId,
    downloadReport,
    reload: load,
  };
}
