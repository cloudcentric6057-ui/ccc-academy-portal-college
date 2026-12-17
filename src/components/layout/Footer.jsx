import React from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import { FOOTER_DATA } from '../../data/homepageData.js';
import { HomeContainer } from '../home/SectionHeading.jsx';

export default function Footer({ onNavigateSection }) {
  const scrollToTop = () => {
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <footer className="cc-footer">
      <div className="cc-footer-top-bar" aria-hidden="true" />

      <HomeContainer>
        <div className="cc-footer-grid border-b border-white/10">
          {/* Column 1: Brand summary in white logo pill + 2 partner/faculty pills */}
          <div className="space-y-4">
            <div className="inline-flex items-center bg-white rounded-[12px] px-4 py-2.5 shadow-sm">
              <img
                src="/assets/cloudcentric-academy-logo.png"
                alt="CloudCentric Academy"
                className="h-[40px] w-auto object-contain"
              />
            </div>

            <p className="text-[13.8px] leading-[1.65] text-[#94a3b8] max-w-[340px]">
              {FOOTER_DATA.description}
            </p>

            <div className="flex flex-col items-start gap-2 pt-0.5">
              {FOOTER_DATA.badges.map((badge) => (
                <span
                  key={badge.label}
                  className={`inline-flex items-center px-3.5 py-1.5 rounded-[999px] text-[11.5px] font-bold ${
                    badge.tone === 'blue'
                      ? 'bg-[#0e2645] border border-[#1a6fe0]/45 text-[#8fd1ff]'
                      : 'bg-[#2a1c12] border border-[#c95f08]/45 text-[#ffb570]'
                  }`}
                >
                  {badge.label}
                </span>
              ))}
            </div>
          </div>

          {/* Columns 2 & 3: Programs and Platforms */}
          {FOOTER_DATA.columns.map((col) => (
            <div key={col.title}>
              <h4 className="text-[12.5px] font-extrabold uppercase tracking-[0.1em] text-white mb-4">
                {col.title}
              </h4>
              <ul className="space-y-2.5 list-none m-0 p-0">
                {col.links.map((item) => (
                  <li key={item.label}>
                    <a
                      href={item.href}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigateSection?.(item.href);
                      }}
                      className="cc-footer-link"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Column 4: Academic Partnerships heading + highlight card + buttons below */}
          <div>
            <h4 className="text-[12.5px] font-extrabold uppercase tracking-[0.1em] text-white mb-4">
              Academic Partnerships
            </h4>

            <div className="rounded-[14px] bg-white/[0.04] border border-white/[0.13] p-5 space-y-2 backdrop-blur-sm">
              <div className="text-[15px] font-extrabold text-white leading-snug">
                {FOOTER_DATA.directorName}
              </div>
              <div className="text-[12.5px] text-[#94a3b8] leading-snug">
                {FOOTER_DATA.directorRole}
              </div>
              <a
                href={`mailto:${FOOTER_DATA.contactEmail}`}
                className="inline-flex items-center gap-2 text-[13px] font-bold text-[#8fd1ff] hover:text-white no-underline hover:underline break-all pt-0.5"
              >
                <Mail size={14} className="shrink-0" />
                <span>{FOOTER_DATA.contactEmail}</span>
              </a>
              <div className="text-[12px] text-[#94a3b8] pt-0.5">
                {FOOTER_DATA.deliveryMeta}
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigateSection?.('#contact')}
                className="btn-primary btn-sm"
              >
                Book Campus Demo
              </button>
              <Link to="/login" className="btn-dark-outline btn-sm">
                Portal Login
              </Link>
            </div>
          </div>
        </div>

        <div className="py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-[12.5px] text-[#94a3b8]">
          <div>
            © {new Date().getFullYear()} CloudCentric Infotech Pvt. Ltd. All rights reserved.
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <span>All trademarks belong to their respective owners.</span>
            <button
              type="button"
              onClick={scrollToTop}
              className="text-white hover:text-[#8fd1ff] font-bold bg-transparent border-0 p-0 text-[12.5px] cursor-pointer transition-colors"
            >
              Back to top ↑
            </button>
          </div>
        </div>
      </HomeContainer>
    </footer>
  );
}
