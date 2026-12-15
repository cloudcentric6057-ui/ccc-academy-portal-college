import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutGrid,
  Users,
  Calendar,
  Trophy,
  Award,
  FileText,
} from 'lucide-react';
import { COORDINATOR_NAV_SECTIONS } from './coordinatorNavConfig.js';

const ICON_MAP = {
  LayoutGrid,
  Users,
  Calendar,
  Trophy,
  Award,
  FileText,
};

export function CoordinatorSidebarMenuItem({ item, isActive, onNavigate }) {
  const IconComp = ICON_MAP[item.icon] || LayoutGrid;

  return (
    <Link
      to={item.to}
      aria-current={isActive ? 'page' : undefined}
      onClick={onNavigate}
      className={`flex items-center gap-3.5 min-h-[52px] px-4 py-3 rounded-[12px] text-[15px] leading-[1.35] transition-colors duration-150 hover:!no-underline ${
        isActive
          ? 'bg-[#E7F1FF] text-[#2996FF] font-semibold'
          : 'text-[#52616A] font-medium hover:bg-[#F4F8FA] hover:text-[#1B2124]'
      }`}
    >
      <IconComp
        size={20}
        strokeWidth={1.85}
        className={`shrink-0 ${isActive ? 'text-[#2996FF]' : 'text-[#52616A]'}`}
        aria-hidden="true"
      />
      <span className="truncate">{item.label}</span>
    </Link>
  );
}

export function CoordinatorSidebarGroup({ section, currentPath, onNavigate }) {
  const isItemActive = (item) => {
    const paths = item.matchPaths || [item.to];
    return paths.some((p) => currentPath === p || currentPath.startsWith(`${p}/`));
  };

  return (
    <div>
      <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#52616A] px-3.5 pb-2">
        {section.heading}
      </div>
      <div className="space-y-1">
        {section.items.map((item) => (
          <CoordinatorSidebarMenuItem
            key={item.id}
            item={item}
            isActive={isItemActive(item)}
            onNavigate={onNavigate}
          />
        ))}
      </div>
    </div>
  );
}

export default function CoordinatorSidebar({
  currentPath = '',
  navOpen = false,
  onNavigate,
}) {
  return (
    <aside
      aria-label="Coordinator Navigation"
      className={`bg-[#FFFFFF] border-r border-[#E1E5E9] flex flex-col z-[60] overflow-hidden lg:sticky lg:top-0 lg:h-screen lg:w-[300px] max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:w-[300px] max-lg:max-w-[85vw] max-lg:transition-transform max-lg:duration-200 max-lg:ease-out max-lg:shadow-[var(--shadow-1)] ${
        navOpen ? 'max-lg:translate-x-0' : 'max-lg:-translate-x-full'
      }`}
    >
      {/* Logo Section */}
      <div className="px-6 h-[68px] border-b border-[#dfe8ed] flex items-center justify-center shrink-0 bg-white">
        <Link
          to="/coordinator/dashboard"
          onClick={onNavigate}
          className="inline-flex items-center justify-center hover:!no-underline"
        >
          <img
            src="/assets/cloudcentric-academy-logo.png"
            alt="CloudCentric Academy"
            className="block w-auto h-[34px] object-contain"
            width="195"
            height="34"
          />
        </Link>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
        {COORDINATOR_NAV_SECTIONS.map((section) => (
          <CoordinatorSidebarGroup
            key={section.id}
            section={section}
            currentPath={currentPath}
            onNavigate={onNavigate}
          />
        ))}
      </nav>
    </aside>
  );
}
