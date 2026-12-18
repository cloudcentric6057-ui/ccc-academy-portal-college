import React from 'react';
import { TECHNOLOGY_TRACKS } from '../../data/homepageData.js';
import SectionHeading, { HomeContainer } from './SectionHeading.jsx';
import { PlatformLogoMark } from './PlatformBrandLogos.jsx';

export default function ChooseYourTrack({ selectedTrack, onSelectTrack }) {
  return (
    <section id="tracks" className="section cc-section-tinted">
      <HomeContainer>
        <SectionHeading
          eyebrow={TECHNOLOGY_TRACKS.eyebrow}
          title={TECHNOLOGY_TRACKS.heading}
          description={TECHNOLOGY_TRACKS.description}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {TECHNOLOGY_TRACKS.items.map((track) => {
            const isSelected = Boolean(selectedTrack && selectedTrack === track.trackValue);
            return (
              <button
                key={track.id}
                type="button"
                data-track-card={track.id}
                data-prefill-track={track.trackValue}
                onClick={() => onSelectTrack?.(track.trackValue)}
                aria-pressed={isSelected}
                className={`cc-track-tile group h-full text-left border transition-all flex flex-col justify-start cursor-pointer ${
                  isSelected
                    ? 'bg-white border-[#1a6fe0] ring-2 ring-[#1a6fe0]/20 shadow-[0_14px_36px_rgba(14,24,36,0.08)]'
                    : 'bg-white border-[#dfe8ef] shadow-[0_4px_14px_rgba(14,24,36,0.05)] hover:-translate-y-0.5 hover:border-[#1a6fe0]/50 hover:shadow-[0_14px_36px_rgba(14,24,36,0.08)]'
                }`}
              >
                <div className="flex items-center gap-2.5 flex-wrap mb-3.5 min-h-[34px]">
                  <PlatformLogoMark
                    brand={track.logo}
                    compact
                    iconOnly={Boolean(track.iconOnly)}
                  />
                  {track.secondaryLogo ? (
                    <PlatformLogoMark
                      brand={track.secondaryLogo}
                      compact
                      iconOnly={Boolean(track.iconOnly)}
                    />
                  ) : null}
                </div>

                <h3 className="text-[14.5px] font-extrabold text-[#141c24] leading-[1.35] group-hover:text-[#1a6fe0] transition-colors">
                  {track.title}
                </h3>
                <p className="mt-1.5 text-[12px] font-medium leading-[1.45] text-[#6b7a86]">
                  {track.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </HomeContainer>
    </section>
  );
}
