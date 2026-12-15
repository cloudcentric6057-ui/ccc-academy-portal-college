import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { HomeContainer } from '../home/SectionHeading.jsx';
import Navigation from './Navigation.jsx';

export default function Header({
  scrolled = false,
  activeSection = '',
  onNavigateSection,
  onApplyNow,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className={`cc-header flex items-center ${scrolled ? 'is-scrolled' : ''}`}>
      <HomeContainer>
        <div className="min-h-[74px] flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onNavigateSection?.('#top');
            }}
            className="flex items-center shrink-0 no-underline hover:no-underline"
            aria-label="CloudCentric Academy Home"
          >
            <img
              src="/assets/cloudcentric-academy-logo.png"
              alt="CloudCentric Academy"
              className="h-[36px] sm:h-[38px] w-auto object-contain"
            />
          </a>

          <Navigation
            activeSection={activeSection}
            onNavigateSection={onNavigateSection}
          />

          <div className="hidden min-[761px]:flex items-center gap-2.5 shrink-0">
            <Link to="/login" className="btn-secondary btn-sm">
              Portal Login
            </Link>
            <button
              type="button"
              onClick={() => onApplyNow?.()}
              className="btn-primary btn-sm"
            >
              Apply Now
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="min-[761px]:hidden inline-flex items-center justify-center w-[40px] h-[40px] rounded-[8px] border border-[#dfe8ef] bg-white text-[#141c24]"
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </HomeContainer>

      {mobileMenuOpen ? (
        <div className="min-[761px]:hidden absolute top-full left-0 right-0 bg-white border-b border-[#dfe8ef] shadow-[0_14px_32px_rgba(14,24,36,0.12)] px-4 py-4">
          <HomeContainer className="space-y-3">
            <Navigation
              mobile
              activeSection={activeSection}
              onNavigateSection={onNavigateSection}
              onAfterClick={() => setMobileMenuOpen(false)}
            />
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-[#dfe8ef]">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="btn-secondary btn-sm flex-1"
              >
                Portal Login
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onApplyNow?.();
                }}
                className="btn-primary btn-sm flex-1"
              >
                Apply Now
              </button>
            </div>
          </HomeContainer>
        </div>
      ) : null}
    </header>
  );
}
