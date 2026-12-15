import React from 'react';
import { LEARNING_APPROACH } from '../../data/homepageData.js';
import SectionHeading, { HomeContainer } from './SectionHeading.jsx';

export default function LearningApproach() {
  return (
    <section className="section cc-section-light">
      <HomeContainer>
        <SectionHeading
          eyebrow={LEARNING_APPROACH.eyebrow}
          title={LEARNING_APPROACH.heading}
          description={LEARNING_APPROACH.description}
        />

        <div className="cc-pillars-grid">
          {LEARNING_APPROACH.cards.map((card) => (
            <article key={card.number} className="cc-pillar-card flex flex-col">
              <div className="w-[42px] h-[42px] rounded-[10px] bg-[#eaf4ff] text-[#1a6fe0] text-[16px] font-extrabold inline-flex items-center justify-center mb-4 tabular-nums">
                {card.number}
              </div>

              <h3 className="text-[18px] font-extrabold text-[#141c24] tracking-tight leading-snug">
                {card.title}
              </h3>
              <p className="mt-2 text-[14px] leading-[1.6] text-[#4d5963]">
                {card.description}
              </p>
            </article>
          ))}
        </div>
      </HomeContainer>
    </section>
  );
}
