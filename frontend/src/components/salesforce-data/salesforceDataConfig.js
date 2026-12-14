export const INITIAL_SALESFORCE_STATS = [
  { id: 'leads', label: 'Leads', apiName: 'Lead', count: 33, icon: 'TrendingUp', iconBg: 'bg-[#E8F2FF]', iconColor: 'text-[#1A6FE0]' },
  { id: 'accounts', label: 'Accounts', apiName: 'Account', count: 11, icon: 'Briefcase', iconBg: 'bg-[#EFEAFF]', iconColor: 'text-[#6D4AFF]' },
  { id: 'contacts', label: 'Contacts', apiName: 'Contact', count: 24, icon: 'Users', iconBg: 'bg-[#DFF5F7]', iconColor: 'text-[#0D9488]' },
  { id: 'opportunities', label: 'Opportunities', apiName: 'Opportunity', count: 10, icon: 'Target', iconBg: 'bg-[#E1F5EC]', iconColor: 'text-[#0B7A50]' },
  { id: 'cases', label: 'Cases', apiName: 'Case', count: 16, icon: 'Mail', iconBg: 'bg-[#FFF3D6]', iconColor: 'text-[#C87D00]' },
  { id: 'customObjects', label: 'Custom objects', count: 49, subLabel: 'records', icon: 'Layers', iconBg: 'bg-[#FDEAEA]', iconColor: 'text-[#D63B43]' },
];

export const INITIAL_RECORDS_BY_OBJECT = [
  { label: 'Leads', apiName: 'Lead', count: 36, color: '#1A8CFF', showApiName: false },
  { label: 'Accounts', apiName: 'Account', count: 12, color: '#7C3AED', showApiName: false },
  { label: 'Contacts', apiName: 'Contact', count: 25, color: '#0D9488', showApiName: false },
  { label: 'Opportunities', apiName: 'Opportunity', count: 12, color: '#10B981', showApiName: false },
  { label: 'Cases', apiName: 'Case', count: 18, color: '#F97316', showApiName: false },
  { label: 'Campaigns', apiName: 'Campaign', count: 4, color: '#EC4899', showApiName: false },
  { label: 'Placement Drive', apiName: 'Placement_Drive__c', count: 4, color: '#B47B2B', showApiName: true },
  { label: 'Alumni Contact', apiName: 'Alumni_Contact__c', count: 12, color: '#B47B2B', showApiName: true },
  { label: 'Training Feedback', apiName: 'Training_Feedback__c', count: 35, color: '#B47B2B', showApiName: true },
];

export const INITIAL_ORG_BUILD_PROGRESS = [
  { id: 'custom-objects', title: 'Custom objects & fields', module: 'M2', completed: 6, total: 8 },
  { id: 'flows', title: 'Flows & automations', module: 'M2', completed: 4, total: 5 },
  { id: 'permission-sets', title: 'Permission sets', module: 'M2', completed: 3, total: 4 },
  { id: 'reports', title: 'Reports', module: 'M2', completed: 5, total: 6 },
  { id: 'sales-path', title: 'Sales process & Path', module: 'M3', completed: 2, total: 3 },
  { id: 'data-cloud', title: 'Data Cloud segments', module: 'M5', completed: 2, total: 3 },
  { id: 'dashboards', title: 'Dashboards', module: 'M6', completed: 2, total: 3 },
  { id: 'agentforce', title: 'Agentforce agents', module: 'M7', completed: 2, total: 2 },
];

export const DEFAULT_PRACTICE_ORG = {
  status: 'Synced',
  username: 'aarav.sharma.tbiz@cc-practice.org',
  orgId: '00DHZHZQQJHTJUHCW1',
  userId: '005DVB5TKK5VG78YBG',
  lastSync: '1 hr ago',
};
