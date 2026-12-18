import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { NAV_LINKS } from '../../data/homepageData.js';

export default function Navigation({
  activeSection = '',
  onNavigateSection,
  mobile = false,
  menuOpen = false,
  onAfterClick,
}) {
  const [openDropdown, setOpenDropdown] = useState(null);
  const navRef = useRef(null);

  useEffect(() => {
    if (!openDropdown) return undefined;
    const onPointerDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setOpenDropdown(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openDropdown]);

  useEffect(() => {
    if (mobile && !menuOpen) {
      setOpenDropdown(null);
    }
  }, [mobile, menuOpen]);

  const handleItemClick = (e, item) => {
    e.preventDefault();
    setOpenDropdown(null);
    onNavigateSection?.(item.href);
    onAfterClick?.();
  };

  if (mobile) {
    return (
      <nav ref={navRef} aria-label="Mobile navigation" className="flex flex-col gap-1">
        {NAV_LINKS.map((item) => {
          const sectionId = item.href.replace(/^#/, '');
          const isActive = activeSection === sectionId;
          const hasChildren = Array.isArray(item.children) && item.children.length > 0;
          const isSubOpen = openDropdown === item.href;

          if (hasChildren) {
            return (
              <div key={item.href} className="flex flex-col">
                <button
                  type="button"
                  tabIndex={menuOpen ? undefined : -1}
                  aria-expanded={isSubOpen}
                  onClick={() => setOpenDropdown((prev) => (prev === item.href ? null : item.href))}
                  className={`min-h-[44px] w-full flex items-center justify-between px-3.5 py-2.5 rounded-[10px] text-[15px] font-semibold border-0 transition-colors touch-manipulation ${
                    isActive
                      ? 'bg-[#eaf4ff] text-[#1a6fe0]'
                      : 'bg-transparent text-[#4d5963] hover:text-[#1a6fe0] hover:bg-[#f4f8fb]'
                  }`}
                >
                  <span>{item.label}</span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`transition-transform duration-200 ${isSubOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out ${
                    isSubOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                  aria-hidden={!isSubOpen}
                >
                  <div className="overflow-hidden pl-3">
                    {item.children.map((child) => (
                      <a
                        key={child.href}
                        href={child.href}
                        tabIndex={menuOpen && isSubOpen ? undefined : -1}
                        onClick={(e) => handleItemClick(e, child)}
                        className="min-h-[40px] flex items-center px-3.5 py-2 rounded-[8px] text-[14px] font-medium text-[#4d5963] hover:text-[#1a6fe0] hover:bg-[#f4f8fb] no-underline hover:no-underline"
                      >
                        {child.label}
                      </a>
                    ))}
                  </div>
                </div>
              </div>
            );
          }

          return (
            <a
              key={item.href}
              href={item.href}
              tabIndex={menuOpen ? undefined : -1}
              aria-current={isActive ? 'location' : undefined}
              onClick={(e) => handleItemClick(e, item)}
              className={`min-h-[44px] flex items-center px-3.5 py-2.5 rounded-[10px] text-[15px] font-semibold no-underline hover:no-underline transition-colors touch-manipulation ${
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
    <nav
      ref={navRef}
      aria-label="Primary navigation"
      className="hidden lg:flex cc-nav-list lg:gap-5 xl:gap-[26px] min-w-0"
    >
      {NAV_LINKS.map((item) => {
        const sectionId = item.href.replace(/^#/, '');
        const isActive = activeSection === sectionId;
        const hasChildren = Array.isArray(item.children) && item.children.length > 0;
        const isSubOpen = openDropdown === item.href;

        if (hasChildren) {
          return (
            <div key={item.href} className="relative">
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={isSubOpen}
                onClick={() => setOpenDropdown((prev) => (prev === item.href ? null : item.href))}
                className={`cc-nav-link gap-1 bg-transparent border-0 ${isActive ? 'is-active' : ''}`}
              >
                <span>{item.label}</span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={`transition-transform duration-150 ${isSubOpen ? 'rotate-180' : ''}`}
                />
              </button>
              <div
                className={`absolute left-0 top-[calc(100%+10px)] min-w-[200px] rounded-[12px] bg-white border border-[#dfe8ef] shadow-[0_12px_28px_rgba(14,24,36,0.1)] p-1.5 z-50 transition-[opacity,transform,visibility] duration-150 ease-out ${
                  isSubOpen
                    ? 'opacity-100 translate-y-0 visible pointer-events-auto'
                    : 'opacity-0 -translate-y-1 invisible pointer-events-none'
                }`}
              >
                {item.children.map((child) => (
                  <a
                    key={child.href}
                    href={child.href}
                    tabIndex={isSubOpen ? undefined : -1}
                    onClick={(e) => handleItemClick(e, child)}
                    className="flex items-center px-3 py-2 rounded-[8px] text-[13.5px] font-semibold text-[#4d5963] hover:text-[#1a6fe0] hover:bg-[#f4f8fb] no-underline hover:no-underline whitespace-nowrap"
                  >
                    {child.label}
                  </a>
                ))}
              </div>
            </div>
          );
        }

        return (
          <a
            key={item.href}
            href={item.href}
            aria-current={isActive ? 'location' : undefined}
            onClick={(e) => handleItemClick(e, item)}
            className={`cc-nav-link ${isActive ? 'is-active' : ''}`}
          >
            {item.label}
          </a>
        );
      })}
    </nav>
  );
}
