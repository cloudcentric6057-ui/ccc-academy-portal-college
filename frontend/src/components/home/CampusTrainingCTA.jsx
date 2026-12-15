import React from 'react';
import { ArrowRight } from 'lucide-react';
import { CAMPUS_CTA } from '../../data/homepageData.js';
import { HomeContainer } from './SectionHeading.jsx';

export default function CampusTrainingCTA({ onAction }) {
  return (
    <section className="section-compact cc-section-light pb-14">
      <HomeContainer>
        <div className="cc-cta-banner cc-dark-anchor">
          <div>
            <h2 className="cc-cta-h2">{CAMPUS_CTA.heading}</h2>
            <p className="mt-3 text-[14.5px] leading-[1.6] text-[#cbd5e1] max-w-[560px]">
              {CAMPUS_CTA.description}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                data-prefill={CAMPUS_CTA.primaryCta.programme}
                onClick={() =>
                  onAction?.({
                    programme: CAMPUS_CTA.primaryCta.programme,
                    inquiryType: CAMPUS_CTA.primaryCta.inquiryType,
                  })
                }
                className="btn-orange btn-lg"
              >
                <span>{CAMPUS_CTA.primaryCta.label}</span>
                <ArrowRight size={16} />
              </button>
              <button
                type="button"
                data-prefill={CAMPUS_CTA.secondaryCta.programme}
                onClick={() =>
                  onAction?.({
                    programme: CAMPUS_CTA.secondaryCta.programme,
                    inquiryType: CAMPUS_CTA.secondaryCta.inquiryType,
                  })
                }
                className="btn-dark-outline btn-lg"
              >
                {CAMPUS_CTA.secondaryCta.label}
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {CAMPUS_CTA.highlights.map((item) => (
              <div
                key={item.title}
                className="cc-cta-fact text-[13.5px] leading-[1.45] text-[#cbd5e1] backdrop-blur-sm"
              >
                <strong className="font-bold text-white">{item.title}</strong>
                <span className="mx-1.5 text-white/50" aria-hidden="true">
                  ·
                </span>
                <span>{item.detail}</span>
              </div>
            ))}
          </div>
        </div>
      </HomeContainer>
    </section>
  );
}
