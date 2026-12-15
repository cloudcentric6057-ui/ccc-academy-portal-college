import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

export default function RankDistributionChart({
  rankDistribution = [],
  totalStudents = 0,
}) {
  const ranks = Array.isArray(rankDistribution) ? rankDistribution : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-5 sm:p-6 flex flex-col min-w-0">
      <div className="mb-3">
        <h2 className="text-[15.5px] font-bold text-[#1B2124]">
          Trailhead rank distribution
        </h2>
      </div>

      {ranks.length === 0 ? (
        <div className="flex-1 min-h-[200px] flex items-center justify-center rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] p-6 text-center text-[12.5px] text-[#6B7A86]">
          Link student Trailhead profiles to visualize rank distribution.
        </div>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center">
          <div className="relative w-[176px] h-[176px] flex items-center justify-center">
            <ResponsiveContainer width="100%" height={176}>
              <PieChart>
                <Pie
                  data={ranks}
                  dataKey="count"
                  nameKey="rank"
                  innerRadius={54}
                  outerRadius={76}
                  paddingAngle={2}
                  stroke="none"
                >
                  {ranks.map((entry) => (
                    <Cell key={entry.rank} fill={entry.color || '#1E88E5'} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E7EEF2',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(16,24,40,0.08)',
                  }}
                  formatter={(value, name, props) => [
                    `${value} students (${props?.payload?.pct ?? 0}%)`,
                    name,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Centered Total Students Count */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <div className="text-[22px] font-extrabold text-[#1B2124] leading-none tabular-nums">
                {totalStudents}
              </div>
              <div className="text-[11px] font-medium text-[#6B7A86] mt-1">
                students
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
            {ranks.map((r) => (
              <div key={r.rank} className="inline-flex items-center gap-1.5 text-[12px]">
                <span
                  className="w-2.5 h-2.5 rounded-[3px] shrink-0"
                  style={{ backgroundColor: r.color || '#1E88E5' }}
                  aria-hidden="true"
                />
                <span className="text-[#5C6B73] font-medium">{r.rank}</span>
                <strong className="text-[#1B2124] font-bold tabular-nums">{r.count}</strong>
                <span className="text-[#8C9BA5] text-[11px]">({r.pct}%)</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
