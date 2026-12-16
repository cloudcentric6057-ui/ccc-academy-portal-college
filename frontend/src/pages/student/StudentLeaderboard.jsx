import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw } from 'lucide-react';
import { leaderboardService } from '../../services/leaderboard/leaderboardService.js';
import {
  filterLeaderboardEntries,
  rankLeaderboardEntries,
} from '../../services/leaderboard/studentRankingService.js';
import LeaderboardHeader from '../../components/student-leaderboard/LeaderboardHeader.jsx';
import LeaderboardFilters from '../../components/student-leaderboard/LeaderboardFilters.jsx';
import StudentRankingBanner from '../../components/student-leaderboard/StudentRankingBanner.jsx';
import TopThreeLeaderboard from '../../components/student-leaderboard/TopThreeLeaderboard.jsx';
import LeaderboardTable from '../../components/student-leaderboard/LeaderboardTable.jsx';
import SalesforceVerificationBanner from '../../components/common/SalesforceVerificationBanner.jsx';
import { isSfVerified } from '../../utils/salesforceVerification.js';

const PAGE_SIZE = 15;

function LeaderboardSkeleton() {
  return (
    <div className="space-y-4 animate-pulse" aria-label="Loading leaderboard">
      <div className="h-11 rounded-[12px] bg-[#EAF2FF]" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
        <div className="h-44 rounded-[16px] bg-white border border-[#E8EEF1]" />
        <div className="h-52 rounded-[16px] bg-white border border-[#CFE2FF]" />
        <div className="h-44 rounded-[16px] bg-white border border-[#E8EEF1]" />
      </div>
      <div className="h-96 rounded-[16px] bg-white border border-[#E8EEF1]" />
    </div>
  );
}

export default function StudentLeaderboard() {
  const [category, setCategory] = useState('attendance');
  const [scope, setScope] = useState('batch');
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState(null);

  const loadLeaderboard = useCallback(async (nextScope, nextCategory) => {
    setLoading(true);
    setError('');
    try {
      const res = await leaderboardService.getStudentLeaderboard({
        scope: nextScope,
        category: nextCategory,
      });
      setData(res);
    } catch (err) {
      setError(
        err?.response?.data?.message || err?.message || 'Unable to load leaderboard rankings right now.',
      );
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaderboard(scope, category);
  }, [scope, category, loadLeaderboard]);

  const handleCategoryChange = useCallback((nextCat) => {
    setCategory(nextCat);
    setPage(1);
    setData(null);
  }, []);

  const handleScopeChange = useCallback((nextScope) => {
    setScope(nextScope);
    setPage(1);
    setData(null);
  }, []);

  const handleSearchChange = useCallback((q) => {
    setSearchQuery(q);
    setPage(1);
  }, []);

  const rankedEntries = useMemo(() => {
    if (!data?.entries) return [];
    return rankLeaderboardEntries(data.entries, category);
  }, [data, category]);

  const topThree = useMemo(() => rankedEntries.slice(0, 3), [rankedEntries]);
  const currentStudent = useMemo(
    () => data?.currentStudent || rankedEntries.find((e) => e.isCurrentUser) || null,
    [data, rankedEntries],
  );
  const totalRanked = data?.totalRanked ?? rankedEntries.length;

  const filteredEntries = useMemo(
    () => filterLeaderboardEntries(rankedEntries, searchQuery),
    [rankedEntries, searchQuery],
  );

  return (
    <div className="w-full space-y-5">
      <LeaderboardHeader />

      <LeaderboardFilters
        category={category}
        scope={scope}
        onCategoryChange={handleCategoryChange}
        onScopeChange={handleScopeChange}
        disabled={loading}
      />

      {feedback ? (
        <div
          role="status"
          className={`rounded-[12px] px-4 py-2.5 text-[12.5px] font-medium flex items-center justify-between gap-2 ${
            feedback.type === 'error'
              ? 'bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C]'
              : 'bg-[#E7F8EE] border border-[#BBF7D0] text-[#15803D]'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'error' ? <AlertCircle size={15} /> : <CheckCircle2 size={15} />}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-current opacity-75 hover:opacity-100 text-[12px] font-bold cursor-pointer bg-transparent border-0"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {loading && !data ? (
        <LeaderboardSkeleton />
      ) : error && !data ? (
        <div className="bg-white rounded-[16px] border border-[#FECACA] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#FEE2E2] text-[#DC2626] flex items-center justify-center shrink-0">
              <AlertCircle size={20} />
            </div>
            <div>
              <h2 className="text-[15px] font-bold text-[#1B2124]">Unable to load Leaderboard</h2>
              <p className="text-[13px] text-[#5C6B73] mt-0.5">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => loadLeaderboard(scope, category)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-[10px] bg-[#1A6FE0] text-white text-[13px] font-semibold hover:bg-[#155BB8] cursor-pointer shrink-0"
          >
            <RefreshCw size={14} />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <>
          {category === 'logins' && data?.salesforceConnection && !isSfVerified(data.salesforceConnection) ? (
            <SalesforceVerificationBanner
              connection={data.salesforceConnection}
              onVerified={() => loadLeaderboard(scope, category)}
            />
          ) : null}

          <StudentRankingBanner
            currentStudent={currentStudent}
            totalRanked={totalRanked}
            category={category}
            scope={scope}
          />

          <TopThreeLeaderboard
            topThree={topThree}
            category={category}
            scope={scope}
          />

          <LeaderboardTable
            entries={rankedEntries}
            filteredEntries={filteredEntries}
            category={category}
            scope={scope}
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            page={page}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            onExportSuccess={(msg) => setFeedback({ type: 'success', message: msg })}
            onExportError={(msg) => setFeedback({ type: 'error', message: msg })}
            loading={loading}
          />
        </>
      )}
    </div>
  );
}
