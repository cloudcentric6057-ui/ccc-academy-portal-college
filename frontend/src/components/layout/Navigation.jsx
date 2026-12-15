import React from 'react';
import { NAV_LINKS } from '../../data/homepageData.js';

export default function Navigation({
  activeSection = '',
  onNavigateSection,
  mobile = false,
  onAfterClick,
}) {
  if (mobile) {
    return (
      <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
        {NAV_LINKS.map((item) => {
          const isActive = activeSection === item.href.replace('#', '');
          return (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => {
                e.preventDefault();
                onNavigateSection?.(item.href);
                onAfterClick?.();
              }}
              className={`px-3.5 py-2.5 rounded-[8px] text-[14px] font-semibold no-underline hover:no-underline transition-colors ${
                isActive
                  ? 'bg-[#eaf4ff] text-[#1a6fe0]'
                  : 'text-[#4d5963] hover:text-[#1a6fe0] hover:bg-[#f4f8fb]'
              }`}
            >
              {item.label}
            </a>
          );
        })}
      </nav>
    );
  }

  return (
    <nav aria-label="Primary navigation" className="hidden min-[761px]:flex cc-nav-list">
      {NAV_LINKS.map((item) => {
        const isActive = activeSection === item.href.replace('#', '');
        return (
          <a
            key={item.href}
            href={item.href}
            onClick={(e) => {
              e.preventDefault();
              onNavigateSection?.(item.href);
            }}
            className={`cc-nav-link ${isActive ? 'is-active' : ''}`}
          >
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}
