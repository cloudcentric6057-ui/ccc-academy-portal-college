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

import EmptyState from '../common/EmptyState.jsx';

export default function SandboxLoginChart({ data = [], verified = false }) {
  const chartData = verified && Array.isArray(data) ? data : [];
  const hasAny = chartData.some((d) => Number(d.logins) > 0);
  const maxTick = Math.max(4, ...chartData.map((d) => Number(d.logins) || 0));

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

      {!verified ? (
        <div className="flex-1 grid place-items-center py-8">
          <EmptyState
            icon="lock"
            title="Sandbox login activity locked"
            msg="Connect and verify your Salesforce Sandbox account to view daily Sandbox login trends."
          />
        </div>
      ) : chartData.length === 0 || !hasAny ? (
        <div className="flex-1 grid place-items-center py-8">
          <EmptyState
            icon="activity"
            title="No Sandbox logins recorded"
            msg="Your daily Salesforce Sandbox login history for the last 30 days will appear once logins are recorded."
          />
        </div>
      ) : (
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
                domain={[0, maxTick]}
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
      )}
    </section>
  );
}
