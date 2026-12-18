import React, { useMemo } from 'react';
import { Download, Search, X } from 'lucide-react';
import SearchableSelect from '../../common/SearchableSelect.jsx';

export default function SessionFilters({
  search = '',
  status = 'UPCOMING',
  moduleCode = 'all',
  date = '',
  modules = [],
  exporting = false,
  onSearchChange,
  onStatusChange,
  onModuleChange,
  onDateChange,
  onExportCsv,
}) {
  const statusOptions = [
    { value: 'all', label: 'All statuses' },
    { value: 'UPCOMING', label: 'Upcoming' },
    { value: 'COMPLETED', label: 'Completed' },
    { value: 'LIVE', label: 'Live now' },
    { value: 'CANCELLED', label: 'Cancelled' },
  ];

  const moduleOptions = useMemo(
    () => [
      { value: 'all', label: 'All modules' },
      ...modules.map((m) => ({ value: m.code, label: m.label || `${m.code} · ${m.name}` })),
    ],
    [modules],
  );

  const handleSelect = (cb) => (valOrEvent) => {
    const next = typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
    cb?.(next || 'all');
  };

  return (
    <div className="p-4 border-b border-[#EEF3F6] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
        {/* Search */}
        <div className="relative w-full sm:flex-1 sm:min-w-[210px] sm:max-w-[270px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C9BA5] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search topic, trainer..."
            aria-label="Search sessions by topic, trainer, or batch"
            className="w-full h-[38px] pl-9 pr-8 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] placeholder:text-[#8C9BA5] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors"
          />
          {search ? (
            <button
              type="button"
              onClick={() => onSearchChange?.('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C9BA5] hover:text-[#1B2124] cursor-pointer"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>

        {/* Status Filter */}
        <div className="w-full sm:w-[145px]">
          <SearchableSelect
            aria-label="Filter by session status"
            value={status}
            onChange={handleSelect(onStatusChange)}
            options={statusOptions}
            className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
          />
        </div>

        {/* Module Filter */}
        <div className="w-full sm:w-[185px]">
          <SearchableSelect
            aria-label="Filter by module"
            value={moduleCode}
            onChange={handleSelect(onModuleChange)}
            options={moduleOptions}
            searchPlaceholder="Search module..."
            className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
          />
        </div>

        {/* Date Filter */}
        <div className="relative flex items-center w-full sm:w-auto">
          <input
            type="date"
            value={date}
            onChange={(e) => onDateChange?.(e.target.value)}
            aria-label="Filter by session date"
            className="w-full sm:w-auto h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5]"
          />
          {date ? (
            <button
              type="button"
              onClick={() => onDateChange?.('')}
              aria-label="Clear date filter"
              className="ml-1.5 text-[11.5px] font-semibold text-[#5C6B73] hover:text-[#1B2124] cursor-pointer"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      {/* Export CSV */}
      <button
        type="button"
        onClick={onExportCsv}
        disabled={exporting}
        className="inline-flex items-center justify-center gap-2 h-[38px] px-3.5 rounded-[10px] bg-white border border-[#DCE5EB] hover:bg-[#F4F8FA] text-[#1B2124] text-[13px] font-semibold transition-colors disabled:opacity-60 cursor-pointer shrink-0"
      >
        <Download size={14} className="text-[#4D595E]" />
        <span>{exporting ? 'Exporting…' : 'Export CSV'}</span>
      </button>
    </div>
  );
}
