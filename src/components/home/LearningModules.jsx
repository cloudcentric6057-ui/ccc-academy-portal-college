import React, { useState } from 'react';
import { Check } from 'lucide-react';
import { LEARNING_MODULES } from '../../data/homepageData.js';
import SectionHeading, { HomeContainer } from './SectionHeading.jsx';

const MODULE_TOP_BORDERS = [
  'bg-[#1a6fe0]',
  'bg-[#f48221]',
  'bg-[#0f8f5f]',
];

export default function LearningModules({ activeTab, onTabChange }) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const isCampus = activeTab === 'campus';
  const modules = isCampus
    ? LEARNING_MODULES.campusModules
    : LEARNING_MODULES.industrialModules;
  const fullList = isCampus
    ? LEARNING_MODULES.fullSyllabus.campus
    : LEARNING_MODULES.fullSyllabus.industrial;

  return (
    <section id="roadmap" className="section cc-section-light">
      <HomeContainer>
        <SectionHeading
          eyebrow={LEARNING_MODULES.eyebrow}
          title={LEARNING_MODULES.heading}
          description={LEARNING_MODULES.description}
        />

        {/* Centered Pill Tab Switcher */}
        <div className="mb-8 flex justify-center">
          <div
            role="tablist"
            aria-label="Curriculum roadmap tracks"
            className="inline-flex flex-wrap justify-center p-1.5 rounded-[999px] bg-[#f4f8fb] border border-[#dfe8ef] gap-1"
          >
            {LEARNING_MODULES.tabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => onTabChange?.(tab.id)}
                  className={`rm-tab ${selected ? 'is-active' : ''}`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Three Module Cards */}
        <div className="cc-modules-grid">
          {modules.map((mod, idx) => (
            <article
              key={mod.title}
              className="cc-module-card relative overflow-hidden bg-white border border-[#dfe8ef] shadow-[0_4px_14px_rgba(14,24,36,0.05)] flex flex-col"
            >
              <div
                aria-hidden="true"
                className={`absolute top-0 left-0 right-0 h-[4px] ${
                  MODULE_TOP_BORDERS[idx % MODULE_TOP_BORDERS.length]
                }`}
              />
              <span className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6b7a86]">
                {mod.badge}
              </span>

              <h3 className="mt-2 text-[19px] font-extrabold text-[#141c24] tracking-tight leading-snug">
                {mod.title}
              </h3>
              <p className="mt-2 text-[13.5px] leading-[1.6] text-[#4d5963]">
                {mod.description}
              </p>

              <ul className="mt-4 space-y-2 list-none m-0 p-0">
                {mod.topics.map((topic) => (
                  <li
                    key={topic}
                    className="flex items-start gap-2 text-[13px] font-medium text-[#141c24]"
                  >
                    <Check
                      size={14}
                      strokeWidth={2.5}
                      className="text-[#0f8f5f] shrink-0 mt-0.5"
                    />
                    <span>{topic}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>

        {/* Inline Expandable Syllabus Drawer (no modal popup) */}
        <div className="cc-drawer-box">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-[15px] font-extrabold text-[#141c24]">
                {isCampus
                  ? 'Need the session-by-session breakdown of our flagship 90-hour elective?'
                  : 'Need the complete phase-by-phase Industrial & Live Capstone breakdown?'}
              </div>
              <p className="text-[13px] text-[#4d5963] mt-0.5">
                {isCampus
                  ? '45 sessions · 90 hours · 100% declarative across Platform, Admin, Sales Cloud, BA, Data Cloud, Analytics, Agentforce AI & Capstone.'
                  : '6 intensive phases covering Enterprise Apex, LWC, MuleSoft & SAP API integration, Data Cloud, Agentforce AI, and Live Capstone.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-expanded={drawerOpen}
              className="btn-secondary btn-sm shrink-0"
            >
              {drawerOpen
                ? `Hide All ${fullList.length} Modules`
                : `View All ${fullList.length} Modules`}
            </button>
          </div>

          {drawerOpen ? (
            <div className="mt-5 cc-drawer-grid">
              {fullList.map((item) => (
                <div key={item.number} className="cc-drawer-item flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                      <span className="px-2.5 py-0.5 rounded-[999px] bg-[#eaf4ff] text-[#1a6fe0] text-[11px] font-extrabold tabular-nums">
                        {item.number}
                      </span>
                      <span className="text-[11.5px] font-semibold text-[#6b7a86]">
                        {item.hours}
                      </span>
                    </div>
                    <h4 className="text-[14.5px] font-extrabold text-[#141c24] leading-snug">
                      {item.title}
                    </h4>
                    <p className="mt-1.5 text-[12.5px] leading-[1.55] text-[#4d5963]">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-3">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[6px] bg-[#fff2e6] text-[#c95f08] text-[11px] font-bold">
                      <span aria-hidden="true">★</span>
                      <span>{item.tag}</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </HomeContainer>
    </section>
  );
}
