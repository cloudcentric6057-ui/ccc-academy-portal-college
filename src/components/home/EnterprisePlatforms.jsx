import React from 'react';
import { Check } from 'lucide-react';
import { ENTERPRISE_PLATFORMS } from '../../data/homepageData.js';
import SectionHeading, { HomeContainer } from './SectionHeading.jsx';
import { PlatformLogoMark } from './PlatformBrandLogos.jsx';

const TOP_BORDER_COLORS = [
  'bg-[#1a6fe0]',
  'bg-[#0f8f5f]',
  'bg-[#f48221]',
];

export default function EnterprisePlatforms() {
  return (
    <section id="platforms" className="section cc-section-light">
      <HomeContainer>
        <SectionHeading
          eyebrow={ENTERPRISE_PLATFORMS.eyebrow}
          title={ENTERPRISE_PLATFORMS.heading}
          description={ENTERPRISE_PLATFORMS.description}
        />

        <div className="cc-features-grid">
          {ENTERPRISE_PLATFORMS.cards.map((card, idx) => (
            <article
              key={card.id}
              className="cc-feature-card relative overflow-hidden bg-white border border-[#dfe8ef] shadow-[0_4px_14px_rgba(14,24,36,0.05)] flex flex-col"
            >
              <div
                aria-hidden="true"
                className={`absolute top-0 left-0 right-0 h-[4px] ${
                  TOP_BORDER_COLORS[idx % TOP_BORDER_COLORS.length]
                }`}
              />
              <div className="flex flex-wrap items-center gap-3.5 min-h-[38px]">
                {card.logos.map((logo) => (
                  <PlatformLogoMark key={logo} brand={logo} compact iconOnlySalesforce />
                ))}
              </div>

              <p className="mt-2.5 pb-3.5 mb-4 border-b border-[#dfe8ef] text-[12.5px] font-semibold text-[#6b7a86]">
                {card.tagline}
              </p>

              <ul className="space-y-2.5 list-none m-0 p-0">
                {card.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2.5 text-[13.5px] font-medium text-[#141c24]"
                  >
                    <Check size={14} strokeWidth={2.5} className="text-[#0f8f5f] shrink-0 mt-1" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </HomeContainer>
    </section>
  );
}
