import React from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Database,
  Activity,
  Calendar,
  Trophy,
  Award,
  User,
} from 'lucide-react';
import { STUDENT_NAV_SECTIONS } from './studentNavConfig.js';

const ICON_MAP = {
  LayoutDashboard,
  Database,
  Activity,
  Calendar,
  Trophy,
  Award,
  User,
};

export function SidebarMenuItem({ item, isActive, onNavigate }) {
  const IconComp = ICON_MAP[item.icon] || LayoutDashboard;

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

export default function StudentSidebar({
  currentPath = '',
  navOpen = false,
  onNavigate,
}) {
  const isItemActive = (item) => {
    const paths = item.matchPaths || [item.to];
    return paths.some((p) => currentPath === p || currentPath.startsWith(`${p}/`));
  };

  return (
    <aside
      aria-label="Student Navigation"
      className={`bg-[#FFFFFF] border-r border-[#E1E5E9] flex flex-col z-[60] overflow-y-auto lg:sticky lg:top-0 lg:h-screen lg:w-[300px] max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:w-[300px] max-lg:max-w-[85vw] max-lg:transition-transform max-lg:duration-200 max-lg:ease-out max-lg:shadow-[var(--shadow-1)] ${
        navOpen ? 'max-lg:translate-x-0' : 'max-lg:-translate-x-full'
      }`}
    >
      {/* Logo Section */}
      <div className="px-6 pt-5 pb-4 border-b border-[#E1E5E9] flex items-center justify-center shrink-0">
        <Link
          to="/student/dashboard"
          onClick={onNavigate}
          className="inline-flex items-center justify-center hover:!no-underline"
        >
          <img
            src="/assets/cloudcentric-academy-logo.png"
            alt="CloudCentric Academy — Where Industry Meets Academia."
            className="block w-full max-w-[205px] h-auto object-contain"
            width="205"
            height="62"
          />
        </Link>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 px-4 py-5 space-y-6">
        {STUDENT_NAV_SECTIONS.map((section) => (
          <div key={section.id}>
            <div className="text-[11px] font-bold tracking-[0.08em] uppercase text-[#52616A] px-3.5 pb-2">
              {section.heading}
            </div>
            <div className="space-y-1">
              {section.items.map((item) => (
                <SidebarMenuItem
                  key={item.id}
                  item={item}
                  isActive={isItemActive(item)}
                  onNavigate={onNavigate}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>
    </aside>
  );
}
