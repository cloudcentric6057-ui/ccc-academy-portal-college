import React, { useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function SessionPagination({
  pagination,
  onPageChange,
  onLimitChange,
}) {
  const {
    total = 0,
    page = 1,
    limit = 12,
    pages = 1,
    startIndex = 0,
    endIndex = 0,
  } = pagination || {};

  const pageNumbers = useMemo(() => {
    if (pages <= 7) {
      return Array.from({ length: pages }, (_, i) => i + 1);
    }
    const items = [1];
    const start = Math.max(2, page - 1);
    const end = Math.min(pages - 1, page + 1);
    if (start > 2) items.push('ellipsis-left');
    for (let p = start; p <= end; p += 1) {
      items.push(p);
    }
    if (end < pages - 1) items.push('ellipsis-right');
    items.push(pages);
    return items;
  }, [page, pages]);

  return (
    <div className="px-4 py-3.5 border-t border-[#EEF3F6] flex flex-col sm:flex-row items-center justify-between gap-3 bg-white">
      <div className="flex items-center gap-3 text-[12.5px] text-[#5C6B73]">
        <span>
          Showing {startIndex}–{endIndex} of {total}
        </span>

        {onLimitChange ? (
          <select
            aria-label="Records per page"
            value={limit}
            onChange={(e) => onLimitChange?.(Number(e.target.value))}
            className="h-7 px-2 rounded-[7px] border border-[#DCE5EB] bg-white text-[12px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5]"
          >
            <option value={12}>12 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
          </select>
        ) : null}
      </div>

      <nav aria-label="Sessions table pagination" className="flex items-center gap-1 flex-wrap justify-center">
        <button
          type="button"
          onClick={() => onPageChange?.(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
          className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
        >
          <ChevronLeft size={15} />
        </button>

        {pageNumbers.map((item) => {
          if (typeof item !== 'number') {
            return (
              <span
                key={item}
                className="w-8 h-8 flex items-center justify-center text-[12.5px] text-[#8C9BA5] select-none"
              >
                …
              </span>
            );
          }

          const isCurrent = item === page;
          return (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange?.(item)}
              aria-current={isCurrent ? 'page' : undefined}
              className={`w-8 h-8 rounded-[8px] text-[12.5px] font-semibold flex items-center justify-center transition-colors cursor-pointer tabular-nums ${
                isCurrent
                  ? 'bg-[#1E88E5] text-white shadow-[0_1px_2px_rgba(30,136,229,0.28)]'
                  : 'text-[#4D595E] hover:bg-[#F4F8FA]'
              }`}
            >
              {item}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onPageChange?.(page + 1)}
          disabled={page >= pages}
          aria-label="Next page"
          className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#5C6B73] hover:bg-[#F4F8FA] disabled:opacity-40 disabled:pointer-events-none cursor-pointer transition-colors"
        >
          <ChevronRight size={15} />
        </button>
      </nav>
    </div>
  );
}
