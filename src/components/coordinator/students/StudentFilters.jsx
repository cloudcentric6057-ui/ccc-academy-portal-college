import React, { useMemo } from 'react';
import { Download, Search, X } from 'lucide-react';
import SearchableSelect from '../../common/SearchableSelect.jsx';

export default function StudentFilters({
  search = '',
  salesforceCertified = 'all',
  certificateDownloaded = 'all',
  programme = 'all',
  programmes = [],
  exporting = false,
  onSearchChange,
  onSalesforceCertifiedChange,
  onCertificateDownloadedChange,
  onProgrammeChange,
  onExportCsv,
}) {
  const programmeOptions = useMemo(
    () => [
      { value: 'all', label: 'All Programmes' },
      ...programmes.map((p) => ({ value: p, label: p })),
    ],
    [programmes],
  );

  const certOptions = [
    { value: 'all', label: 'All Salesforce Certified' },
    { value: 'yes', label: 'Yes' },
    { value: 'no', label: 'No' },
  ];

  const dlOptions = [
    { value: 'all', label: 'All Certificate Downloaded' },
    { value: 'yes', label: 'Yes' },
    { value: 'no', label: 'No' },
  ];

  const handleSelectValue = (cb) => (valOrEvent) => {
    const next = typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
    cb?.(next || 'all');
  };

  return (
    <div className="p-4 border-b border-[#EEF3F6] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
        {/* Search Input */}
        <div className="relative w-full sm:flex-1 sm:min-w-[220px] sm:max-w-[280px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8C9BA5] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search name, email, reg no..."
            aria-label="Search students by name, email, or registration number"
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

        {/* Salesforce Certified Filter */}
        <div className="w-full sm:w-[195px]">
          <SearchableSelect
            aria-label="Filter by Salesforce Certified"
            value={salesforceCertified}
            onChange={handleSelectValue(onSalesforceCertifiedChange)}
            options={certOptions}
            className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
          />
        </div>

        {/* Certificate Downloaded Filter */}
        <div className="w-full sm:w-[215px]">
          <SearchableSelect
            aria-label="Filter by Certificate Downloaded"
            value={certificateDownloaded}
            onChange={handleSelectValue(onCertificateDownloadedChange)}
            options={dlOptions}
            className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
          />
        </div>

        {/* Programme Filter */}
        <div className="w-full sm:w-[165px]">
          <SearchableSelect
            aria-label="Filter by Programme"
            value={programme}
            onChange={handleSelectValue(onProgrammeChange)}
            options={programmeOptions}
            searchPlaceholder="Search programme..."
            className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
          />
        </div>
      </div>

      {/* Export CSV Button */}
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
