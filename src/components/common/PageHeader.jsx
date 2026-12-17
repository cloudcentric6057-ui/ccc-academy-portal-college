import React from 'react';

export default function PageHeader({ title, sub, actions }) {
  return (
    <div className="flex items-end justify-between gap-4 flex-wrap mb-[22px]">
      <div>
        <h1
          className="text-[27px] max-sm:text-[22px] leading-[1.2] font-extrabold tracking-[-0.02em] focus:outline-none"
          tabIndex={-1}
          id="page-title"
        >
          {title}
        </h1>
        {sub ? <p className="text-[#4d595e] mt-1">{sub}</p> : null}
      </div>
      {actions ? <div className="flex gap-2.5 flex-wrap">{actions}</div> : null}
    </div>
  );
}
