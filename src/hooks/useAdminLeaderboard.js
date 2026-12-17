import { useCallback, useEffect, useRef, useState } from 'react';
import { adminLeaderboardService } from '../services/adminLeaderboardService.js';

const DEFAULT_STATE = {
  category: 'attendance',
  collegeId: 'all',
  batchId: 'all',
  search: '',
  page: 1,
  limit: 15,
};

export function useAdminLeaderboard(initialOverrides = {}) {
  const [filters, setFilters] = useState({ ...DEFAULT_STATE, ...initialOverrides });
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const seqRef = useRef(0);
  const hasLoadedRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 200);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const load = useCallback(
    async (forceInitial = false) => {
      const seq = ++seqRef.current;
      if (hasLoadedRef.current && !forceInitial) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const res = await adminLeaderboardService.getLeaderboard({
          category: filters.category,
          collegeId: filters.collegeId,
          batchId: filters.batchId,
          search: debouncedSearch,
          page: filters.page,
          limit: filters.limit,
        });
        if (seq !== seqRef.current) return;
        hasLoadedRef.current = true;
        setData(res);
      } catch (err) {
        if (seq !== seqRef.current) return;
        setError(
          err?.response?.data?.message ||
            err?.message ||
            'Unable to load leaderboard.',
        );
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      filters.category,
      filters.collegeId,
      filters.batchId,
      debouncedSearch,
      filters.page,
      filters.limit,
    ],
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

  const setCollegeId = useCallback((collegeId) => {
    setFilters((prev) => ({
      ...prev,
      collegeId: collegeId || 'all',
      batchId: 'all',
      page: 1,
    }));
  }, []);

  const setBatchId = useCallback((batchId) => {
    setFilters((prev) => ({
      ...prev,
      batchId: batchId || 'all',
      page: 1,
    }));
  }, []);

  const setSearch = useCallback((search) => {
    setFilters((prev) => ({ ...prev, search, page: 1 }));
  }, []);

  const setPage = useCallback((page) => {
    setFilters((prev) => ({ ...prev, page: Math.max(1, Number(page) || 1) }));
  }, []);

  return {
    filters,
    data,
    loading,
    refreshing,
    error,
    setCategory,
    setCollegeId,
    setBatchId,
    setSearch,
    setPage,
    reload: () => load(true),
  };
}
