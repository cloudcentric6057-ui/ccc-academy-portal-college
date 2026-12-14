import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';

const DEFAULT_LOGIN_SERIES = [
  { date: '9 Nov', logins: 1 },
  { date: '10 Nov', logins: 0 },
  { date: '11 Nov', logins: 1 },
  { date: '12 Nov', logins: 1 },
  { date: '13 Nov', logins: 1 },
  { date: '14 Nov', logins: 0 },
  { date: '15 Nov', logins: 0 },
  { date: '16 Nov', logins: 0 },
  { date: '17 Nov', logins: 1 },
  { date: '18 Nov', logins: 1 },
  { date: '19 Nov', logins: 0 },
  { date: '20 Nov', logins: 1 },
  { date: '21 Nov', logins: 0 },
  { date: '22 Nov', logins: 2 },
  { date: '23 Nov', logins: 0 },
  { date: '24 Nov', logins: 1 },
  { date: '25 Nov', logins: 1 },
  { date: '26 Nov', logins: 1 },
  { date: '27 Nov', logins: 1 },
  { date: '28 Nov', logins: 0 },
  { date: '29 Nov', logins: 0 },
  { date: '30 Nov', logins: 0 },
  { date: '1 Dec', logins: 0 },
  { date: '2 Dec', logins: 1 },
  { date: '3 Dec', logins: 2 },
  { date: '4 Dec', logins: 0 },
  { date: '5 Dec', logins: 0 },
  { date: '6 Dec', logins: 0 },
  { date: '7 Dec', logins: 1 },
  { date: '8 Dec', logins: 0 },
];

export default function SandboxLoginChart({ data = DEFAULT_LOGIN_SERIES }) {
  const chartData = Array.isArray(data) && data.length > 0 ? data : DEFAULT_LOGIN_SERIES;

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div>
          <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
            My Salesforce Sandbox logins
          </h2>
          <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
            Sandbox logins per day · Last 30 days
          </p>
        </div>
        <span className="text-[12.5px] font-semibold text-[#4D595E] shrink-0">
          Performance
        </span>
      </div>

      <div className="w-full h-[260px] mt-auto">
        <ResponsiveContainer width="100%" height={260} minWidth={220} minHeight={260}>
          <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke="#EDF2F5" />
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              interval={2}
              tick={{ fill: '#5C6B73', fontSize: 11 }}
              dy={6}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, 4]}
              ticks={[0, 1, 2, 3, 4]}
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
              fill="#2185FF"
              radius={[6, 6, 0, 0]}
              maxBarSize={16}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
