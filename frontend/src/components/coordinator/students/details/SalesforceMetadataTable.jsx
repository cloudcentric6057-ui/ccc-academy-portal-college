import React from 'react';

export default function SalesforceMetadataTable({
  salesforceMetadata,
  verified = true,
  onSelectCategory,
}) {
  const isVerified = verified && salesforceMetadata?.verified !== false;
  const categories = isVerified ? salesforceMetadata?.categories || [] : [];
  const subtitle = !isVerified
    ? 'Sandbox verification required'
    : salesforceMetadata?.lastSyncedRelative
      ? `Counts from the student's practice org · synced ${salesforceMetadata.lastSyncedRelative}`
      : "Counts from the student's practice org";

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[0_1px_3px_rgba(16,24,40,0.03)] overflow-hidden flex flex-col min-w-0 h-full">
      <div className="px-5 sm:px-6 pt-5 pb-4">
        <h2 className="text-[15.5px] font-bold text-[#1B2124]">
          Salesforce org metadata
        </h2>
        <p className="text-[12px] text-[#6B7A86] mt-0.5">{subtitle}</p>
      </div>

      <div className="overflow-x-auto flex-1">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-[#F4F8FA] border-y border-[#EDF2F5]">
              <th className="text-left text-[11.5px] font-bold text-[#5C6B73] px-5 py-2.5 w-12">
                #
              </th>
              <th className="text-left text-[11.5px] font-bold text-[#5C6B73] px-3 py-2.5">
                Metadata
              </th>
              <th className="text-right text-[11.5px] font-bold text-[#5C6B73] px-5 py-2.5">
                Count
              </th>
            </tr>
          </thead>
          <tbody>
            {!isVerified ? (
              <tr>
                <td colSpan={3} className="py-12 px-5 text-center text-[13px] text-[#6B7A86]">
                  Salesforce metadata is hidden until the student verifies their Salesforce Sandbox account.
                </td>
              </tr>
            ) : categories.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-12 px-5 text-center text-[13px] text-[#6B7A86]">
                  No Salesforce metadata synced for this student&apos;s practice org yet.
                </td>
              </tr>
            ) : (
              categories.map((cat) => {
                const countVal = Number(cat.count || 0);
                const isNonZero = countVal > 0;
                return (
                  <tr
                    key={cat.moduleKey}
                    className="border-b border-[#EDF2F5] last:border-b-0 hover:bg-[#FAFBFD] transition-colors"
                  >
                    <td className="px-5 py-2.5 text-[12.5px] text-[#5C6B73] font-medium align-middle">
                      {cat.num}
                    </td>
                    <td className="px-3 py-2.5 align-middle">
                      <div className="text-[13px] font-bold text-[#1B2124] leading-snug">
                        {cat.name}
                      </div>
                      <div className="text-[11px] text-[#6B7A86] mt-0.5">
                        {cat.description}
                      </div>
                    </td>
                    <td className="px-5 py-2.5 text-right align-middle">
                      <button
                        type="button"
                        onClick={() => onSelectCategory?.(cat)}
                        className={`inline-flex items-center justify-center min-w-[34px] px-2.5 py-0.5 rounded-[7px] text-[12.5px] font-bold tabular-nums transition-colors cursor-pointer ${
                          isNonZero
                            ? 'bg-[#E6F2FF] text-[#1E88E5] hover:bg-[#D5E8FF]'
                            : 'text-[#1B2124] hover:bg-[#EBF2F5] hover:text-[#1E88E5]'
                        }`}
                        title={`Inspect ${cat.name}`}
                      >
                        {countVal}
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
