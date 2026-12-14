import React from 'react';
import SalesforceStatCard from './SalesforceStatCard.jsx';
import { INITIAL_SALESFORCE_STATS } from './salesforceDataConfig.js';

export default function SalesforceStatsCards({ items = INITIAL_SALESFORCE_STATS }) {
  const cards = Array.isArray(items) && items.length > 0 ? items : INITIAL_SALESFORCE_STATS;

  return (
    <section aria-label="Salesforce Statistics">
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {cards.map((card) => (
          <SalesforceStatCard key={card.id || card.label} {...card} />
        ))}
      </div>
    </section>
  );
}
