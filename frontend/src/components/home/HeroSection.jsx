import React from 'react';
import { ArrowRight, Check, LayoutGrid } from 'lucide-react';
import { HERO_DATA } from '../../data/homepageData.js';
import { HomeContainer } from './SectionHeading.jsx';
import PartnerLogos from './PartnerLogos.jsx';

export default function HeroSection({ onNavigateSection, onBookDemo }) {
  return (
    <section id="top" className="cc-hero">
      <HomeContainer>
        <div className="cc-hero-grid">
          {/* Left Content */}
          <div>
            <div className="inline-flex items-center gap-2 px-[14px] py-[6px] rounded-[999px] bg-[#eaf4ff] border border-[#1a6fe0]/15 text-[#1a6fe0] text-[12.5px] font-bold">
              <span
                className="w-4 h-4 rounded-full bg-[#ffd8b8] inline-flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <span className="cc-pulse-dot" />
              </span>
              <span>{HERO_DATA.badge}</span>
            </div>

            <h1 className="cc-hero-h1 mt-5 max-w-[560px]">
              {HERO_DATA.headingPrefix}{' '}
              <span className="text-gradient">{HERO_DATA.headingHighlight}</span>{' '}
              {HERO_DATA.headingSuffix}
            </h1>

            <p className="mt-4 text-[16px] leading-[1.6] text-[#4d5963] max-w-[550px]">
              {HERO_DATA.descriptionPrefix}
              <strong className="font-bold text-[#141c24]">{HERO_DATA.descriptionBold}</strong>
              {HERO_DATA.descriptionSuffix}
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateSection?.(HERO_DATA.primaryCta.target)}
                className="btn-primary btn-lg"
              >
                <span>{HERO_DATA.primaryCta.label}</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                onClick={() => onBookDemo?.()}
                className="btn-secondary btn-lg"
              >
                <span>{HERO_DATA.secondaryCta.label}</span>
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-x-[18px] gap-y-2.5 max-w-[460px]">
              {HERO_DATA.trustIndicators.map((item) => (
                <div
                  key={item}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#4d5963]"
                >
                  <Check size={14} strokeWidth={2.5} className="text-[#0f8f5f] shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Right Content: 2-Column Bento Mosaic */}
          <div className="cc-bento-grid">
            {/* Top full-width dark navy gradient card */}
            <div className="col-span-full cc-dark-anchor cc-bento-card shadow-[0_14px_36px_rgba(14,24,36,0.16)]">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-block px-3 py-1 rounded-[999px] bg-white/10 border border-white/13 text-[#8fd1ff] text-[11px] font-bold">
                    {HERO_DATA.practitionerCard.eyebrow}
                  </span>
                  <h3 className="mt-3 text-[18px] font-extrabold text-white leading-snug">
                    {HERO_DATA.practitionerCard.title}
                  </h3>
                </div>
                <div className="text-[30px] font-extrabold tracking-tight text-[#ffb570] leading-none shrink-0">
                  {HERO_DATA.practitionerCard.metric}
                </div>
              </div>

              <p className="mt-2 text-[13px] leading-[1.6] text-[#cbd5e1]">
                {HERO_DATA.practitionerCard.description}
              </p>
            </div>

            {/* Two side-by-side white stat cards */}
            {HERO_DATA.statsCards.map((card, idx) => (
              <div
                key={card.label}
                className="cc-bento-card relative overflow-hidden bg-white border border-[#dfe8ef] shadow-[0_4px_14px_rgba(14,24,36,0.05)]"
              >
                <div
                  aria-hidden="true"
                  className={`absolute top-0 left-0 right-0 h-[3px] ${
                    idx === 0 ? 'bg-[#1a6fe0]' : 'bg-[#f48221]'
                  }`}
                />
                <div
                  className={`text-[10.5px] font-extrabold uppercase tracking-[0.09em] ${
                    idx === 0 ? 'text-[#1a6fe0]' : 'text-[#c95f08]'
                  }`}
                >
                  {card.label}
                </div>
                <div className="mt-1.5 text-[24px] font-extrabold tracking-tight text-[#141c24] leading-tight">
                  {card.value}
                </div>
                <p className="mt-1.5 text-[12.8px] leading-[1.5] text-[#4d5963]">
                  {card.description}
                </p>
              </div>
            ))}

            {/* Bottom full-width #f4f8fb horizontal feature strip */}
            <div className="col-span-full rounded-[18px] bg-[#f4f8fb] border border-[#dfe8ef] px-[18px] py-[14px] flex items-center gap-3.5">
              <div className="w-[38px] h-[38px] rounded-[10px] bg-[#eaf4ff] text-[#1a6fe0] flex items-center justify-center shrink-0">
                <LayoutGrid size={18} />
              </div>
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold text-[#141c24] leading-snug">
                  {HERO_DATA.portalCallout.title}
                </div>
                <p className="text-[12px] leading-[1.45] text-[#4d5963] mt-0.5">
                  {HERO_DATA.portalCallout.description}
                </p>
              </div>
            </div>
          </div>
        </div>

        <PartnerLogos embedded />
      </HomeContainer>
    </section>
  );
}
