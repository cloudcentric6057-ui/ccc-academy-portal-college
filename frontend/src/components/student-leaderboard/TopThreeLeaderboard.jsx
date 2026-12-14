import React from 'react';
import LeaderboardPodiumCard from './LeaderboardPodiumCard.jsx';

export default function TopThreeLeaderboard({
  topThree = [],
  category = 'attendance',
  scope = 'batch',
}) {
  if (!Array.isArray(topThree) || topThree.length === 0) return null;

  const first = topThree[0] || null;
  const second = topThree[1] || null;
  const third = topThree[2] || null;

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
      {second ? (
        <LeaderboardPodiumCard entry={second} position={2} category={category} scope={scope} />
      ) : (
        <div className="hidden md:block md:order-1" />
      )}
      {first ? (
        <LeaderboardPodiumCard entry={first} position={1} category={category} scope={scope} />
      ) : null}
      {third ? (
        <LeaderboardPodiumCard entry={third} position={3} category={category} scope={scope} />
      ) : (
        <div className="hidden md:block md:order-3" />
      )}
    </div>
  );
}
