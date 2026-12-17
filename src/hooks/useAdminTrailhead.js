import { useCallback, useEffect, useRef, useState } from 'react';
import { adminTrailheadService } from '../services/adminTrailheadService.js';

const DEFAULT_STATE = {
  collegeId: 'all',
  batchId: 'all',
  rank: 'all',
  search: '',
  sortBy: 'name',
  sortOrder: 'asc',
  page: 1,
  limit: 12,
};

export function useAdminTrailhead(initialOverrides = {}) {
  const [filters, setFilters] = useState({ ...DEFAULT_STATE, ...initialOverrides });
  const [debouncedSearch, setDebouncedSearch] = useState(filters.search);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [syncingSalesforce, setSyncingSalesforce] = useState(false);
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
        const res = await adminTrailheadService.getOverview({
          collegeId: filters.collegeId,
          batchId: filters.batchId,
          rank: filters.rank,
          search: debouncedSearch,
          sortBy: filters.sortBy,
          sortOrder: filters.sortOrder,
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
            'Unable to load Trailhead tracking data.',
        );
      } finally {
        if (seq === seqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [
      filters.collegeId,
      filters.batchId,
      filters.rank,
      debouncedSearch,
      filters.sortBy,
      filters.sortOrder,
      filters.page,
      filters.limit,
    ],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  const refreshFromSalesforce = useCallback(async () => {
    if (syncingSalesforce) return null;
    setSyncingSalesforce(true);
    try {
      const res = await adminTrailheadService.refreshFromSalesforce({
        collegeId: filters.collegeId,
        batchId: filters.batchId,
      });
      await load(false);
      return res;
    } finally {
      setSyncingSalesforce(false);
    }
  }, [filters.collegeId, filters.batchId, syncingSalesforce, load]);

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

  const setRank = useCallback((rank) => {
    setFilters((prev) => ({ ...prev, rank: rank || 'all', page: 1 }));
  }, []);

  const setSearch = useCallback((search) => {
    setFilters((prev) => ({ ...prev, search, page: 1 }));
  }, []);

  const setPage = useCallback((page) => {
    setFilters((prev) => ({ ...prev, page: Math.max(1, Number(page) || 1) }));
  }, []);

  const toggleSort = useCallback((columnKey) => {
    setFilters((prev) => {
      const same = prev.sortBy === columnKey;
      const nextOrder = same ? (prev.sortOrder === 'asc' ? 'desc' : 'asc') : 'desc';
      return { ...prev, sortBy: columnKey, sortOrder: nextOrder, page: 1 };
    });
  }, []);

  return {
    filters,
    data,
    loading,
    refreshing,
    syncingSalesforce,
    error,
    setCollegeId,
    setBatchId,
    setRank,
    setSearch,
    setPage,
    toggleSort,
    refreshFromSalesforce,
    reload: () => load(true),
  };
}
