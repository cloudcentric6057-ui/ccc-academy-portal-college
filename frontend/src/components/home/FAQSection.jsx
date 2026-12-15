import React from 'react';
import { FAQ_ITEMS } from '../../data/homepageData.js';
import SectionHeading, { HomeContainer } from './SectionHeading.jsx';

export default function FAQSection() {
  return (
    <section id="faq" className="section cc-section-tinted">
      <HomeContainer>
        <SectionHeading
          eyebrow="Frequently Asked Questions"
          title="Common questions answered"
        />

        <div className="cc-faq-list">
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} className="cc-faq-details">
              <summary className="cc-faq-summary">
                <span>{item.question}</span>
                <span className="cc-faq-indicator" aria-hidden="true" />
              </summary>
              <div className="cc-faq-answer">{item.answer}</div>
            </details>
          ))}
        </div>
      </HomeContainer>
    </section>
  );
}
