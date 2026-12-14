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

export default function WeeklySandboxLogins({ data = [] }) {
  const hasAnyLogins = Array.isArray(data) && data.some((d) => Number(d.logins) > 0);

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col min-w-0 h-full">
      <div className="mb-5">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Weekly Sandbox logins
        </h2>
        <p className="text-[12.5px] text-[#5C6B73] mt-0.5">Last 12 weeks</p>
      </div>

      {!Array.isArray(data) || data.length === 0 || !hasAnyLogins ? (
        <div className="flex-1 grid place-items-center py-8">
          <EmptyState
            icon="activity"
            title="No login activity yet"
            msg="Your weekly Salesforce Sandbox login counts will appear here once you sign in to your Sandbox."
          />
        </div>
      ) : (
        <div className="w-full h-[250px] mt-auto">
          <ResponsiveContainer width="100%" height={250} minWidth={220} minHeight={250}>
            <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke="#EDF2F5" />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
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
                fill="#2185FF"
                radius={[6, 6, 0, 0]}
                maxBarSize={28}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
