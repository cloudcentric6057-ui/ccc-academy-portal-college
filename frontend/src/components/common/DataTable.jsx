import React, { useState, useMemo, useEffect } from 'react';
import Icon from './Icon.jsx';
import EmptyState from './EmptyState.jsx';
import SearchableSelect from './SearchableSelect.jsx';
import { clamp, num, downloadCSV } from '../../utils/format.js';
import { btnClass, INPUT_CLS, SELECT_CLS, TABLE_CLS, TH_CLS, TD_CLS, TBODY_TR_CLS } from '../../utils/uiClasses.js';

const tableStateCache = new Map();

export default function DataTable({
  tableKey = 'tbl',
  rows = [],
  columns = [],
  pageSize = 10,
  caption = 'Data table',
  search = true,
  searchPlaceholder = 'Search…',
  searchText,
  initialQuery,
  filters = [],
  filterInit,
  exportName,
  toolbarRight,
  emptyTitle = 'No records found',
  emptyMsg = 'Try changing your search or filters.',
  rowClass,
}) {
  const getInitialState = () => {
    const cached = tableStateCache.get(tableKey);
    if (cached) {
      if (initialQuery !== undefined && initialQuery !== '') {
        return { ...cached, q: initialQuery, page: 1 };
      }
      return cached;
    }
    return {
      q: initialQuery || '',
      page: 1,
      sort: null,
      dir: 1,
      f: filterInit ? { ...filterInit } : {},
    };
  };

  const [state, setState] = useState(getInitialState);

  useEffect(() => {
    if (initialQuery !== undefined && initialQuery !== '') {
      setState((prev) => ({ ...prev, q: initialQuery, page: 1 }));
    }
  }, [initialQuery]);

  useEffect(() => {
    tableStateCache.set(tableKey, state);
  }, [tableKey, state]);

  const getVal = (col, row) => (col.value ? col.value(row) : row[col.key]);
  const getSearchText = useMemo(() => {
    if (searchText) return searchText;
    return (row) => columns.map((c) => getVal(c, row)).join(' ');
  }, [searchText, columns]);

  const filteredAndSorted = useMemo(() => {
    let list = rows;
    filters.forEach((f) => {
      if (state.f[f.key]) list = list.filter((r) => f.fn(r, state.f[f.key]));
    });
    if (state.q) {
      const q = state.q.toLowerCase();
      list = list.filter((r) => String(getSearchText(r)).toLowerCase().includes(q));
    }
    if (state.sort) {
      const col = columns.find((x) => x.key === state.sort);
      if (col) {
        list = [...list].sort((a, b) => {
          const x = getVal(col, a);
          const y = getVal(col, b);
          return (
            (typeof x === 'number' && typeof y === 'number'
              ? x - y
              : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true })) * state.dir
          );
        });
      }
    }
    return list;
  }, [rows, filters, state.f, state.q, state.sort, state.dir, columns, getSearchText]);

  const total = filteredAndSorted.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = clamp(state.page, 1, pages);
  const slice = filteredAndSorted.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const from = (currentPage - 1) * pageSize + 1;
  const to = Math.min(total, currentPage * pageSize);

  const pageNums = [];
  for (let p = Math.max(1, currentPage - 2); p <= Math.min(pages, Math.max(currentPage + 2, 5)); p++) {
    pageNums.push(p);
  }

  const handleSort = (key) => {
    setState((prev) =>
      prev.sort === key ? { ...prev, dir: prev.dir * -1 } : { ...prev, sort: key, dir: 1 }
    );
  };

  const handleExport = () => {
    const ec = columns.filter((c) => c.label && !c.noCsv);
    downloadCSV(exportName, [
      ec.map((c) => c.label),
      ...filteredAndSorted.map((r) => ec.map((c) => (c.csv ? c.csv(r) : getVal(c, r)))),
    ]);
  };

  return (
    <>
      <div className="flex gap-2.5 flex-wrap items-center px-[22px] pt-3.5 pb-1">
        {search !== false ? (
          <div className="relative flex-[1_1_220px] max-w-[320px]">
            <label className="sr-only" htmlFor={`${tableKey}-q`}>
              Search
            </label>
            <Icon
              name="search"
              size={16}
              className="absolute left-[11px] top-1/2 -translate-y-1/2 text-[#4d595e] pointer-events-none"
            />
            <input
              id={`${tableKey}-q`}
              className={`${INPUT_CLS} !pl-9`}
              type="search"
              placeholder={searchPlaceholder}
              value={state.q}
              onChange={(e) => setState((prev) => ({ ...prev, q: e.target.value, page: 1 }))}
            />
          </div>
        ) : null}
        {filters.map((f) => (
          <div key={f.key}>
            <label className="sr-only" htmlFor={`${tableKey}-f-${f.key}`}>
              {f.label}
            </label>
            <SearchableSelect
              className={`${SELECT_CLS} !w-auto min-w-[150px] max-w-[220px]`}
              id={`${tableKey}-f-${f.key}`}
              value={state.f[f.key] || ''}
              onChange={(e) =>
                setState((prev) => ({ ...prev, f: { ...prev.f, [f.key]: e.target.value }, page: 1 }))
              }
            >
              <option value="">All {f.label}</option>
              {f.options.map((o) => (
                <option key={String(o.value)} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SearchableSelect>
          </div>
        ))}
        <div className="ml-auto flex gap-2">
          {toolbarRight}
          {exportName ? (
            <button type="button" className={btnClass('secondary', { sm: true })} onClick={handleExport}>
              <Icon name="download" size={14} /> Export CSV
            </button>
          ) : null}
        </div>
      </div>

      <div>
        {total === 0 ? (
          <EmptyState title={emptyTitle} msg={emptyMsg} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className={TABLE_CLS}>
                <caption className="sr-only">{caption}</caption>
                <thead>
                  <tr>
                    {columns.map((c) => {
                      const sortable = c.sortable !== false && Boolean(c.label);
                      const ariaSort =
                        state.sort === c.key ? (state.dir > 0 ? 'ascending' : 'descending') : 'none';
                      return (
                        <th
                          key={c.key}
                          scope="col"
                          className={`${TH_CLS}${c.align === 'right' ? ' !text-right' : ''}`}
                          aria-sort={sortable ? ariaSort : undefined}
                        >
                          {sortable ? (
                            <button
                              type="button"
                              className="all-unset bg-transparent border-0 p-0 font-inherit text-inherit cursor-pointer inline-flex gap-1 items-center focus-visible:outline-3 focus-visible:outline-[#3385f0] rounded-[4px]"
                              onClick={() => handleSort(c.key)}
                            >
                              {c.label}
                              {state.sort === c.key ? (state.dir > 0 ? ' ↑' : ' ↓') : ''}
                            </button>
                          ) : (
                            c.label || ''
                          )}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {slice.map((r, idx) => (
                    <tr
                      key={r.id ?? idx}
                      className={`${TBODY_TR_CLS} ${rowClass ? rowClass(r) : ''}`.trim()}
                    >
                      {columns.map((c) => (
                        <td
                          key={c.key}
                          className={`${TD_CLS}${c.align === 'right' ? ' text-right' : ''}${
                            c.cls === 'actions'
                              ? ' whitespace-nowrap text-right [&_button+button]:ml-1'
                              : c.cls === 'nw'
                              ? ' whitespace-nowrap'
                              : c.cls
                              ? ` ${c.cls}`
                              : ''
                          }`}
                        >
                          {c.render ? c.render(r) : getVal(c, r)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-between items-center gap-3 px-[22px] pt-3 pb-4 text-[#4d595e] text-[13px] flex-wrap">
              <span>
                Showing {from}–{to} of {num(total)}
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  className="min-w-[34px] h-[34px] rounded-[8px] border border-transparent bg-transparent font-bold text-[#4d595e] inline-grid place-items-center hover:enabled:bg-[#ebf2f5] disabled:opacity-40 disabled:cursor-default"
                  disabled={currentPage === 1}
                  aria-label="Previous page"
                  onClick={() => setState((prev) => ({ ...prev, page: currentPage - 1 }))}
                >
                  <Icon name="chevL" size={16} />
                </button>
                {pageNums.map((p) => {
                  const active = p === currentPage;
                  return (
                    <button
                      key={p}
                      type="button"
                      className={`min-w-[34px] h-[34px] rounded-[8px] border border-transparent font-bold ${
                        active
                          ? 'bg-[#1a6fe0] text-white'
                          : 'bg-transparent text-[#4d595e] hover:bg-[#ebf2f5]'
                      }`}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => setState((prev) => ({ ...prev, page: p }))}
                    >
                      {p}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="min-w-[34px] h-[34px] rounded-[8px] border border-transparent bg-transparent font-bold text-[#4d595e] inline-grid place-items-center hover:enabled:bg-[#ebf2f5] disabled:opacity-40 disabled:cursor-default"
                  disabled={currentPage === pages}
                  aria-label="Next page"
                  onClick={() => setState((prev) => ({ ...prev, page: currentPage + 1 }))}
                >
                  <Icon name="chevR" size={16} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
