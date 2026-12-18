import React from 'react';
import { Link } from 'react-router-dom';
import { Award, LogIn, User } from 'lucide-react';
import { CONTACT_INFO } from '../../data/homepageData.js';
import SectionHeading, { HomeContainer } from './SectionHeading.jsx';
import InquiryForm from './InquiryForm.jsx';

const CHANNEL_ICONS = {
  user: User,
  award: Award,
  portal: LogIn,
};

export default function ContactSection({
  selectedProgramme,
  selectedTrack,
  selectedInquiryType,
  inquiryFocusSignal,
}) {
  return (
    <section id="contact" className="section cc-section-light">
      <HomeContainer>
        <SectionHeading
          eyebrow={CONTACT_INFO.eyebrow}
          title={CONTACT_INFO.heading}
          description={CONTACT_INFO.description}
        />

        <div className="cc-contact-grid">
          {/* Left Column: Dark Navy Direct Academy Desk Card */}
          <div className="cc-dark-anchor cc-desk-card shadow-[0_14px_36px_rgba(14,24,36,0.16)] flex flex-col justify-between">
            <div>
              <span className="inline-block px-2.5 py-1 rounded-[999px] bg-white/10 border border-white/13 text-[#8fd1ff] text-[10.5px] font-extrabold uppercase tracking-[0.1em]">
                {CONTACT_INFO.deskBadge}
              </span>

              <h3 className="mt-4 text-[24px] font-extrabold tracking-tight text-white leading-snug">
                {CONTACT_INFO.deskTitle}
              </h3>
              <p className="mt-2 text-[14px] leading-[1.6] text-[#cbd5e1]">
                {CONTACT_INFO.deskSubtitle}
              </p>

              <div className="mt-6 space-y-3">
                {CONTACT_INFO.channels.map((ch) => {
                  const IconComp = CHANNEL_ICONS[ch.icon] || User;
                  return (
                    <div
                      key={ch.label}
                      className="rounded-[14px] bg-white/5 border border-white/13 px-[16px] py-[14px] flex items-start gap-3.5"
                    >
                      <div className="w-[40px] h-[40px] rounded-[10px] bg-white/10 text-[#8fd1ff] flex items-center justify-center shrink-0">
                        <IconComp size={18} />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-white leading-snug">
                          {ch.label}
                        </div>

                        {ch.detail ? (
                          <div className="text-[13px] text-[#cbd5e1] leading-snug mt-0.5">
                            {ch.detail}
                          </div>
                        ) : null}

                        {ch.to ? (
                          <div className="text-[13px] text-[#cbd5e1] mt-0.5 leading-snug">
                            {ch.prefixText ? <span>{ch.prefixText}</span> : null}
                            <Link
                              to={ch.to}
                              className="font-semibold text-[#8fd1ff] hover:text-white underline break-words inline-block"
                            >
                              {ch.value}
                            </Link>
                          </div>
                        ) : ch.href ? (
                          <a
                            href={ch.href}
                            className="text-[13px] font-semibold text-[#8fd1ff] hover:text-white underline break-all mt-0.5 inline-block"
                          >
                            {ch.value}
                          </a>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-8 pt-5 border-t border-white/13 grid grid-cols-1 min-[360px]:grid-cols-2 gap-4">
              {CONTACT_INFO.highlights.map((hl) => (
                <div key={hl.label}>
                  <div className="text-[18px] font-extrabold text-[#ffb570] leading-tight">
                    {hl.value}
                  </div>
                  <div className="text-[12px] text-[#94a3b8] mt-0.5">{hl.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Elevated White Form Card */}
          <InquiryForm
            preselectedProgramme={selectedProgramme}
            preselectedTrack={selectedTrack}
            preselectedInquiryType={selectedInquiryType}
            focusSignal={inquiryFocusSignal}
          />
        </div>
      </HomeContainer>
    </section>
  );
}
