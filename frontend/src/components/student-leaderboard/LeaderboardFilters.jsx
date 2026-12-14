import React from 'react';
import LeaderboardCategoryTabs from './LeaderboardCategoryTabs.jsx';
import LeaderboardScopeTabs from './LeaderboardScopeTabs.jsx';

export default function LeaderboardFilters({
  category,
  scope,
  onCategoryChange,
  onScopeChange,
  disabled = false,
}) {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
      <LeaderboardCategoryTabs
        activeCategory={category}
        onChange={onCategoryChange}
        disabled={disabled}
      />
      <LeaderboardScopeTabs
        activeScope={scope}
        onChange={onScopeChange}
        disabled={disabled}
      />
    </div>
  );
}
