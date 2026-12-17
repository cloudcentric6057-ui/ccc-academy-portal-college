import { useCallback, useEffect, useRef, useState } from 'react';
import { coordinatorSessionsService } from '../services/coordinatorSessionsService.js';

const DEFAULT_FILTERS = {
  batchId: 'all',
  status: 'UPCOMING',
  moduleCode: 'all',
  date: '',
  search: '',
  sortBy: 'scheduledDate',
  sortOrder: 'asc',
  page: 1,
  limit: 12,
};

export function useCoordinatorSessions(initialOverrides = {}) {
  const [filters, setFilters] = useState({ ...DEFAULT_FILTERS, ...initialOverrides });
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const seqRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 220);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const load = useCallback(
    async (isRefresh = false) => {
      const seq = ++seqRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else if (!data) {
        setLoading(true);
      }
      setError('');

      try {
        const res = await coordinatorSessionsService.list({
          page: filters.page,
          limit: filters.limit,
          batchId: filters.batchId,
          status: filters.status,
          moduleCode: filters.moduleCode,
          date: filters.date,
          search: debouncedSearch,
          sortBy: filters.sortBy,
          sortOrder: filters.sortOrder,
        });
        if (seq !== seqRef.current) return;
        setData(res);
      } catch (err) {
        if (seq !== seqRef.current) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            'Unable to load college sessions.',
        );
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      filters.page,
      filters.limit,
      filters.batchId,
      filters.status,
      filters.moduleCode,
      filters.date,
      debouncedSearch,
      filters.sortBy,
      filters.sortOrder,
    ],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const setBatchId = useCallback((batchId) => {
    setFilters((prev) => ({ ...prev, batchId: batchId || 'all', page: 1 }));
  }, []);

  const setStatus = useCallback((status) => {
    setFilters((prev) => ({ ...prev, status: status || 'all', page: 1 }));
  }, []);

  const setModuleCode = useCallback((moduleCode) => {
    setFilters((prev) => ({ ...prev, moduleCode: moduleCode || 'all', page: 1 }));
  }, []);

  const setDate = useCallback((date) => {
    setFilters((prev) => ({ ...prev, date: date || '', page: 1 }));
  }, []);

  const setSearch = useCallback((search) => {
    setFilters((prev) => ({ ...prev, search, page: 1 }));
  }, []);

  const setPage = useCallback((page) => {
    setFilters((prev) => ({ ...prev, page: Math.max(1, Number(page) || 1) }));
  }, []);

  const setLimit = useCallback((limit) => {
    setFilters((prev) => ({ ...prev, limit: Math.max(1, Number(limit) || 12), page: 1 }));
  }, []);

  const toggleSort = useCallback((columnKey) => {
    setFilters((prev) => {
      const same = prev.sortBy === columnKey;
      const nextOrder = same ? (prev.sortOrder === 'asc' ? 'desc' : 'asc') : 'asc';
      return { ...prev, sortBy: columnKey, sortOrder: nextOrder, page: 1 };
    });
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({ ...DEFAULT_FILTERS, status: 'all' });
  }, []);

  return {
    filters,
    data,
    loading,
    refreshing,
    error,
    setBatchId,
    setStatus,
    setModuleCode,
    setDate,
    setSearch,
    setPage,
    setLimit,
    toggleSort,
    resetFilters,
    refresh: () => load(true),
    reload: () => load(false),
  };
}
