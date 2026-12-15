import React, { useMemo } from 'react';
import SearchableSelect from '../../common/SearchableSelect.jsx';

export default function BatchFilter({ batches = [], value = 'all', onChange }) {
  const options = useMemo(
    () => [
      { value: 'all', label: 'All batches' },
      ...batches.map((b) => ({
        value: b.id,
        label: b.code || b.name,
      })),
    ],
    [batches],
  );

  return (
    <div className="flex items-center">
      <div className="w-full sm:w-[190px]">
        <SearchableSelect
          aria-label="Filter by batch"
          value={value}
          onChange={(valOrEvent) => {
            const next = typeof valOrEvent === 'string' ? valOrEvent : valOrEvent?.target?.value;
            onChange?.(next || 'all');
          }}
          options={options}
          placeholder="All batches"
          searchPlaceholder="Search batch..."
          className="w-full h-[38px] px-3 rounded-[10px] border border-[#DCE5EB] bg-white text-[13px] font-medium text-[#1B2124] focus:outline-none focus:border-[#1E88E5] focus:ring-2 focus:ring-[#1E88E5]/15 transition-colors cursor-pointer"
        />
      </div>
    </div>
  );
}
