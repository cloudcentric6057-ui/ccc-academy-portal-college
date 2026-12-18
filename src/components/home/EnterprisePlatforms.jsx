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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 lg:gap-[22px]">
          {ENTERPRISE_PLATFORMS.cards.map((card, idx) => (
            <article
              key={card.id}
              data-platform-card={card.id}
              className="relative overflow-hidden bg-white border border-[#dfe8ef] rounded-[22px] p-6 sm:p-[26px] shadow-[0_4px_14px_rgba(14,24,36,0.05)] flex flex-col h-full transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-[3px] hover:border-[rgba(26,111,224,0.38)] hover:shadow-[0_14px_36px_rgba(14,24,36,0.08)]"
            >
              <div
                aria-hidden="true"
                className={`absolute top-0 left-0 right-0 h-[4px] ${
                  TOP_BORDER_COLORS[idx % TOP_BORDER_COLORS.length]
                }`}
              />

              <div className="flex items-center min-h-[36px]">
                <PlatformLogoMark brand={card.logo} compact iconOnlySalesforce />
              </div>

              <h3 className="mt-3 text-[16.5px] font-extrabold tracking-[-0.015em] text-[#141c24] leading-[1.3]">
                {card.title}
              </h3>

              <p className="mt-1 pb-3.5 mb-4 border-b border-[#dfe8ef] text-[12.5px] font-semibold text-[#6b7a86] leading-[1.5]">
                {card.tagline}
              </p>

              <ul className="space-y-2.5 list-none m-0 p-0 flex-1">
                {card.features.map((feat) => (
                  <li
                    key={feat}
                    className="flex items-start gap-2.5 text-[13.5px] font-medium text-[#141c24] leading-[1.45]"
                  >
                    <Check
                      size={14}
                      strokeWidth={2.5}
                      className="text-[#0f8f5f] shrink-0 mt-1"
                      aria-hidden="true"
                    />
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
