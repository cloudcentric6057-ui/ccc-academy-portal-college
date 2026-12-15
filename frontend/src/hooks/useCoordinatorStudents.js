import { useCallback, useEffect, useRef, useState } from 'react';
import { coordinatorStudentService } from '../services/coordinatorStudentService.js';

const DEFAULT_FILTERS = {
  batchId: 'all',
  search: '',
  salesforceCertified: 'all',
  certificateDownloaded: 'all',
  programme: 'all',
  sortBy: 'name',
  sortOrder: 'asc',
  page: 1,
  limit: 12,
};

export function useCoordinatorStudents(initialOverrides = {}) {
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, ...initialOverrides });
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);

  const [data, setData] = useState(null);
  const [modalOptions, setModalOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const reqSeqRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 220);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const loadList = useCallback(
    async (isRefresh = false) => {
      const seq = ++reqSeqRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else if (!data) {
        setLoading(true);
      }
      setError('');

      try {
        const res = await coordinatorStudentService.list({
          page: filters.page,
          limit: filters.limit,
          batchId: filters.batchId,
          search: debouncedSearch,
          salesforceCertified: filters.salesforceCertified,
          certificateDownloaded: filters.certificateDownloaded,
          programme: filters.programme,
          sortBy: filters.sortBy,
          sortOrder: filters.sortOrder,
        });
        if (seq !== reqSeqRef.current) return;
        setData(res);
      } catch (err) {
        if (seq !== reqSeqRef.current) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            'Unable to load students for your college.',
        );
      } finally {
        if (seq === reqSeqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      filters.page,
      filters.limit,
      filters.batchId,
      debouncedSearch,
      filters.salesforceCertified,
      filters.certificateDownloaded,
      filters.programme,
      filters.sortBy,
      filters.sortOrder,
    ],
  );

  const loadModalOptions = useCallback(async () => {
    try {
      const res = await coordinatorStudentService.getFilters();
      setModalOptions(res);
    } catch {
      // Options load silently; fallback to list filters if needed
    }
  }, []);

  useEffect(() => {
    loadList(false);
  }, [loadList]);

  useEffect(() => {
    loadModalOptions();
  }, [loadModalOptions]);

  const setBatchId = useCallback((batchId) => {
    setFilters((prev) => ({ ...prev, batchId: batchId || 'all', page: 1 }));
  }, []);

  const setSearch = useCallback((search) => {
    setFilters((prev) => ({ ...prev, search, page: 1 }));
  }, []);

  const setSalesforceCertified = useCallback((salesforceCertified) => {
    setFilters((prev) => ({
      ...prev,
      salesforceCertified: salesforceCertified || 'all',
      page: 1,
    }));
  }, []);

  const setCertificateDownloaded = useCallback((certificateDownloaded) => {
    setFilters((prev) => ({
      ...prev,
      certificateDownloaded: certificateDownloaded || 'all',
      page: 1,
    }));
  }, []);

  const setProgramme = useCallback((programme) => {
    setFilters((prev) => ({ ...prev, programme: programme || 'all', page: 1 }));
  }, []);

  const setPage = useCallback((page) => {
    setFilters((prev) => ({ ...prev, page: Math.max(1, Number(page) || 1) }));
  }, []);

  const toggleSort = useCallback((columnKey) => {
    setFilters((prev) => {
      const same = prev.sortBy === columnKey;
      const nextOrder = same ? (prev.sortOrder === 'asc' ? 'desc' : 'asc') : 'asc';
      return { ...prev, sortBy: columnKey, sortOrder: nextOrder, page: 1 };
    });
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({ ...DEFAULT_FILTERS });
  }, []);

  return {
    filters,
    data,
    modalOptions,
    loading,
    refreshing,
    error,
    setBatchId,
    setSearch,
    setSalesforceCertified,
    setCertificateDownloaded,
    setProgramme,
    setPage,
    toggleSort,
    resetFilters,
    refresh: () => loadList(true),
    reload: () => loadList(false),
    reloadOptions: loadModalOptions,
  };
}
