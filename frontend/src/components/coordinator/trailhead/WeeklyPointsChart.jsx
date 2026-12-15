import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

function formatAxisPoints(val) {
  if (val >= 100000) return `${(val / 100000).toFixed(1).replace(/\.0$/, '')}L`;
  if (val >= 1000) return `${Math.round(val / 1000)}K`;
  return String(val);
}

export default function WeeklyPointsChart({
  weeklyPoints = [],
  scopeLabel = 'all students in scope',
}) {
  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-5 sm:p-6 flex flex-col min-w-0">
      <div className="mb-4">
        <h2 className="text-[15.5px] font-bold text-[#1B2124]">
          Points earned per week
        </h2>
        <p className="text-[12px] text-[#6B7A86] mt-0.5">
          Last 12 weeks · {scopeLabel}
        </p>
      </div>

      <div className="w-full h-[220px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weeklyPoints} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF3F6" />
            <XAxis
              dataKey="weekLabel"
              tick={{ fontSize: 10.5, fill: '#6B7A86' }}
              axisLine={{ stroke: '#E7EEF2' }}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              tickFormatter={formatAxisPoints}
              tick={{ fontSize: 10.5, fill: '#6B7A86' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: '#F1F5F9' }}
              contentStyle={{
                borderRadius: '10px',
                border: '1px solid #E7EEF2',
                fontSize: '12px',
                boxShadow: '0 4px 12px rgba(16,24,40,0.08)',
              }}
              formatter={(value) => [`${Number(value || 0).toLocaleString()} pts`, 'Points earned']}
            />
            <Bar
              dataKey="points"
              fill="#1E88E5"
              radius={[6, 6, 0, 0]}
              maxBarSize={28}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
