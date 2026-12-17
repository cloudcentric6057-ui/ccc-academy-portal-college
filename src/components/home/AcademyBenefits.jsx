import React from 'react';
import { ACADEMY_BENEFITS } from '../../data/homepageData.js';
import { HomeContainer } from './SectionHeading.jsx';

export default function AcademyBenefits() {
  return (
    <section className="section-compact cc-section-light">
      <HomeContainer>
        <div className="cc-callout-grid">
          {ACADEMY_BENEFITS.map((benefit) => {
            const isBlue = benefit.tone === 'blue';
            return (
              <article
                key={benefit.id}
                className="cc-callout-card relative overflow-hidden flex flex-col justify-start"
              >
                <div
                  aria-hidden="true"
                  className={`absolute top-0 bottom-0 left-0 w-[4px] ${
                    isBlue ? 'bg-[#1a6fe0]' : 'bg-[#f48221]'
                  }`}
                />
                <span
                  className="text-[11px] font-extrabold uppercase tracking-[0.08em]"
                  style={{ color: isBlue ? '#1a6fe0' : '#c95f08' }}
                >
                  {benefit.eyebrow}
                </span>

                <h3 className="mt-2 text-[17px] font-extrabold text-[#141c24] leading-snug">
                  {benefit.title}
                </h3>
                <p className="mt-1.5 text-[13.5px] leading-[1.6] text-[#4d5963]">
                  {benefit.description}
                </p>
              </article>
            );
          })}
        </div>
      </HomeContainer>
    </section>
  );
}
