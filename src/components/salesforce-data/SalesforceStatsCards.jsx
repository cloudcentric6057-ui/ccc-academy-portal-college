import React from 'react';
import SalesforceStatCard from './SalesforceStatCard.jsx';
import { SALESFORCE_STAT_DEFS } from './salesforceDataConfig.js';

export default function SalesforceStatsCards({ items = [], verified = false }) {
  const cards =
    verified && Array.isArray(items) && items.length > 0
      ? items
      : SALESFORCE_STAT_DEFS.map((def) => ({
          ...def,
          count: '--',
        }));

  return (
    <section aria-label="Salesforce Statistics">
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 xl:gap-2.5 2xl:gap-4">
        {cards.map((card) => (
          <SalesforceStatCard key={card.id || card.label} {...card} />
        ))}
      </div>
    </section>
  );
}
