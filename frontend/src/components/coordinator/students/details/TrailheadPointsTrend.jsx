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
import { TrendingUp } from 'lucide-react';

export default function TrailheadPointsTrend({ trailheadTrend }) {
  const series = trailheadTrend?.series || [];
  const hasHistory = Boolean(trailheadTrend?.hasHistoricalData && series.length > 0);
  const firstName = trailheadTrend?.studentFirstName || 'Student';

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-5 flex flex-col min-w-0">
      <div className="mb-4">
        <h2 className="text-[15.5px] font-bold text-[#1B2124]">
          Trailhead points trend
        </h2>
        <p className="text-[12px] text-[#6B7A86] mt-0.5">
          Weekly cumulative · vs batch average
        </p>
      </div>

      {!hasHistory ? (
        <div className="flex-1 min-h-[210px] flex flex-col items-center justify-center text-center bg-[#F8FAFC] rounded-[12px] border border-dashed border-[#DCE5EB] p-6">
          <div className="w-10 h-10 rounded-full bg-[#EBF4FF] text-[#1E88E5] flex items-center justify-center mb-2">
            <TrendingUp size={18} />
          </div>
          <div className="text-[13px] font-bold text-[#1B2124]">
            Historical Trailhead timeline unavailable
          </div>
          <p className="text-[12px] text-[#6B7A86] mt-1 max-w-[340px]">
            {typeof trailheadTrend?.currentStudentPoints === 'number'
              ? `Current verified total is ${trailheadTrend.currentStudentPoints.toLocaleString()} points${
                  typeof trailheadTrend.currentBatchAvgPoints === 'number'
                    ? ` vs ${trailheadTrend.currentBatchAvgPoints.toLocaleString()} batch average`
                    : ''
                }. Weekly trend points accumulate across Trailhead syncs and dated badges.`
              : 'Sync the student Trailhead profile to start recording weekly cumulative points.'}
          </p>
        </div>
      ) : (
        <>
          <div className="w-full h-[196px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="studentTrendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1E88E5" stopOpacity={0.22} />
                    <stop offset="100%" stopColor="#1E88E5" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF3F6" />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10.5, fill: '#6B7A86' }}
                  axisLine={{ stroke: '#E7EEF2' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 10.5, fill: '#6B7A86' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}k` : v)}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E7EEF2',
                    fontSize: '12px',
                    boxShadow: '0 4px 12px rgba(16,24,40,0.08)',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="studentPoints"
                  name={firstName}
                  stroke="#1E88E5"
                  strokeWidth={2}
                  fill="url(#studentTrendFill)"
                  dot={{ r: 3, fill: '#fff', stroke: '#1E88E5', strokeWidth: 2 }}
                />
                <Area
                  type="monotone"
                  dataKey="batchAvgPoints"
                  name="Batch average"
                  stroke="#F97316"
                  strokeWidth={2}
                  fill="none"
                  dot={{ r: 3, fill: '#fff', stroke: '#F97316', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2.5 flex items-center gap-4 text-[11.5px] font-medium text-[#5C6B73]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#1E88E5]" aria-hidden="true" />
              <span>{firstName}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#F97316]" aria-hidden="true" />
              <span>Batch average</span>
            </span>
          </div>
        </>
      )}
    </section>
  );
}
