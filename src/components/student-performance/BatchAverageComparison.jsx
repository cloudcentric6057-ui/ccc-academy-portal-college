import React from 'react';

export default function BatchAverageComparison({ items = [] }) {
  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] p-6 flex flex-col justify-between min-w-0 h-full">
      <div>
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124] mb-5">
          You vs batch average
        </h2>

        <div className="space-y-5">
          {items.map((metric) => {
            const hasStudent = metric.student !== null && metric.student !== undefined;
            const hasAvg = metric.batchAvg !== null && metric.batchAvg !== undefined;
            const studentVal = hasStudent ? Number(metric.student) : null;
            const avgVal = hasAvg ? Number(metric.batchAvg) : null;

            const isAhead = studentVal !== null && avgVal !== null ? studentVal >= avgVal : false;
            const scaleMax = Math.max(studentVal || 0, avgVal || 0, 1);
            const widthPct =
              studentVal === null
                ? 0
                : studentVal === 0
                ? 0
                : Math.max(6, Math.min(100, Math.round((studentVal / scaleMax) * 100)));

            const formatVal = (v) =>
              v === null ? '—' : `${Number(v).toLocaleString()}${metric.unit || ''}`;

            return (
              <div key={metric.id || metric.label}>
                <div className="flex items-center justify-between gap-3 text-[13.5px]">
                  <span className="font-bold text-[#1B2124]">{metric.label}</span>
                  <span className="tabular-nums text-[13px]">
                    <b className="text-[#1B2124] font-extrabold">{formatVal(studentVal)}</b>
                    {avgVal !== null ? (
                      <span className="text-[#5C6B73] font-medium"> · avg {formatVal(avgVal)}</span>
                    ) : (
                      <span className="text-[#7A8B93] font-medium"> · unavailable</span>
                    )}
                  </span>
                </div>

                <div
                  className="w-full h-[8px] rounded-full bg-[#EDF2F5] overflow-hidden mt-2"
                  role="progressbar"
                  aria-valuenow={widthPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${metric.label} comparison`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      studentVal === null
                        ? 'bg-transparent'
                        : isAhead
                        ? 'bg-[#12A36B]'
                        : 'bg-[#F97316]'
                    }`}
                    style={{ width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <p className="text-[12px] text-[#5C6B73] mt-6">
        Green means you are ahead of the batch average.
      </p>
    </section>
  );
}
