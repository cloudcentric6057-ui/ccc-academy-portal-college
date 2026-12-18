import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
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
  const headerRef = useRef(null);
  const menuButtonRef = useRef(null);
  const location = useLocation();

  const closeMobileMenu = useCallback((restoreFocus = false) => {
    setMobileMenuOpen(false);
    if (restoreFocus) {
      requestAnimationFrame(() => {
        menuButtonRef.current?.focus();
      });
    }
  }, []);

  // Close mobile menu when route changes
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Handle Escape, outside tap/click, and desktop resize cleanup
  useEffect(() => {
    if (!mobileMenuOpen) return undefined;

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeMobileMenu(true);
      }
    };

    const onPointerDown = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        closeMobileMenu(false);
      }
    };

    const mql =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(min-width: 1024px)')
        : null;
    const onBreakpoint = (e) => {
      if (e.matches) {
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    if (mql?.addEventListener) {
      mql.addEventListener('change', onBreakpoint);
    } else if (mql?.addListener) {
      mql.addListener(onBreakpoint);
    }

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
      if (mql?.removeEventListener) {
        mql.removeEventListener('change', onBreakpoint);
      } else if (mql?.removeListener) {
        mql.removeListener(onBreakpoint);
      }
    };
  }, [mobileMenuOpen, closeMobileMenu]);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={() => closeMobileMenu(false)}
        className={`lg:hidden fixed inset-0 z-40 bg-[#0d1a2b]/25 backdrop-blur-[2px] transition-opacity duration-200 ease-out ${
          mobileMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      />

      <header
        ref={headerRef}
        className={`cc-header flex items-center ${scrolled ? 'is-scrolled' : ''}`}
      >
        <HomeContainer>
          <div className="min-h-[74px] flex items-center justify-between gap-3 lg:gap-4">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                closeMobileMenu(false);
                onNavigateSection?.('#top');
              }}
              className="flex items-center shrink-0 min-w-0 no-underline hover:no-underline"
              aria-label="CloudCentric Academy Home"
            >
              <img
                src="/assets/cloudcentric-academy-logo.png"
                alt="CloudCentric Academy"
                className="h-[32px] sm:h-[36px] lg:h-[38px] w-auto max-w-[185px] sm:max-w-none object-contain"
              />
            </a>

            <Navigation
              activeSection={activeSection}
              onNavigateSection={onNavigateSection}
            />

            <div className="hidden lg:flex items-center gap-2.5 shrink-0">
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
              ref={menuButtonRef}
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
              className="lg:hidden inline-flex items-center justify-center w-[42px] h-[42px] shrink-0 rounded-[9px] border border-[#dfe8ef] bg-white text-[#141c24] hover:border-[#b7c8d6] hover:bg-[#f4f8fb] transition-colors touch-manipulation"
            >
              <span className="relative w-5 h-5 flex items-center justify-center" aria-hidden="true">
                <Menu
                  size={20}
                  className={`absolute transition-[opacity,transform] duration-200 ease-out ${
                    mobileMenuOpen ? 'opacity-0 scale-75 rotate-45' : 'opacity-100 scale-100 rotate-0'
                  }`}
                />
                <X
                  size={20}
                  className={`absolute transition-[opacity,transform] duration-200 ease-out ${
                    mobileMenuOpen ? 'opacity-100 scale-100 rotate-0' : 'opacity-0 scale-75 -rotate-45'
                  }`}
                />
              </span>
            </button>
          </div>
        </HomeContainer>

        <div
          id="mobile-navigation-drawer"
          aria-hidden={!mobileMenuOpen}
          className={`lg:hidden absolute top-full left-0 right-0 z-50 grid transition-[grid-template-rows,opacity,transform,visibility] duration-250 ease-out ${
            mobileMenuOpen
              ? 'grid-rows-[1fr] opacity-100 translate-y-0 visible pointer-events-auto'
              : 'grid-rows-[0fr] opacity-0 -translate-y-2 invisible pointer-events-none'
          }`}
        >
          <div className="overflow-hidden">
            <div className="bg-white border-b border-[#dfe8ef] shadow-[0_14px_32px_rgba(14,24,36,0.12)] max-h-[calc(100dvh-75px)] overflow-y-auto overscroll-contain px-4 py-4">
              <HomeContainer className="space-y-3">
                <Navigation
                  mobile
                  menuOpen={mobileMenuOpen}
                  activeSection={activeSection}
                  onNavigateSection={onNavigateSection}
                  onAfterClick={() => closeMobileMenu(false)}
                />
                <div className="flex flex-col sm:flex-row gap-2.5 pt-3 border-t border-[#dfe8ef]">
                  <Link
                    to="/login"
                    tabIndex={mobileMenuOpen ? undefined : -1}
                    onClick={() => closeMobileMenu(false)}
                    className="btn-secondary btn-sm flex-1 min-h-[42px]"
                  >
                    Portal Login
                  </Link>
                  <button
                    type="button"
                    tabIndex={mobileMenuOpen ? undefined : -1}
                    onClick={() => {
                      closeMobileMenu(false);
                      onApplyNow?.();
                    }}
                    className="btn-primary btn-sm flex-1 min-h-[42px]"
                  >
                    Apply Now
                  </button>
                </div>
              </HomeContainer>
            </div>
          </div>
        </div>
      </header>
    </>
  );
}
