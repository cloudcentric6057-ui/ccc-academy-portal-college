import React from 'react';
import { PARTNER_LOGOS } from '../../data/homepageData.js';
import { HomeContainer } from './SectionHeading.jsx';
import { PlatformLogoMark } from './PlatformBrandLogos.jsx';

export default function PartnerLogos({ embedded = false }) {
  const inner = (
    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="text-[11.5px] font-extrabold uppercase tracking-[0.12em] text-[#6b7a86] shrink-0">
        Platforms &amp; Ecosystems We Train On
      </div>

      <div className="flex flex-wrap items-center justify-start lg:justify-end gap-2.5">
        {PARTNER_LOGOS.map((partner) => (
          <div key={partner.id} className="brand-chip">
            <PlatformLogoMark brand={partner.id} compact iconOnlySalesforce />
          </div>
        ))}
      </div>
    </div>
  );

  if (embedded) {
    return (
      <div aria-label="Enterprise technology platforms" className="cc-logo-bar">
        {inner}
      </div>
    );
  }

  return (
    <section aria-label="Enterprise technology platforms" className="bg-white border-t border-b border-[#dfe8ef] py-6">
      <HomeContainer>{inner}</HomeContainer>
    </section>
  );
}
