export const SALESFORCE_STAT_DEFS = [
  { id: 'leads', label: 'Leads', apiName: 'Lead', icon: 'TrendingUp', iconBg: 'bg-[#E8F2FF]', iconColor: 'text-[#1A6FE0]' },
  { id: 'accounts', label: 'Accounts', apiName: 'Account', icon: 'Briefcase', iconBg: 'bg-[#EFEAFF]', iconColor: 'text-[#6D4AFF]' },
  { id: 'contacts', label: 'Contacts', apiName: 'Contact', icon: 'Users', iconBg: 'bg-[#DFF5F7]', iconColor: 'text-[#0D9488]' },
  { id: 'opportunities', label: 'Opportunities', apiName: 'Opportunity', icon: 'Target', iconBg: 'bg-[#E1F5EC]', iconColor: 'text-[#0B7A50]' },
  { id: 'cases', label: 'Cases', apiName: 'Case', icon: 'Mail', iconBg: 'bg-[#FFF3D6]', iconColor: 'text-[#C87D00]' },
  { id: 'customObjects', label: 'Custom objects', subLabel: 'records', icon: 'Layers', iconBg: 'bg-[#FDEAEA]', iconColor: 'text-[#D63B43]' },
];

export const SALESFORCE_OBJECT_DEFS = [
  { label: 'Leads', apiName: 'Lead', color: '#1A8CFF', showApiName: false },
  { label: 'Accounts', apiName: 'Account', color: '#7C3AED', showApiName: false },
  { label: 'Contacts', apiName: 'Contact', color: '#0D9488', showApiName: false },
  { label: 'Opportunities', apiName: 'Opportunity', color: '#10B981', showApiName: false },
  { label: 'Cases', apiName: 'Case', color: '#F97316', showApiName: false },
  { label: 'Campaigns', apiName: 'Campaign', color: '#EC4899', showApiName: false },
  { label: 'Placement Drive', apiName: 'Placement_Drive__c', color: '#B47B2B', showApiName: true },
  { label: 'Alumni Contact', apiName: 'Alumni_Contact__c', color: '#B47B2B', showApiName: true },
  { label: 'Training Feedback', apiName: 'Training_Feedback__c', color: '#B47B2B', showApiName: true },
];

export const ORG_BUILD_CURRICULUM_ITEMS = [
  { id: 'custom-objects', title: 'Custom objects & fields', module: 'M2', total: 8 },
  { id: 'flows', title: 'Flows & automations', module: 'M2', total: 5 },
  { id: 'permission-sets', title: 'Permission sets', module: 'M2', total: 4 },
  { id: 'reports', title: 'Reports', module: 'M2', total: 6 },
  { id: 'sales-path', title: 'Sales process & Path', module: 'M3', total: 3 },
  { id: 'data-cloud', title: 'Data Cloud segments', module: 'M5', total: 3 },
  { id: 'dashboards', title: 'Dashboards', module: 'M6', total: 3 },
  { id: 'agentforce', title: 'Agentforce agents', module: 'M7', total: 2 },
];
