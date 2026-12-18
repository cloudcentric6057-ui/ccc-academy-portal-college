import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ExternalLink, FileText, Video, X } from 'lucide-react';
import ModalPortal from '../common/ModalPortal.jsx';

const RESOURCE_TABS = [
  { key: 'readings', label: 'Readings', icon: BookOpen },
  { key: 'videos', label: 'Videos', icon: Video },
  { key: 'assignments', label: 'Assignments', icon: FileText },
];

export default function SessionResourcesModal({ session, initialTab = 'readings', onClose }) {
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    setActiveTab(initialTab || 'readings');
  }, [initialTab, session]);

  useEffect(() => {
    if (!session) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, onClose]);

  if (!session) return null;

  const items = session.resources?.[activeTab] || [];

  return (
    <ModalPortal onClose={onClose} zClass="z-[110]">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Resources for ${session.title}`}
        className="my-auto mx-auto bg-white rounded-[18px] border border-[#E7EEF2] shadow-xl w-full max-w-xl max-h-[calc(100dvh-24px)] sm:max-h-[90dvh] flex flex-col overflow-hidden"
      >
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b border-[#EDF2F5] shrink-0">
          <div className="min-w-0">
            <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#1A6FE0]">
              Session #{session.sessionNumber} · {session.moduleCode}
            </div>
            <h3 className="text-[16px] sm:text-[17px] font-extrabold text-[#1B2124] mt-0.5 truncate">
              {session.title}
            </h3>
            <p className="text-[12px] text-[#5C6B73] mt-0.5">
              {session.dayOfWeek}, {session.dayNumber} {session.monthLabel} · {session.timeRange} ·{' '}
              {session.trainerName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close session resources"
            className="p-1.5 rounded-[8px] text-[#5C6B73] hover:bg-[#F1F5F9] hover:text-[#1B2124] cursor-pointer shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        <div className="px-4 sm:px-6 pt-3 sm:pt-4 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-[10px] bg-[#EBF2F5] max-w-full overflow-x-auto">
            {RESOURCE_TABS.map(({ key, label, icon: Icon }) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-[12px] whitespace-nowrap cursor-pointer transition-all ${
                    active
                      ? 'bg-white text-[#1B2124] font-bold shadow-[0_1px_2px_rgba(0,0,0,0.08)]'
                      : 'text-[#4D595E] hover:text-[#1B2124] font-semibold'
                  }`}
                >
                  <Icon size={13.5} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-3 flex-1 min-h-0 overflow-y-auto">
          {items.length === 0 ? (
            <div className="rounded-[12px] border border-dashed border-[#D9E3EA] bg-[#F8FAFC] p-6 text-center text-[13px] text-[#5C6B73]">
              No {activeTab} uploaded for this session yet.
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="rounded-[12px] border border-[#E7EEF2] bg-[#FAFCFD] p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[13.5px] font-bold text-[#1B2124]">{item.title}</div>
                  {item.duration ? (
                    <div className="text-[11.5px] font-semibold text-[#1A6FE0] mt-0.5">
                      {item.duration}
                    </div>
                  ) : null}
                  <p className="text-[12.5px] text-[#5C6B73] mt-1 leading-relaxed">{item.summary}</p>
                </div>
                {item.url ? (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-[8px] border border-[#DCE8F8] bg-[#F4F8FF] hover:bg-[#E7F1FF] text-[#1A6FE0] text-[12px] font-semibold px-2.5 py-1 shrink-0 !no-underline"
                  >
                    <span>Open</span>
                    <ExternalLink size={12} />
                  </a>
                ) : (
                  <Link
                    to="/student/salesforce-data"
                    onClick={onClose}
                    className="inline-flex items-center gap-1 rounded-[8px] border border-[#DCE8F8] bg-[#F4F8FF] hover:bg-[#E7F1FF] text-[#1A6FE0] text-[12px] font-semibold px-2.5 py-1 shrink-0 !no-underline"
                  >
                    <span>Practice Lab</span>
                  </Link>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
