import React from 'react';

export default function Card({ title, sub, actions, flush = false, className = '', children }) {
  return (
    <section
      className={`bg-white rounded-[14px] shadow-[var(--shadow-card)] border border-[#e7eef2] min-w-0 ${className}`.trim()}
    >
      {title ? (
        <div className="flex items-center justify-between gap-3 px-4 sm:px-[22px] pt-4 sm:pt-[18px] flex-wrap">
          <div className="min-w-0">
            <h3 className="text-[16px] font-bold tracking-[-0.01em]">{title}</h3>
            {sub ? <p className="text-[12px] text-[#4d595e] font-medium">{sub}</p> : null}
          </div>
          {actions ? <div className="flex items-center gap-2 sm:gap-3 flex-wrap">{actions}</div> : null}
        </div>
      ) : null}
      <div className={flush ? 'pt-3 px-0 pb-0' : 'px-4 sm:px-[22px] pt-4 sm:pt-[18px] pb-4 sm:pb-[22px]'}>{children}</div>
    </section>
  );
}
