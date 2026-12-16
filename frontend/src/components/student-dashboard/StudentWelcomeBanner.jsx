import React from 'react';
import { Award } from 'lucide-react';

export default function StudentWelcomeBanner({
  firstName = 'Student',
  sessionsCompleted = 0,
  totalSessions = 0,
  batchCode = 'your batch',
  nextSession = null,
  onViewSessions,
  onOpenCertificate,
}) {
  return (
    <section
      className="relative overflow-hidden rounded-[18px] px-6 py-6 sm:px-7 text-white shadow-[0_10px_28px_rgba(26,111,224,0.22)] bg-[radial-gradient(600px_280px_at_85%_15%,rgba(255,255,255,0.16)_0%,transparent_65%),linear-gradient(110deg,#1259B8_0%,#1A6FE0_52%,#3385F0_100%)]"
      aria-label="Student Welcome Banner"
    >
      {/* Subtle decorative background shapes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 right-24 w-[240px] h-[240px] rounded-full bg-white/[0.08]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -right-10 w-[220px] h-[220px] rounded-full bg-white/[0.06]"
      />

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="min-w-0">
          <h1 className="text-[22px] sm:text-[24px] font-extrabold tracking-[-0.02em] leading-[1.25] text-white">
            Hi {firstName}, welcome back 👋
          </h1>
          <p className="text-[13.5px] sm:text-[14px] text-white/90 mt-2 max-w-[540px] leading-[1.55]">
            {sessionsCompleted} of {totalSessions} sessions completed in {batchCode}. Log in daily and complete a Trailhead badge this week to climb the leaderboard.
          </p>
          <div className="flex items-center gap-3 flex-wrap mt-5">
            <button
              type="button"
              onClick={onViewSessions}
              className="bg-white text-[#1A6FE0] hover:bg-[#F4F8FA] font-bold text-[13px] px-4 py-2 rounded-[9px] shadow-sm transition-colors border-0"
            >
              View sessions
            </button>
            <button
              type="button"
              onClick={onOpenCertificate}
              className="bg-white/15 hover:bg-white/25 text-white border border-white/30 font-semibold text-[13px] px-4 py-2 rounded-[9px] inline-flex items-center gap-2 transition-colors backdrop-blur-[4px]"
            >
              <Award size={15} />
              <span>Certificate &amp; eligibility</span>
            </button>
          </div>
        </div>

        <div className="bg-white/14 border border-white/22 backdrop-blur-[6px] rounded-[14px] px-5 py-4 min-w-[250px] lg:min-w-[285px] shrink-0">
          <div className="text-[11.5px] font-medium text-white/80">Next session</div>
          {nextSession ? (
            <>
              <div className="text-[15.5px] font-extrabold text-white mt-0.5 leading-[1.3]">
                {nextSession.title}
              </div>
              <div className="text-[12px] text-white/90 mt-1.5 font-medium">{nextSession.schedule}</div>
              <div className="text-[12px] text-white/90 mt-0.5 font-medium">
                Trainer · {nextSession.trainer}
              </div>
            </>
          ) : (
            <div className="text-[13.5px] font-semibold text-white/90 mt-1 leading-[1.35]">
              No upcoming session scheduled
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
