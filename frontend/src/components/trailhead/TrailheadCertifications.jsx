import React from 'react';
import { BadgeCheck, ExternalLink, Lock } from 'lucide-react';

export default function TrailheadCertifications({ certifications = [] }) {
  return (
    <section className="bg-white rounded-[16px] border border-[#E8EEF1] shadow-[var(--shadow-card)] p-6">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-[16px] font-bold text-[#1B2124]">Salesforce Certifications</h3>
          <p className="text-[12.5px] text-[#687780] mt-0.5">
            Verified Salesforce, MuleSoft, Tableau, and Slack credentials
          </p>
        </div>
        <div className="w-10 h-10 rounded-[10px] bg-[#E7F8EE] text-[#16A34A] flex items-center justify-center shrink-0">
          <BadgeCheck size={20} />
        </div>
      </div>

      {certifications.length === 0 ? (
        <div className="rounded-[12px] border border-dashed border-[#DCE5EB] bg-[#F8FAFC] p-6 text-center text-[13px] text-[#687780]">
          No Salesforce certifications verified in your connected record yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {certifications.map((cert) => (
            <div
              key={cert.id || cert.certificationName}
              className="rounded-[14px] border border-[#E8EEF1] bg-[#FAFCFD] p-4 flex items-start gap-3.5"
            >
              {cert.certificationImageUrl ? (
                <img
                  src={cert.certificationImageUrl}
                  alt={cert.certificationName}
                  className="w-12 h-12 rounded-[10px] object-contain bg-white border border-[#EDF2F5] shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-[10px] bg-[#E7F8EE] text-[#16A34A] flex items-center justify-center shrink-0">
                  <BadgeCheck size={22} />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[14px] font-bold text-[#1B2124] leading-snug">
                    {cert.certificationName}
                  </div>
                  {cert.statusAuthorized && cert.certificationStatus ? (
                    <span className="px-2 py-0.5 rounded-full bg-[#E7F8EE] text-[#15803D] text-[11px] font-bold">
                      {cert.certificationStatus}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#5C6B73] text-[10.5px] font-semibold">
                      <Lock size={10} /> Status private
                    </span>
                  )}
                </div>

                <div className="text-[12px] font-semibold text-[#1A6FE0] mt-0.5">
                  {cert.certificationCategory}
                </div>

                {cert.certificationDescription ? (
                  <p className="text-[12px] text-[#5C6B73] mt-1 leading-relaxed">
                    {cert.certificationDescription}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 mt-2 text-[11.5px] text-[#687780]">
                  <span>
                    {cert.earnedAt
                      ? `Earned ${new Intl.DateTimeFormat('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        }).format(new Date(cert.earnedAt))}`
                      : 'Earned date not provided'}
                  </span>
                  {cert.verificationUrl ? (
                    <a
                      href={cert.verificationUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#1A6FE0] hover:underline"
                    >
                      <span>Verify credential</span>
                      <ExternalLink size={11.5} />
                    </a>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
