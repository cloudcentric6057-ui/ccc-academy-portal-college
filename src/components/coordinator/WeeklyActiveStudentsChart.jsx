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

export default function WeeklyActiveStudentsChart({ data = [] }) {
  const chartData = Array.isArray(data) ? data : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="mb-4">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Weekly active students
        </h2>
        <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
          Salesforce Sandbox logins · last 8 weeks
        </p>
      </div>

      {chartData.length === 0 ? (
        <div className="flex-1 min-h-[240px] rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] flex items-center justify-center text-[13px] text-[#5C6B73]">
          No weekly Sandbox login history available yet.
        </div>
      ) : (
        <div className="w-full h-[250px] mt-auto">
          <ResponsiveContainer width="100%" height={250} minWidth={200} minHeight={220}>
            <BarChart data={chartData} margin={{ top: 10, right: 8, left: -18, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke="#EDF2F5" />
              <XAxis
                dataKey="week"
                axisLine={false}
                tickLine={false}
                interval={1}
                tick={{ fill: '#5C6B73', fontSize: 11 }}
                dy={6}
              />
              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#5C6B73', fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: '#F4F8FA' }}
                contentStyle={{
                  borderRadius: '10px',
                  border: '1px solid #DFE8ED',
                  boxShadow: '0 6px 20px rgba(27,33,36,0.08)',
                  fontSize: '12px',
                }}
                formatter={(value) => [`${value} login${value === 1 ? '' : 's'}`, 'Sandbox']}
              />
              <Bar
                dataKey="logins"
                fill="#F97316"
                radius={[6, 6, 0, 0]}
                maxBarSize={26}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
