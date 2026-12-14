import React from 'react';
import { BarChart3 } from 'lucide-react';

export default function TrailheadSkills({ skills = [] }) {
  return null;

  /*
  return (
    <section className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-6">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[16px] font-bold text-[#1B2124]">Skills & Learning Progress</h3>
          <p className="text-[12.5px] text-[#687780] mt-0.5">
            Acquired Salesforce skills, proficiency, and related learning paths
          </p>
        </div>
        <div className="w-10 h-10 rounded-[10px] bg-[#EDE9FE] text-[#7C3AED] flex items-center justify-center shrink-0">
          <BarChart3 size={19} />
        </div>
      </div>

      {skills.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] p-6 text-center text-[13px] text-[#687780]">
          No skill metrics imported yet. Skills appear once synchronized from an authorized export.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {skills.map((skill) => {
            const pct = typeof skill.proficiency === 'number' ? skill.proficiency : null;
            return (
              <div
                key={skill.id || skill.skillName}
                className="rounded-[12px] border border-[#EDF2F5] bg-[#FAFCFD] p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-[13.5px] text-[#1B2124]">{skill.skillName}</div>
                  <div className="text-[12px] font-bold text-[#1A6FE0] tabular-nums">
                    {pct !== null ? `${pct}%` : 'Not Available'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#687780] mt-0.5">
                  <span>{skill.skillCategory || 'Salesforce Skill'}</span>
                  <span>
                    {[
                      typeof skill.relatedBadgesCount === 'number'
                        ? `${skill.relatedBadgesCount} badges`
                        : null,
                      typeof skill.relatedTrailsCount === 'number'
                        ? `${skill.relatedTrailsCount} trails`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'Related activity pending'}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#E8EEF1] overflow-hidden mt-2.5">
                  <div
                    className="h-full rounded-full bg-[#2996FF]"
                    style={{ width: `${pct !== null ? pct : 0}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
  */
}
