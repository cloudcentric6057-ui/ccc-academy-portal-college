import React from 'react';
import { getCategoryConfig } from '../../services/leaderboard/studentRankingService.js';
import LeaderboardSearch from './LeaderboardSearch.jsx';
import LeaderboardExport from './LeaderboardExport.jsx';
import LeaderboardTableHeader from './LeaderboardTableHeader.jsx';
import LeaderboardTableRow from './LeaderboardTableRow.jsx';
import LeaderboardPagination from './LeaderboardPagination.jsx';

export default function LeaderboardTable({
  entries = [],
  filteredEntries = [],
  category = 'attendance',
  scope = 'batch',
  searchQuery = '',
  onSearchChange,
  page = 1,
  pageSize = 15,
  onPageChange,
  onExportSuccess,
  onExportError,
  loading = false,
}) {
  const cfg = getCategoryConfig(category);
  const columns = cfg.columns;

  const totalItems = filteredEntries.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredEntries.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <section className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-5 sm:p-6 min-w-0">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <LeaderboardSearch value={searchQuery} onChange={onSearchChange} />
        <LeaderboardExport
          entries={filteredEntries}
          category={category}
          scope={scope}
          onExportSuccess={onExportSuccess}
          onExportError={onExportError}
        />
      </div>

      {loading ? (
        <div className="space-y-3 py-4 animate-pulse" aria-label="Updating leaderboard">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-12 rounded-[10px] bg-[#F4F8FA]" />
          ))}
        </div>
      ) : pageRows.length === 0 ? (
        <div className="py-12 text-center text-[13.5px] text-[#687780]">
          {entries.length === 0
            ? 'No learners are ranked in this scope yet.'
            : 'No learners match your search query.'}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto -mx-2 px-2">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <LeaderboardTableHeader columns={columns} />
              <tbody className="divide-y divide-[#E8EEF1]">
                {pageRows.map((row) => (
                  <LeaderboardTableRow key={row.studentId || row.rank} row={row} columns={columns} />
                ))}
              </tbody>
            </table>
          </div>

          <LeaderboardPagination
            page={safePage}
            totalPages={totalPages}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={onPageChange}
          />
        </>
      )}
    </section>
  );
}
