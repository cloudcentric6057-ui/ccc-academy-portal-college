import React from 'react';
import { ExternalLink, Star } from 'lucide-react';

export default function TrailheadSuperbadges({ superbadges = [] }) {
  return (
    <section className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-6">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[16px] font-bold text-[#1B2124]">Superbadges</h3>
          <p className="text-[12.5px] text-[#687780] mt-0.5">
            Hands-on business problem challenges with verified skills
          </p>
        </div>
        <div className="w-10 h-10 rounded-[10px] bg-[#E8F2FF] text-[#1A6FE0] flex items-center justify-center shrink-0">
          <Star size={19} />
        </div>
      </div>

      {superbadges.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] p-6 text-center text-[13px] text-[#687780]">
          No superbadges recorded yet for this Trailhead account.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {superbadges.map((sb) => (
            <div
              key={sb.id || sb.badgeName}
              className="rounded-[14px] border border-[#E8EEF1] bg-[#FAFCFD] p-4 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="text-[14px] font-bold text-[#1B2124]">{sb.badgeName}</div>
                  {sb.sourceUrl ? (
                    <a
                      href={sb.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1A6FE0] hover:underline shrink-0"
                      aria-label={`Open ${sb.badgeName}`}
                    >
                      <ExternalLink size={14} />
                    </a>
                  ) : null}
                </div>
                <div className="text-[12px] text-[#687780] mt-0.5">
                  Completed:{' '}
                  {sb.earnedAt
                    ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(
                        new Date(sb.earnedAt),
                      )
                    : 'Date unavailable'}
                </div>
              </div>

              {Array.isArray(sb.skills) && sb.skills.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {sb.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2 py-0.5 rounded-full bg-[#EAF2FF] text-[#1A6FE0] text-[11px] font-semibold"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
