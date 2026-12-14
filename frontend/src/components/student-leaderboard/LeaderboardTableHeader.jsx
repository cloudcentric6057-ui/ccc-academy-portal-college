import React from 'react';

export default function LeaderboardTableHeader({ columns = [] }) {
  return (
    <thead>
      <tr className="bg-[#F4F8FA] text-[12px] font-semibold text-[#5C6B73]">
        {columns.map((col, idx) => {
          const alignCls =
            col.align === 'right'
              ? 'text-right'
              : col.align === 'center'
              ? 'text-center'
              : 'text-left';
          const radiusCls =
            idx === 0
              ? 'rounded-l-[8px]'
              : idx === columns.length - 1
              ? 'rounded-r-[8px]'
              : '';
          return (
            <th
              key={col.key}
              className={`py-2.5 px-3.5 whitespace-nowrap ${alignCls} ${radiusCls}`}
            >
              {col.label}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}
