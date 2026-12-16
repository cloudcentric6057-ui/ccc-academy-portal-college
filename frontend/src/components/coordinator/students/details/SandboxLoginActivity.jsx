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
import { Activity } from 'lucide-react';

export default function SandboxLoginActivity({ sandboxActivity, verified = true }) {
  const isVerified = verified && sandboxActivity?.verified !== false;
  const series = isVerified ? sandboxActivity?.dailySeries || [] : [];
  const total30d = isVerified ? sandboxActivity?.totalLast30Days ?? 0 : 0;

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-5 flex flex-col min-w-0">
      <div className="mb-4">
        <h2 className="text-[15.5px] font-bold text-[#1B2124]">
          Salesforce Sandbox login activity
        </h2>
        <p className="text-[12px] text-[#6B7A86] mt-0.5">
          Sandbox logins per day · last 30 days
        </p>
      </div>

      {!isVerified ? (
        <div className="flex-1 min-h-[210px] flex flex-col items-center justify-center text-center bg-[#F8FAFC] rounded-[12px] border border-dashed border-[#DCE5EB] p-6">
          <div className="w-10 h-10 rounded-full bg-[#F1F5F9] text-[#64748B] flex items-center justify-center mb-2">
            <Activity size={18} />
          </div>
          <div className="text-[13px] font-bold text-[#1B2124]">
            Sandbox login activity not available
          </div>
          <p className="text-[12px] text-[#6B7A86] mt-0.5 max-w-[340px]">
            {sandboxActivity?.verificationMessage ||
              'Student has not verified their Salesforce Sandbox account yet.'}
          </p>
        </div>
      ) : series.length === 0 || total30d === 0 ? (
        <div className="flex-1 min-h-[210px] flex flex-col items-center justify-center text-center bg-[#F8FAFC] rounded-[12px] border border-dashed border-[#DCE5EB] p-6">
          <div className="w-10 h-10 rounded-full bg-[#EBF4FF] text-[#1E88E5] flex items-center justify-center mb-2">
            <Activity size={18} />
          </div>
          <div className="text-[13px] font-bold text-[#1B2124]">
            No Sandbox logins in the last 30 days
          </div>
          <p className="text-[12px] text-[#6B7A86] mt-0.5">
            Daily login bars will appear once this student signs in to their Salesforce practice org.
          </p>
        </div>
      ) : (
        <div className="w-full h-[220px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EEF3F6" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 10.5, fill: '#6B7A86' }}
                axisLine={{ stroke: '#E7EEF2' }}
                tickLine={false}
                interval={4}
              />
              <YAxis
                allowDecimals={false}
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
                formatter={(val) => [`${val} login${val === 1 ? '' : 's'}`, 'Sandbox Logins']}
              />
              <Bar
                dataKey="logins"
                fill="#1E88E5"
                radius={[4, 4, 0, 0]}
                maxBarSize={14}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
