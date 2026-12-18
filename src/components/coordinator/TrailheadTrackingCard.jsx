import React from 'react';
import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

export default function TrailheadTrackingCard({ data = {} }) {
  const {
    totalPoints = 0,
    totalBadges = 0,
    totalTrailsCompleted = 0,
    totalSuperbadges = 0,
    rankDistribution = [],
  } = data || {};

  const metrics = [
    { label: 'Total points', value: Number(totalPoints).toLocaleString() },
    { label: 'Badges', value: Number(totalBadges).toLocaleString() },
    { label: 'Trails completed', value: Number(totalTrailsCompleted).toLocaleString() },
    { label: 'Superbadges', value: Number(totalSuperbadges).toLocaleString() },
  ];

  const ranks = Array.isArray(rankDistribution) ? rankDistribution : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
            Trailhead tracking
          </h2>
          <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
            Points and badges across your students
          </p>
        </div>
        <Link
          to="/coordinator/trailhead"
          className="text-[12.5px] font-semibold text-[#1A6FE0] hover:underline shrink-0 !no-underline"
        >
          Details
        </Link>
      </div>

      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
        {metrics.map((m) => (
          <div key={m.label} className="rounded-[12px] bg-[#EEF4F7] px-4 py-3.5">
            <div className="text-[19px] font-extrabold text-[#1B2124] tabular-nums leading-tight">
              {m.value}
            </div>
            <div className="text-[12px] font-medium text-[#5C6B73] mt-0.5">{m.label}</div>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-4 flex-1">
        {ranks.length === 0 ? (
          <div className="w-full py-6 rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] text-center text-[12.5px] text-[#5C6B73]">
            Link student Trailhead profiles to view rank distribution.
          </div>
        ) : (
          <>
            <div className="w-[150px] h-[150px] shrink-0 mx-auto sm:mx-0">
              <ResponsiveContainer width="100%" height={150} minWidth={140} minHeight={140}>
                <PieChart>
                  <Pie
                    data={ranks}
                    dataKey="count"
                    nameKey="rank"
                    innerRadius={44}
                    outerRadius={66}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {ranks.map((entry) => (
                      <Cell key={entry.rank} fill={entry.color || '#1E82FF'} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #DFE8ED',
                      boxShadow: '0 6px 20px rgba(27,33,36,0.08)',
                      fontSize: '12px',
                    }}
                    formatter={(value, name) => [`${value} students`, name]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 justify-center sm:justify-end flex-1">
              {ranks.map((r) => (
                <div key={r.rank} className="inline-flex items-center gap-2 text-[12.5px]">
                  <span
                    className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                    style={{ backgroundColor: r.color || '#1E82FF' }}
                    aria-hidden="true"
                  />
                  <span className="text-[#4D595E] font-medium">{r.rank}</span>
                  <strong className="text-[#1B2124] font-bold tabular-nums">{r.count}</strong>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
