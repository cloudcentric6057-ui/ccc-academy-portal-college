import React from 'react';
import { BookOpen, FileText, Video } from 'lucide-react';

const RESOURCE_ACTIONS = [
  { key: 'readings', label: 'Readings', icon: BookOpen },
  { key: 'videos', label: 'Videos', icon: Video },
  { key: 'assignments', label: 'Assignments', icon: FileText },
];

export default function SessionResourceButtons({ session, onOpenResources }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {RESOURCE_ACTIONS.map(({ key, label, icon: Icon }) => (
        <button
          key={key}
          type="button"
          onClick={() => onOpenResources?.(session, key)}
          className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#DCE8F8] bg-[#F4F8FF] hover:bg-[#E7F1FF] text-[#1A6FE0] text-[12px] font-semibold px-2.5 py-1 transition-colors cursor-pointer"
        >
          <Icon size={12.5} strokeWidth={2} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
