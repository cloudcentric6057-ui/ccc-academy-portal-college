import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export default function DailyActiveStudentsChart({ data = [] }) {
  const chartData = Array.isArray(data) ? data : [];

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="mb-4">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Daily active students
        </h2>
        <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
          Students with a Salesforce Sandbox login · last 30 days
        </p>
      </div>

      {chartData.length === 0 ? (
        <div className="flex-1 min-h-[240px] rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] flex items-center justify-center text-[13px] text-[#5C6B73]">
          No Salesforce Sandbox login activity recorded in the last 30 days.
        </div>
      ) : (
        <>
          <div className="w-full h-[250px] mt-auto">
            <ResponsiveContainer width="100%" height={250} minWidth={220} minHeight={220}>
              <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -18, bottom: 4 }}>
                <defs>
                  <linearGradient id="dailyActiveGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1E82FF" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#1E82FF" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#EDF2F5" />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  interval={3}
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
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DFE8ED',
                    boxShadow: '0 6px 20px rgba(27,33,36,0.08)',
                    fontSize: '12px',
                  }}
                  formatter={(value) => [
                    `${value} student${value === 1 ? '' : 's'}`,
                    'Active students',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="activeStudents"
                  stroke="#1E82FF"
                  strokeWidth={2}
                  fill="url(#dailyActiveGrad)"
                  dot={{ r: 3, fill: '#FFFFFF', stroke: '#1E82FF', strokeWidth: 2 }}
                  activeDot={{ r: 5, fill: '#1E82FF', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex items-center gap-2 text-[12px] font-semibold text-[#4D595E]">
            <span className="w-2.5 h-2.5 rounded-[3px] bg-[#1E82FF] inline-block" aria-hidden="true" />
            <span>Active students</span>
          </div>
        </>
      )}
    </section>
  );
}
