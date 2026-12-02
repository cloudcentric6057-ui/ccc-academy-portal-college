import React from 'react';

export default function Tabs({ tabs, active, onChange }) {
  return (
    <div className="flex gap-1 bg-[#ebf2f5] p-1 rounded-[10px] w-fit max-w-full overflow-x-auto" role="tablist">
      {tabs.map((t) => {
        const isActive = t.id === active;
        return (
          <button
            key={t.id}
            type="button"
            className={`border-0 px-3.5 py-[7px] rounded-[8px] font-bold text-[13px] whitespace-nowrap !no-underline transition-colors ${
              isActive
                ? 'bg-white text-[#1b2124] shadow-[0_1px_3px_rgba(0,0,0,0.1)]'
                : 'bg-transparent text-[#4d595e] hover:text-[#1b2124]'
            }`}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(t.id)}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}
