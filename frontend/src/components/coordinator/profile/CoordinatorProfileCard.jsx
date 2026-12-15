import React from 'react';

export default function CoordinatorProfileCard({ profile }) {
  if (!profile) return null;

  const isActive = profile.status !== 'INACTIVE';

  const rows = [
    { label: 'Email', value: profile.email || '—' },
    { label: 'Phone', value: profile.mobileNumber || '—' },
    { label: 'College', value: profile.collegeName || '—' },
    { label: 'Title', value: profile.title || 'Programme Coordinator' },
  ];

  return (
    <section
      aria-label="Coordinator Profile Information"
      className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] p-6"
    >
      <div className="flex flex-col items-center text-center">
        <div
          className="w-14 h-14 rounded-full bg-[#6378D4] text-white text-[18px] font-bold flex items-center justify-center shadow-sm"
          aria-hidden="true"
        >
          {profile.initials || 'CM'}
        </div>

        <h2 className="text-[16.5px] font-bold text-[#1B2124] mt-3.5 leading-snug">
          {profile.fullName}
        </h2>
        <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
          {profile.roleLabel || 'College Manager'}
        </p>

        <span
          className={`mt-3 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold ${
            isActive
              ? 'bg-[#E7F8F0] text-[#059669]'
              : 'bg-[#FEF2F2] text-[#DC2626]'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isActive ? 'bg-[#10B981]' : 'bg-[#EF4444]'
            }`}
            aria-hidden="true"
          />
          {isActive ? 'Active' : 'Inactive'}
        </span>
      </div>

      <dl className="mt-6 space-y-3.5 text-[12.5px]">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid grid-cols-[88px_minmax(0,1fr)] gap-3 items-baseline"
          >
            <dt className="text-[#6B7A86] font-medium">{row.label}</dt>
            <dd className="text-[#1B2124] font-semibold leading-snug break-words">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
