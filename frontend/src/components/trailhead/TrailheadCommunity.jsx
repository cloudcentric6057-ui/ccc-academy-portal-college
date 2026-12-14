import React from 'react';
import { MessageSquare, Sparkles, Users } from 'lucide-react';
import { formatTrailheadMetric } from '../../services/trailhead/trailheadIntegrationService.js';

export default function TrailheadCommunity({ profile }) {
  const community = profile?.communityStats || {};
  const metrics = [
    { label: 'Agentblazer Status', value: profile?.agentblazerStatus || 'Not Available' },
    { label: 'Questions Asked', value: formatTrailheadMetric(community.questionsAsked) },
    { label: 'Questions Answered', value: formatTrailheadMetric(community.questionsAnswered) },
    { label: 'Best Answers', value: formatTrailheadMetric(community.bestAnswers) },
    { label: 'Community Followers', value: formatTrailheadMetric(community.followers) },
    { label: 'Following Count', value: formatTrailheadMetric(community.following) },
    { label: 'Community Groups', value: formatTrailheadMetric(community.groupsCount) },
    { label: 'Trailblazer Stamps', value: formatTrailheadMetric(community.stampsCount) },
  ];

  return null;

  /*
  return (
    <section className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-6">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[16px] font-bold text-[#1B2124]">
            Trailblazer Community & Agentblazer Details
          </h3>
          <p className="text-[12.5px] text-[#687780] mt-0.5">
            Public or authorized community contributions — unavailable fields are shown clearly instead of zero
          </p>
        </div>
        <div className="w-10 h-10 rounded-[10px] bg-[#E8F2FF] text-[#1A6FE0] flex items-center justify-center shrink-0">
          <Users size={18} />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-[12px] border border-[#EDF2F5] bg-[#F8FAFC] px-3.5 py-3"
          >
            <div className="text-[11.5px] text-[#687780] font-medium flex items-center gap-1">
              {m.label.includes('Agentblazer') ? (
                <Sparkles size={11.5} className="text-[#1A6FE0]" />
              ) : m.label.includes('Question') || m.label.includes('Answer') ? (
                <MessageSquare size={11.5} className="text-[#687780]" />
              ) : null}
              <span>{m.label}</span>
            </div>
            <div className="text-[14.5px] font-bold text-[#1B2124] mt-1 tabular-nums">
              {m.value}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
  */
}
