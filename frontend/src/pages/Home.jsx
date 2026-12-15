import React, { useCallback, useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import '../styles/homepage.css';
import Header from '../components/layout/Header.jsx';
import Footer from '../components/layout/Footer.jsx';
import HeroSection from '../components/home/HeroSection.jsx';
import LearningApproach from '../components/home/LearningApproach.jsx';
import LearningPathways from '../components/home/LearningPathways.jsx';
import EnterprisePlatforms from '../components/home/EnterprisePlatforms.jsx';
import ChooseYourTrack from '../components/home/ChooseYourTrack.jsx';
import LearningModules from '../components/home/LearningModules.jsx';
import AcademyBenefits from '../components/home/AcademyBenefits.jsx';
import CampusTrainingCTA from '../components/home/CampusTrainingCTA.jsx';
import FAQSection from '../components/home/FAQSection.jsx';
import ContactSection from '../components/home/ContactSection.jsx';

const SPY_SECTIONS = ['programmes', 'platforms', 'tracks', 'roadmap', 'faq'];

export default function Home() {
  const [activeModuleTab, setActiveModuleTab] = useState('campus');
  const [selectedTrack, setSelectedTrack] = useState('');
  const [selectedProgramme, setSelectedProgramme] = useState('90-Hour Campus Industry Elective');
  const [selectedInquiryType, setSelectedInquiryType] = useState('');
  const [inquiryFocusSignal, setInquiryFocusSignal] = useState(0);
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [activeSection, setActiveSection] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const onScroll = () => {
      const y = window.scrollY || 0;
      setHeaderScrolled(y > 12);
      setShowBackToTop(y > 520);

      let current = '';
      for (const id of SPY_SECTIONS) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 140) {
          current = id;
        }
      }
      setActiveSection(current);
    };

    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navigateToSection = useCallback((selector) => {
    if (!selector) return;
    if (selector === '#top') {
      if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }
    const id = selector.replace(/^#/, '');
    const target = typeof document !== 'undefined' ? document.getElementById(id) : null;
    if (target && typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleOpenInquiry = useCallback(
    ({ programme, track, inquiryType } = {}) => {
      if (programme) setSelectedProgramme(programme);
      if (track) setSelectedTrack(track);
      if (inquiryType) setSelectedInquiryType(inquiryType);
      navigateToSection('#contact');
      setInquiryFocusSignal((n) => n + 1);
    },
    [navigateToSection],
  );

  const handleSelectTrack = useCallback(
    (trackValue) => {
      setSelectedTrack(trackValue);
      handleOpenInquiry({ track: trackValue });
    },
    [handleOpenInquiry],
  );

  const handleViewSyllabus = useCallback(
    (tabId) => {
      setActiveModuleTab(tabId === 'industrial' ? 'industrial' : 'campus');
      navigateToSection('#roadmap');
    },
    [navigateToSection],
  );

  return (
    <div className="cc-home min-h-screen flex flex-col">
      <Header
        scrolled={headerScrolled}
        activeSection={activeSection}
        onNavigateSection={navigateToSection}
        onApplyNow={() =>
          handleOpenInquiry({
            inquiryType: 'Campus Partnership / Demo',
          })
        }
      />

      <main className="flex-1">
        <HeroSection
          onNavigateSection={navigateToSection}
          onBookDemo={() =>
            handleOpenInquiry({
              programme: '90-Hour Campus Industry Elective',
              inquiryType: 'Campus Partnership / Demo',
            })
          }
        />

        <LearningApproach />

        <LearningPathways
          onSelectProgramme={handleOpenInquiry}
          onViewSyllabus={handleViewSyllabus}
          onNavigateSection={navigateToSection}
        />

        <EnterprisePlatforms />

        <ChooseYourTrack
          selectedTrack={selectedTrack}
          onSelectTrack={handleSelectTrack}
        />

        <LearningModules
          activeTab={activeModuleTab}
          onTabChange={setActiveModuleTab}
        />

        <AcademyBenefits />

        <CampusTrainingCTA onAction={handleOpenInquiry} />

        <FAQSection />

        <ContactSection
          selectedProgramme={selectedProgramme}
          selectedTrack={selectedTrack}
          selectedInquiryType={selectedInquiryType}
          inquiryFocusSignal={inquiryFocusSignal}
        />
      </main>

      <Footer onNavigateSection={navigateToSection} />

      {showBackToTop ? (
        <button
          type="button"
          onClick={() => navigateToSection('#top')}
          aria-label="Back to top"
          className="cc-back-top"
        >
          <ArrowUp size={18} />
        </button>
      ) : null}
    </div>
  );
}
