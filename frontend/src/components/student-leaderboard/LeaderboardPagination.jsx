import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function LeaderboardPagination({
  page = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 15,
  onPageChange,
}) {
  if (totalItems === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);
  const pages = Array.from({ length: Math.max(1, totalPages) }, (_, idx) => idx + 1);

  return (
    <div className="pt-4 mt-2 border-t border-[#E8EEF1] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="text-[12.5px] text-[#687780] tabular-nums">
        Showing {start}–{end} of {totalItems}
      </div>

      <div className="flex items-center gap-1.5 self-end sm:self-auto">
        <button
          type="button"
          onClick={() => onPageChange?.(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Previous page"
          className="w-8 h-8 rounded-[8px] border border-[#E8EEF1] bg-white hover:bg-[#F8FAFC] text-[#4D595E] flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronLeft size={15} />
        </button>

        {pages.map((p) => {
          const active = p === page;
          return (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange?.(p)}
              aria-current={active ? 'page' : undefined}
              className={`w-8 h-8 rounded-[8px] text-[12.5px] font-bold flex items-center justify-center cursor-pointer transition-colors ${
                active
                  ? 'bg-[#1A6FE0] text-white shadow-sm'
                  : 'bg-white border border-[#E8EEF1] text-[#4D595E] hover:bg-[#F8FAFC]'
              }`}
            >
              {p}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange?.(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Next page"
          className="w-8 h-8 rounded-[8px] border border-[#E8EEF1] bg-white hover:bg-[#F8FAFC] text-[#4D595E] flex items-center justify-center cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
