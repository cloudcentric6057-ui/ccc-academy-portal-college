import { useCallback, useEffect, useRef, useState } from 'react';
import { adminStudentsService } from '../services/adminStudentsService.js';

const DEFAULT_FILTERS = {
  collegeId: 'all',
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

export function useAdminStudents(initialOverrides = {}) {
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, ...initialOverrides });
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);

  const [data, setData] = useState(null);
  const [modalOptions, setModalOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const reqSeqRef = useRef(0);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 220);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const loadList = useCallback(
    async (forceInitial = false) => {
      const seq = ++reqSeqRef.current;
      if (hasLoadedRef.current && !forceInitial) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const res = await adminStudentsService.list({
          page: filters.page,
          limit: filters.limit,
          collegeId: filters.collegeId,
          batchId: filters.batchId,
          search: debouncedSearch,
          salesforceCertified: filters.salesforceCertified,
          certificateDownloaded: filters.certificateDownloaded,
          programme: filters.programme,
          sortBy: filters.sortBy,
          sortOrder: filters.sortOrder,
        });
        if (seq !== reqSeqRef.current) return;
        hasLoadedRef.current = true;
        setData(res);
      } catch (err) {
        if (seq !== reqSeqRef.current) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            'Unable to load students.',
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
      filters.collegeId,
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
      const res = await adminStudentsService.getFilters(filters.collegeId);
      setModalOptions(res);
    } catch {
      // Fallback to list filters silently
    }
  }, [filters.collegeId]);

  useEffect(() => {
    loadList(false);
  }, [loadList]);

  useEffect(() => {
    loadModalOptions();
  }, [loadModalOptions]);

  const setCollegeId = useCallback((collegeId) => {
    setFilters((prev) => ({
      ...prev,
      collegeId: collegeId || 'all',
      batchId: 'all',
      page: 1,
    }));
  }, []);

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
    setCollegeId,
    setBatchId,
    setSearch,
    setSalesforceCertified,
    setCertificateDownloaded,
    setProgramme,
    setPage,
    toggleSort,
    resetFilters,
    refresh: () => loadList(false),
    reload: () => loadList(true),
    reloadOptions: loadModalOptions,
  };
}
