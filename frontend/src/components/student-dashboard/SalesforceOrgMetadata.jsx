import React from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../common/EmptyState.jsx';

const METADATA_MODULES = [
  { num: 1, name: 'All Object List', description: 'REST · Describe Global (sobjects)', key: 'totalObjects', to: '/student/objects' },
  { num: 2, name: 'All Apex Triggers', description: 'Tooling · ApexTrigger', key: 'apexTriggers', to: '/student/metadata?tab=apex-triggers' },
  { num: 3, name: 'All Apex Classes', description: 'Tooling · ApexClass', key: 'apexClasses', to: '/student/metadata?tab=apex-classes' },
  { num: 4, name: 'All Validation Rules', description: 'Tooling · ValidationRule', key: 'validationRules', to: '/student/metadata?tab=validation-rules' },
  { num: 5, name: 'All Flows', description: 'Tooling · FlowDefinition', key: 'flows', to: '/student/metadata?tab=flows' },
  { num: 6, name: 'All Fields of Custom Objects', description: 'Tooling · CustomField', key: 'customFields', to: '/student/objects?view=fields' },
  { num: 7, name: 'All Object Record Types', description: 'Tooling · RecordType', key: 'recordTypes', to: '/student/metadata?tab=record-types' },
  { num: 8, name: 'All Profiles', description: 'Tooling · Profile', key: 'profiles', to: '/student/metadata?tab=profiles' },
  { num: 9, name: 'All Permission Sets', description: 'Tooling · PermissionSet', key: 'permissionSets', to: '/student/metadata?tab=permission-sets' },
  { num: 10, name: 'All Custom Tabs', description: 'Metadata · CustomTab', key: 'customTabs', to: '/student/metadata?tab=custom-tabs' },
  { num: 11, name: 'All Aura Components', description: 'Tooling · AuraDefinitionBundle', key: 'auraComponents', to: '/student/metadata?tab=aura' },
  { num: 12, name: 'All LWC Components', description: 'Tooling · LightningComponentBundle', key: 'lwcComponents', to: '/student/metadata?tab=lwc' },
];

export default function SalesforceOrgMetadata({
  counts = null,
  verified = false,
  subtitle,
  onSelectModule,
}) {
  const resolveCount = (item) => {
    if (!verified || !counts) return null;
    if (item.key === 'customFields') {
      return counts.totalFields ?? counts.sampleObjectFields ?? 0;
    }
    return counts[item.key] ?? 0;
  };

  return (
    <section className="bg-white rounded-[16px] border border-[#E7EEF2] shadow-[var(--shadow-card)] overflow-hidden flex flex-col min-w-0 h-full">
      <div className="px-6 pt-5 pb-4">
        <h2 className="text-[16px] font-bold tracking-[-0.01em] text-[#1B2124]">
          Salesforce org metadata
        </h2>
        <p className="text-[12.5px] text-[#5C6B73] mt-0.5">
          {verified
            ? subtitle || 'Counts from your verified practice org'
            : 'Verification required to inspect live Salesforce org metadata'}
        </p>
      </div>

      {!verified ? (
        <div className="flex-1 grid place-items-center px-6 py-8 border-t border-[#EDF2F5]">
          <EmptyState
            icon="lock"
            title="Org metadata locked"
            msg="Metadata object, Apex, Flow, Validation Rule, Profile, and Permission Set counts will load after Sandbox verification."
          />
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-[#F4F8FA] border-y border-[#EDF2F5]">
                <th className="text-left text-[11.5px] font-bold text-[#5C6B73] px-5 py-2.5 w-12">#</th>
                <th className="text-left text-[11.5px] font-bold text-[#5C6B73] px-3 py-2.5">Metadata</th>
                <th className="text-right text-[11.5px] font-bold text-[#5C6B73] px-5 py-2.5">Count</th>
              </tr>
            </thead>
            <tbody>
              {METADATA_MODULES.map((item) => {
                const countVal = resolveCount(item);
                const displayVal = countVal === null || countVal === undefined ? '--' : countVal;
                const isNonZero = Number(countVal) > 0;
                return (
                  <tr
                    key={item.name}
                    className="border-b border-[#EDF2F5] last:border-b-0 hover:bg-[#FAFBFD] transition-colors"
                  >
                    <td className="px-5 py-3 text-[12.5px] text-[#5C6B73] font-medium align-middle">
                      {item.num}
                    </td>
                    <td className="px-3 py-3 align-middle">
                      <div className="text-[13.5px] font-bold text-[#1B2124] leading-snug">
                        {item.name}
                      </div>
                      <div className="text-[11.5px] text-[#5C6B73] mt-0.5">
                        {item.description}
                      </div>
                    </td>
                    <td className="px-5 py-3 text-right align-middle">
                      {countVal === null || countVal === undefined ? (
                        <span className="text-[13px] font-semibold text-[#8A9AA3]">--</span>
                      ) : onSelectModule ? (
                        <button
                          type="button"
                          onClick={() => onSelectModule({ ...item, count: countVal })}
                          className={`inline-flex items-center justify-center min-w-[32px] px-2.5 py-0.5 rounded-[7px] text-[13px] font-bold tabular-nums border-0 transition-colors ${
                            isNonZero
                              ? 'bg-[#E6F2FF] text-[#1A6FE0] hover:bg-[#D5E8FF]'
                              : 'bg-transparent text-[#1B2124] hover:bg-[#EBF2F5] hover:text-[#1A6FE0]'
                          }`}
                          title={`View ${item.name}`}
                        >
                          {displayVal}
                        </button>
                      ) : (
                        <Link
                          to={item.to}
                          className={`inline-flex items-center justify-center min-w-[32px] px-2.5 py-0.5 rounded-[7px] text-[13px] font-bold tabular-nums !no-underline transition-colors ${
                            isNonZero
                              ? 'bg-[#E6F2FF] text-[#1A6FE0] hover:bg-[#D5E8FF]'
                              : 'text-[#1B2124] hover:bg-[#EBF2F5] hover:text-[#1A6FE0]'
                          }`}
                          title={`Open ${item.name}`}
                        >
                          {displayVal}
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
