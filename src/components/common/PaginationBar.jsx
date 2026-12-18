import React from 'react';
import Icon from './Icon.jsx';

export default function PaginationBar({ page = 1, pages = 1, total = 0, limit = 25, onPageChange, onPage }) {
  const safeLimit = Math.max(1, Number(limit) || 25);
  const safePages = Math.max(1, Number(pages) || 1);
  const safePage = Math.min(Math.max(1, Number(page) || 1), safePages);
  const handleChange = onPageChange || onPage;

  if (!total || safePages <= 1) {
    return total ? (
      <div className="flex justify-between items-center gap-3 px-4 sm:px-[22px] pt-3 pb-4 text-[#4d595e] text-[13px]">
        <span>Showing {total} record{total === 1 ? '' : 's'}</span>
      </div>
    ) : null;
  }

  const from = (safePage - 1) * safeLimit + 1;
  const to = Math.min(total, safePage * safeLimit);
  const start = Math.max(1, Math.min(safePage - 2, safePages - 4));
  const end = Math.min(safePages, Math.max(safePage + 2, 5));
  const nums = [];
  for (let p = start; p <= end; p++) {
    nums.push(p);
  }

  return (
    <div className="flex justify-between items-center gap-3 px-4 sm:px-[22px] pt-3 pb-4 text-[#4d595e] text-[13px] flex-wrap">
      <span>
        Showing {from}–{to} of {total}
      </span>
      <div className="flex gap-1 flex-wrap">
        <button
          type="button"
          className="min-w-[34px] h-[34px] rounded-[8px] border border-transparent bg-transparent font-bold text-[#4d595e] inline-grid place-items-center hover:enabled:bg-[#ebf2f5] disabled:opacity-40 disabled:cursor-default"
          disabled={safePage <= 1 || !handleChange}
          aria-label="Previous page"
          onClick={() => handleChange?.(safePage - 1)}
        >
          <Icon name="chevL" size={16} />
        </button>
        {nums.map((p) => (
          <button
            key={p}
            type="button"
            className={`min-w-[34px] h-[34px] rounded-[8px] border border-transparent font-bold ${
              p === safePage ? 'bg-[#1a6fe0] text-white' : 'bg-transparent text-[#4d595e] hover:bg-[#ebf2f5]'
            }`}
            aria-current={p === safePage ? 'page' : undefined}
            onClick={() => handleChange?.(p)}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          className="min-w-[34px] h-[34px] rounded-[8px] border border-transparent bg-transparent font-bold text-[#4d595e] inline-grid place-items-center hover:enabled:bg-[#ebf2f5] disabled:opacity-40 disabled:cursor-default"
          disabled={safePage >= safePages || !handleChange}
          aria-label="Next page"
          onClick={() => handleChange?.(safePage + 1)}
        >
          <Icon name="chevR" size={16} />
        </button>
      </div>
    </div>
  );
}
