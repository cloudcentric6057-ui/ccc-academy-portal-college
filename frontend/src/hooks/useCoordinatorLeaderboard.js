import { useCallback, useEffect, useRef, useState } from 'react';
import { coordinatorLeaderboardService } from '../services/coordinatorLeaderboardService.js';

const DEFAULT_STATE = {
  category: 'attendance',
  batchId: 'all',
  search: '',
  page: 1,
  limit: 15,
};

export function useCoordinatorLeaderboard(initialOverrides = {}) {
  const [filters, setFilters] = useState({ ...DEFAULT_STATE, ...initialOverrides });
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const seqRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 200);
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
        const res = await coordinatorLeaderboardService.getLeaderboard({
          category: filters.category,
          batchId: filters.batchId,
          search: debouncedSearch,
          page: filters.page,
          limit: filters.limit,
        });
        if (seq !== seqRef.current) return;
        setData(res);
      } catch (err) {
        if (seq !== seqRef.current) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            'Unable to load college leaderboard.',
        );
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [filters.category, filters.batchId, debouncedSearch, filters.page, filters.limit],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const setCategory = useCallback((category) => {
    setFilters((prev) => ({
      ...prev,
      category: category || 'attendance',
      page: 1,
    }));
  }, []);

  const setBatchId = useCallback((batchId) => {
    const nextBatch = batchId || 'all';
    setFilters((prev) => ({
      ...prev,
      batchId: nextBatch,
      ...(nextBatch === 'all' ? { search: '' } : {}),
      page: 1,
    }));
  }, []);

  const setSearch = useCallback((search) => {
    setFilters((prev) => ({ ...prev, search, page: 1 }));
  }, []);

  const setPage = useCallback((page) => {
    setFilters((prev) => ({ ...prev, page: Math.max(1, Number(page) || 1) }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      batchId: 'all',
      search: '',
      page: 1,
    }));
  }, []);

  return {
    filters,
    data,
    loading,
    refreshing,
    error,
    setCategory,
    setBatchId,
    setSearch,
    setPage,
    resetFilters,
    refresh: () => load(true),
    reload: () => load(false),
  };
}
