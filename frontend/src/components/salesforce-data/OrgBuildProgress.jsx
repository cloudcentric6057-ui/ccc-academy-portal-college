import React from 'react';
import BuildProgressCard from './BuildProgressCard.jsx';
import EmptyState from '../common/EmptyState.jsx';

export default function OrgBuildProgress({ items = [], verified = false }) {
  const cards = verified && Array.isArray(items) ? items : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 h-full flex flex-col min-w-0">
      <div className="mb-5">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Org build progress
        </h2>
        <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
          Declarative configuration you have completed against the curriculum — no code required
        </p>
      </div>

      {!verified ? (
        <div className="flex-1 grid place-items-center py-8">
          <EmptyState
            icon="lock"
            title="Org build progress locked"
            msg="Connect and verify your Salesforce Sandbox to calculate curriculum metadata build progress."
          />
        </div>
      ) : cards.length === 0 ? (
        <div className="flex-1 grid place-items-center py-8">
          <EmptyState
            icon="layers"
            title="No metadata synced yet"
            msg="Click Refresh data to calculate declarative org build progress from your Sandbox metadata."
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 content-start">
          {cards.map((card) => (
            <BuildProgressCard key={card.id || card.title} {...card} />
          ))}
        </div>
      )}
    </section>
  );
}
