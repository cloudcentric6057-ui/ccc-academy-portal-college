import React from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import EmptyState from '../common/EmptyState.jsx';

function formatAxisPoints(val) {
  const n = Number(val) || 0;
  if (n === 0) return '0';
  if (n >= 1000) {
    const k = n / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return String(n);
}

export default function TrailheadPointsTrend({
  data = [],
  studentName = 'Student',
  trailheadConfigured = true,
}) {
  const hasTrend = Array.isArray(data) && data.length > 0;
  const hasBatchSeries = hasTrend && data.some((d) => d.batchAvgPoints !== null && d.batchAvgPoints !== undefined);

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col justify-between min-w-0 h-full">
      <div className="mb-4">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Trailhead points trend
        </h2>
        <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
          Weekly cumulative · vs batch average
        </p>
      </div>

      {!hasTrend ? (
        <div className="flex-1 grid place-items-center py-6 text-center">
          <EmptyState
            icon="trend"
            title={trailheadConfigured ? 'Points trend unavailable' : 'Link Trailblazer profile'}
            msg={
              trailheadConfigured
                ? 'Connect your Trailhead profile or earn Trailhead badges to view your cumulative points trend.'
                : 'Add your Trailblazer username in My Profile to track cumulative Trailhead points.'
            }
          />
          {!trailheadConfigured ? (
            <Link to="/profile" className="text-[13px] font-bold text-[#1A6FE0] hover:underline mt-1">
              Go to My Profile
            </Link>
          ) : null}
        </div>
      ) : (
        <>
          <div className="w-full h-[220px]">
            <ResponsiveContainer width="100%" height={220} minWidth={220} minHeight={220}>
              <AreaChart data={data} margin={{ top: 8, right: 10, left: -12, bottom: 4 }}>
                <defs>
                  <linearGradient id="studentPointsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2185FF" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2185FF" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="batchPointsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.12} />
                    <stop offset="95%" stopColor="#7C3AED" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#EDF2F5" />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  interval={1}
                  tick={{ fill: '#5C6B73', fontSize: 11 }}
                  dy={6}
                />
                <YAxis
                  tickFormatter={formatAxisPoints}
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
                  formatter={(value, name) => [
                    value != null ? `${Number(value).toLocaleString()} pts` : '—',
                    name === 'studentPoints' ? studentName : 'Batch average',
                  ]}
                />
                <Area
                  type="monotone"
                  dataKey="studentPoints"
                  name="studentPoints"
                  stroke="#2185FF"
                  strokeWidth={2.2}
                  fill="url(#studentPointsGrad)"
                  dot={{ r: 3, fill: '#FFFFFF', stroke: '#2185FF', strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                />
                {hasBatchSeries ? (
                  <Area
                    type="monotone"
                    dataKey="batchAvgPoints"
                    name="batchAvgPoints"
                    stroke="#7C3AED"
                    strokeWidth={2.2}
                    fill="url(#batchPointsGrad)"
                    dot={{ r: 3, fill: '#FFFFFF', stroke: '#7C3AED', strokeWidth: 2 }}
                    activeDot={{ r: 5 }}
                  />
                ) : null}
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="flex items-center gap-5 mt-3 text-[12px] font-medium text-[#4D595E]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[3px] bg-[#2185FF] inline-block" aria-hidden="true" />
              {studentName}
            </span>
            {hasBatchSeries ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#7C3AED] inline-block" aria-hidden="true" />
                Batch average
              </span>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
