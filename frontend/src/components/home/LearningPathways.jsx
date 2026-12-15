import React from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { LEARNING_PATHWAYS } from '../../data/homepageData.js';
import SectionHeading, { HomeContainer } from './SectionHeading.jsx';

export default function LearningPathways({
  onSelectProgramme,
  onViewSyllabus,
  onNavigateSection,
}) {
  return (
    <section id="programmes" className="section cc-section-tinted">
      <HomeContainer>
        <SectionHeading
          eyebrow={LEARNING_PATHWAYS.eyebrow}
          title={LEARNING_PATHWAYS.heading}
          description={LEARNING_PATHWAYS.description}
        />

        <div className="cc-pathways-grid">
          {LEARNING_PATHWAYS.cards.map((card) => {
            const isDark = card.variant === 'dark';
            return (
              <article
                key={card.id}
                className={`cc-pathway-card flex flex-col justify-between ${
                  isDark
                    ? 'cc-dark-anchor shadow-[0_14px_36px_rgba(14,24,36,0.18)]'
                    : 'bg-white text-[#141c24] border border-[#dfe8ef] shadow-[0_14px_36px_rgba(14,24,36,0.08)]'
                }`}
              >
                <div>
                  <span
                    className={`inline-block px-3 py-1 rounded-[999px] text-[12px] font-bold ${
                      isDark
                        ? 'bg-[#f48221]/18 border border-[#f48221]/30 text-[#ffb570]'
                        : 'bg-[#eaf4ff] text-[#1a6fe0]'
                    }`}
                  >
                    {card.badge}
                  </span>

                  <h3 className="mt-4 text-[23px] font-extrabold tracking-tight leading-snug">
                    {card.title}
                  </h3>
                  <div
                    className="mt-1.5 text-[13px] font-bold"
                    style={{ color: isDark ? '#8fd1ff' : '#1a6fe0' }}
                  >
                    {card.subtitle}
                  </div>

                  <p
                    className="mt-3 text-[14px] leading-[1.6]"
                    style={{ color: isDark ? '#cbd5e1' : '#4d5963' }}
                  >
                    {card.description}
                  </p>

                  <ul className="mt-5 space-y-2.5 list-none m-0 p-0">
                    {card.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-[13.5px] font-medium"
                        style={{ color: isDark ? '#e2e8f0' : '#141c24' }}
                      >
                        <Check
                          size={15}
                          strokeWidth={2.5}
                          className="shrink-0 mt-0.5"
                          style={{ color: isDark ? '#34d399' : '#0f8f5f' }}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    data-prefill={card.primaryCta.programme}
                    onClick={() =>
                      onSelectProgramme?.({
                        programme: card.primaryCta.programme,
                        inquiryType: card.primaryCta.inquiryType,
                      })
                    }
                    className={`${isDark ? 'btn-orange' : 'btn-primary'} btn`}
                  >
                    <span>{card.primaryCta.label}</span>
                    <ArrowRight size={15} />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (card.secondaryCta.tab && onViewSyllabus) {
                        onViewSyllabus(card.secondaryCta.tab);
                      } else {
                        onNavigateSection?.(card.secondaryCta.target);
                      }
                    }}
                    className={`${isDark ? 'btn-dark-outline' : 'btn-secondary'} btn`}
                  >
                    {card.secondaryCta.label}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </HomeContainer>
    </section>
  );
}
