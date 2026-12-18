export const NAV_LINKS = [
  { label: 'Programmes', href: '#programmes' },
  { label: 'Platforms', href: '#platforms' },
  { label: 'Tracks', href: '#tracks' },
  { label: 'Roadmap', href: '#roadmap' },
  { label: 'FAQ', href: '#faq' },
];

export const HERO_DATA = {
  badge: 'CloudCentric Infotech · Enterprise Tech & AI Academy',
  headingPrefix: 'Where Industry Meets Academia — Build',
  headingHighlight: 'Deployment-Ready',
  headingSuffix: 'Cloud & AI Talent',
  descriptionPrefix: 'Practitioner-led industrial training and 90-hour university electives across ',
  descriptionBold:
    'Salesforce, Agentforce AI, Data & Tableau, MuleSoft, SAP Integration, and ServiceNow',
  descriptionSuffix: ' — taught by active enterprise consultants.',
  primaryCta: { label: 'Explore Programs', target: '#programmes' },
  secondaryCta: { label: 'Book a Campus Demo', target: '#contact' },
  trustIndicators: [
    'B.Tech, MCA, MBA & Graduates',
    'Live Virtual & On-Campus',
    'Salesforce Summit Partner',
  ],
  practitionerCard: {
    eyebrow: 'Multi-Tech Consulting Faculty',
    metric: '60+',
    title: 'Certified Enterprise Practitioners',
    description:
      'Learn directly from consultants actively shipping Salesforce, Agentforce AI, Data Cloud, MuleSoft, SAP, and ServiceNow projects.',
  },
  statsCards: [
    {
      label: 'FOR UNIVERSITIES',
      value: '90 Hours',
      description:
        '45-session campus electives in Morning (7–9 AM) & Evening (4–6 PM) slots — zero timetable clash.',
    },
    {
      label: 'VERIFIED OUTCOME',
      value: '80%+ Policy',
      description:
        'Architect-evaluated live capstone & completion certificate with unique verification ID.',
    },
  ],
  portalCallout: {
    title: 'Private Academy Portal Included for Every Cohort',
    description:
      'Dedicated dashboards for enrolled students & partner college coordinators.',
  },
};

export const PARTNER_LOGOS = [
  { id: 'salesforce', name: 'Salesforce' },
  { id: 'agentforce', name: 'Agentforce' },
  { id: 'tableau', name: 'Tableau' },
  { id: 'mulesoft', name: 'MuleSoft' },
  { id: 'sap', name: 'SAP' },
  { id: 'servicenow', name: 'ServiceNow' },
];

export const LEARNING_APPROACH = {
  eyebrow: 'The CloudCentric Approach',
  heading: 'Learn by building, not by watching',
  description:
    'Every programme is structured around real enterprise workflows, live practice environments, and practitioner code/config reviews.',
  cards: [
    {
      number: '01',
      title: 'Live Practice Labs',
      description:
        'Dedicated practice orgs, guided configurations, and session-wise Readings, Videos & Assignments from Day 1.',
    },
    {
      number: '02',
      title: 'Active Practitioners',
      description:
        'Delivered by certified CloudCentric consultants actively shipping Salesforce, AI, Data, MuleSoft, and ServiceNow builds.',
    },
    {
      number: '03',
      title: 'Capstone & Certification',
      description:
        'End-to-end team capstone evaluated by architects, backed by strict 80%+ attendance verified completion certificates.',
    },
  ],
};

export const LEARNING_PATHWAYS = {
  eyebrow: 'Delivery Models',
  heading: 'Two ways to partner & learn',
  description:
    'Choose a turnkey university industry elective embedded in your semester, or an intensive career-focused industrial training track.',
  cards: [
    {
      id: 'campus-elective',
      variant: 'light',
      badge: 'For Universities & Colleges',
      title: '90-Hour Campus Industry Elective',
      subtitle: '45 Sessions · 9–10 Weeks · B.Tech, MCA & MBA',
      description:
        'Turnkey, credit-ready elective delivered on-campus or live virtual in Morning (7–9 AM) and Evening (4–6 PM) slots with zero timetable clash.',
      features: [
        'Scales cleanly from 1 batch to 1,000+ student cohorts',
        'Private College Manager dashboard with KPIs & CSV reports',
        'Fortnightly faculty check-ins & automated at-risk alerts',
        'Verified completion certificates (80%+ attendance policy)',
      ],
      primaryCta: {
        label: 'Request Campus Proposal',
        programme: '90-Hour Campus Industry Elective',
        inquiryType: 'Campus Partnership / Demo',
        target: '#contact',
      },
      secondaryCta: {
        label: 'View Syllabus',
        tab: 'campus',
        target: '#roadmap',
      },
    },
    {
      id: 'industrial-training',
      variant: 'dark',
      badge: 'For Students & Graduates',
      title: 'Industrial Training & Live Capstone',
      subtitle: 'Multi-Tech Tracks · Mentor-Led · Project Evaluation',
      description:
        'Hands-on specialization across Cloud CRM, Agentic AI, Data Analytics, MuleSoft Integration, ServiceNow, and Business Analysis with real enterprise scenarios.',
      features: [
        'Dedicated practice sandboxes & structured weekly labs',
        'Architect-mentored end-to-end enterprise capstone',
        'Exam-readiness coaching for global vendor certifications',
        'Private student portal with materials, streaks & certificate',
      ],
      primaryCta: {
        label: 'Apply for Next Batch',
        programme: 'Industrial Training & Live Capstone',
        inquiryType: 'Student Batch Enrollment',
        target: '#contact',
      },
      secondaryCta: {
        label: 'Explore Tracks',
        target: '#tracks',
      },
    },
  ],
};

export const ENTERPRISE_PLATFORMS = {
  eyebrow: 'Multi-Platform Depth',
  heading: 'Enterprise platforms. One career launchpad.',
  description:
    'CloudCentric Infotech delivers live consulting across the world’s leading enterprise ecosystems — and brings that exact delivery playbooks to learners.',
  cards: [
    {
      id: 'salesforce',
      logo: 'salesforce',
      title: 'Salesforce',
      tagline: 'Salesforce Summit Partner Practice for Core CRM & Declarative App Building',
      features: [
        'Platform Foundations, Data Modeling & Security',
        'Flow Builder, Approvals & Screen Automation',
        'Sales Cloud & Service Cloud Configuration',
        'Reports, Dashboards & Declarative Capstone',
      ],
    },
    {
      id: 'agentforce-ai',
      logo: 'agentforce',
      title: 'Agentforce AI',
      tagline: 'Autonomous Enterprise AI Agents & Generative Workflows on Salesforce',
      features: [
        'Agentforce AI Builder, Topics & Custom Actions',
        'Prompt Templates & Grounded Knowledge Retrieval',
        'Einstein Trust Layer & Enterprise Guardrails',
        'Human-in-the-Loop Escalation & Service Co-Pilots',
      ],
    },
    {
      id: 'servicenow',
      logo: 'servicenow',
      title: 'ServiceNow',
      tagline: 'ITSM Fundamentals & Automated Enterprise Service Delivery Workflows',
      features: [
        'ITSM Fundamentals (Incident, Problem & Change)',
        'Flow Designer & Automated Service Catalogs',
        'CMDB Basics, Roles, SLAs & Reporting',
        'Business Analysis, BRDs & UAT Facilitation',
      ],
    },
    {
      id: 'mulesoft',
      logo: 'mulesoft',
      title: 'MuleSoft',
      tagline: 'API-Led Connectivity & Scalable Enterprise Systems Integration',
      features: [
        'API-Led Connectivity & REST / OpenAPI Design',
        'System, Process & Experience API Patterns',
        'Anypoint Platform Specs, Mocking & Security',
        'Event-Driven & Multi-System Data Orchestration',
      ],
    },
    {
      id: 'sap',
      logo: 'sap',
      title: 'SAP',
      tagline: 'Enterprise ERP Integration Context & CRM-to-ERP Synchronization',
      features: [
        'CRM-to-ERP (SAP) Integration Patterns & Sync',
        'S/4HANA Business Objects & Order-to-Cash Flow',
        'OData APIs, Master Data Alignment & Webhooks',
        'Cross-Platform Enterprise Architecture Scenarios',
      ],
    },
    {
      id: 'tableau',
      logo: 'tableau',
      title: 'Tableau',
      tagline: 'Enterprise BI, Data Harmonization & Executive Decision Analytics',
      features: [
        'Data Connection, Joins & Harmonization Modeling',
        'Interactive Dashboards, Filters & Drill-Downs',
        'Calculated Fields, LOD Expressions & KPI Design',
        'Data Cloud Identity Resolution & BI Storytelling',
      ],
    },
  ],
};

export const TECHNOLOGY_TRACKS = {
  eyebrow: 'Career Pathways',
  heading: 'Choose your track',
  description:
    'Click any specialization to pre-select it in the inquiry form and request the detailed module plan.',
  items: [
    {
      id: 'track-salesforce',
      logo: 'salesforce',
      iconOnly: true,
      title: 'Salesforce Admin & CRM',
      subtitle: '90 hrs · 100% Declarative',
      trackValue: 'Salesforce & Agentforce',
    },
    {
      id: 'track-agentforce',
      logo: 'agentforce',
      iconOnly: true,
      title: 'Agentforce & Agentic AI',
      subtitle: '40 hrs · Agents & Governance',
      trackValue: 'Agentforce / AI Engineering',
    },
    {
      id: 'track-data-tableau',
      logo: 'tableau',
      iconOnly: true,
      title: 'Data Cloud & Tableau BI',
      subtitle: '45 hrs · Harmonization & BI',
      trackValue: 'Data Cloud & Tableau',
    },
    {
      id: 'track-mulesoft',
      logo: 'mulesoft',
      iconOnly: false,
      title: 'MuleSoft Integration',
      subtitle: '45 hrs · API-Led Connectivity',
      trackValue: 'MuleSoft Integration',
    },
    {
      id: 'track-sap',
      logo: 'sap',
      iconOnly: false,
      title: 'SAP Integration',
      subtitle: '40 hrs · ERP Sync & OData APIs',
      trackValue: 'SAP Integration',
    },
    {
      id: 'track-servicenow',
      logo: 'servicenow',
      iconOnly: false,
      title: 'ServiceNow & Business Analysis',
      subtitle: '30–45 hrs · ITSM & BA',
      trackValue: 'ServiceNow Enterprise Workflows',
    },
  ],
};

export const LEARNING_MODULES = {
  eyebrow: 'Structured Roadmap',
  heading: 'From basics to a live project',
  description:
    'Every cohort progresses systematically from core platform fundamentals to real enterprise scenarios and capstone evaluation.',
  tabs: [
    { id: 'campus', label: '90-Hr Campus Elective (9 Modules)' },
    { id: 'industrial', label: 'Industrial & Multi-Tech Track' },
  ],
  campusModules: [
    {
      badge: 'PHASE 01 · MODULES 1–4 (22 SESSIONS)',
      title: 'Foundations & Core CRM',
      description:
        'Platform architecture, Admin security, Flow automation, Sales Cloud lifecycle, and Business Analysis fundamentals.',
      topics: [
        'Dedicated practice org setup',
        'Objects, Flows, reports & dashboards',
        'BRDs, user stories & UAT workflows',
      ],
    },
    {
      badge: 'PHASE 02 · MODULES 5–8 (21 SESSIONS)',
      title: 'Data Cloud, BI & Agentforce AI',
      description:
        'Enterprise data harmonization, Tableau dashboards, Agent Builder with Data Cloud grounding, and responsible AI governance.',
      topics: [
        'Identity resolution & segments',
        'Executive KPI storytelling',
        'Autonomous AI agents & guardrails',
      ],
    },
    {
      badge: 'PHASE 03 · MODULE 9 (2 SESSIONS)',
      title: 'Declarative Capstone & Cert',
      description:
        'Teams configure an end-to-end scenario (Campus Placement CRM or Alumni Engagement) and present to practitioners.',
      topics: [
        'Admin + Data Cloud + Agentforce build',
        'Live Q&A evaluation panel',
        '80%+ attendance verified certificate',
      ],
    },
  ],
  industrialModules: [
    {
      badge: 'Phase 1 · Enterprise Dev',
      title: 'Enterprise Development & Customization',
      description:
        'Extend enterprise cloud platforms cleanly with modular triggers, Apex services, and Lightning Web Components.',
      topics: [
        'Apex Classes & Triggers',
        'Asynchronous Batch & Queueables',
        'Lightning Web Components (LWC)',
        'Governor Limits & Testing',
        'Platform Customization Patterns',
      ],
    },
    {
      badge: 'Phase 2 · Integration & APIs',
      title: 'API Integration & MuleSoft / SAP',
      description:
        'Connect CRM, Data Cloud, and external ERP systems with resilient, secured API-led integration workflows.',
      topics: [
        'REST & Tooling APIs',
        'OAuth 2.0 PKCE & Named Credentials',
        'MuleSoft Anypoint Connectors',
        'SAP Order-to-Cash Sync',
        'Event-Driven Architecture',
      ],
    },
    {
      badge: 'Phase 3 · Live Delivery',
      title: 'Real-World Project Implementation',
      description:
        'Deliver a production-grade capstone reviewed by practicing enterprise architects with mock certification prep.',
      topics: [
        'Agentforce Grounding & Guardrails',
        'ServiceNow Cross-System Workflows',
        'End-to-End Solution Architecture',
        'Deployment & Release Pipelines',
        'Practitioner Capstone Evaluation',
      ],
    },
  ],
  fullSyllabus: {
    campus: [
      {
        number: 'Module 01',
        hours: '4 sessions · 8 hrs',
        title: 'Salesforce Platform Foundations',
        description: 'Platform architecture & CRM fundamentals',
        tag: 'Salesforce Certified Associate',
      },
      {
        number: 'Module 02',
        hours: '7 sessions · 14 hrs',
        title: 'Salesforce Administrator Essentials',
        description: 'Setup, security model & declarative automation',
        tag: 'Salesforce Certified Administrator',
      },
      {
        number: 'Module 03',
        hours: '6 sessions · 12 hrs',
        title: 'Salesforce CRM — Sales Cloud',
        description: 'Lead-to-opportunity, forecasting, territory & quota',
        tag: 'Sales Representative',
      },
      {
        number: 'Module 04',
        hours: '5 sessions · 10 hrs',
        title: 'Business Analysis Essentials',
        description: 'Requirements, BRD/user stories & process mapping',
        tag: 'Business Analyst',
      },
      {
        number: 'Module 05',
        hours: '6 sessions · 12 hrs',
        title: 'Data Cloud — Enterprise Data & BI',
        description: 'Data harmonization, identity resolution & segments',
        tag: 'Data Cloud Consultant',
      },
      {
        number: 'Module 06',
        hours: '5 sessions · 10 hrs',
        title: 'Data Analytics & Visualization',
        description: 'Dashboards, calculations & data storytelling',
        tag: 'Tableau Desktop Specialist',
      },
      {
        number: 'Module 07',
        hours: '7 sessions · 14 hrs',
        title: 'Agentforce — AI Agent Building',
        description: 'Agent Builder, Topics/Actions, grounding & testing',
        tag: 'Agentforce Specialist',
      },
      {
        number: 'Module 08',
        hours: '3 sessions · 6 hrs',
        title: 'AI for Managers with Agentforce',
        description: 'Responsible AI, governance, ROI & adoption',
        tag: 'Salesforce AI Associate',
      },
      {
        number: 'Module 09',
        hours: '2 sessions · 4 hrs',
        title: 'Capstone Project (Declarative)',
        description: 'End-to-end configured business scenario',
        tag: 'Capstone Evaluation',
      },
    ],
    industrial: [
      {
        number: 'Phase 01',
        hours: '2 weeks · Hands-on',
        title: 'Enterprise Apex Architecture',
        description: 'Apex classes, bulkified triggers & service layers',
        tag: 'Platform Developer I',
      },
      {
        number: 'Phase 02',
        hours: '2 weeks · Hands-on',
        title: 'Lightning Web Components',
        description: 'Reactive LWC UI components & wire adapters',
        tag: 'Frontend LWC',
      },
      {
        number: 'Phase 03',
        hours: '2 weeks · Integration',
        title: 'MuleSoft & SAP Integration',
        description: 'Anypoint connectors, OAuth PKCE & SAP sync',
        tag: 'MuleSoft Developer',
      },
      {
        number: 'Phase 04',
        hours: '1 week · Analytics',
        title: 'Data Cloud & Tableau BI',
        description: 'Real-time profile unification & KPI dashboards',
        tag: 'Data Cloud & BI',
      },
      {
        number: 'Phase 05',
        hours: '1 week · AI Agents',
        title: 'Agentforce Autonomous Agents',
        description: 'Prompt templates, RAG grounding & guardrails',
        tag: 'Agentforce Specialist',
      },
      {
        number: 'Phase 06',
        hours: '2 weeks · Capstone',
        title: 'ServiceNow & Live Capstone',
        description: 'ITSM catalog workflows & architect evaluation',
        tag: 'Live Project Review',
      },
    ],
  },
};

export const ACADEMY_BENEFITS = [
  {
    id: 'portal',
    tone: 'blue',
    eyebrow: 'Included for Enrolled Campuses',
    title: 'Private Academy Portal for Students & College Managers',
    description:
      'Enrolled students get session Readings, Videos & Assignments, Sandbox activity tracking, and leaderboards. Partner College Managers get campus-scoped KPIs, certification toggles, at-risk alerts, and 7 CSV export packs.',
  },
  {
    id: 'certificates',
    tone: 'orange',
    eyebrow: 'Quality & Rigour',
    title: '80%+ Attendance Verified Completion Certificates',
    description:
      'Certificates are issued only upon full programme completion, minimum 80% attendance, and hands-on lab verification — complete with unique Certificate IDs and architect-evaluated capstone outcomes.',
  },
];

export const CAMPUS_CTA = {
  heading: 'Bring industry-led training to your campus.',
  description:
    'Flexible Morning (7–9 AM), Evening (4–6 PM), or on-campus intensive batches with a single lead trainer and fortnightly faculty check-ins.',
  primaryCta: {
    label: 'Book a Campus Demo',
    programme: '90-Hour Campus Industry Elective',
    inquiryType: 'Campus Partnership / Demo',
    target: '#contact',
  },
  secondaryCta: {
    label: 'Enquire as a Student',
    programme: 'Industrial Training & Live Capstone',
    inquiryType: 'Student Batch Enrollment',
    target: '#contact',
  },
  highlights: [
    {
      title: '60+ Certified Consultants',
      detail: 'Active enterprise faculty',
    },
    {
      title: '6+ Tech Domains',
      detail: 'Salesforce, AI, Data, MuleSoft, ServiceNow, BA',
    },
    {
      title: 'Guided Portal Demo',
      detail: 'Private credentials issued on onboarding',
    },
  ],
};

export const FAQ_ITEMS = [
  {
    question: 'Which technologies does CloudCentric Academy train on?',
    answer:
      'We deliver structured, hands-on programmes across Salesforce CRM & Administration, Agentforce AI Engineering, Data Cloud & Tableau Analytics, MuleSoft API Management, SAP Enterprise Integration, and ServiceNow Enterprise Workflows.',
  },
  {
    question: 'Do students need prior coding experience?',
    answer:
      'No prior coding background is required for the 90-Hour Campus Industry Elective. We begin with cloud foundations, data modeling, and declarative Flow automation before introducing optional programmatic or integration tracks.',
  },
  {
    question: 'Who gets access to the CloudCentric Academy Portal?',
    answer:
      'Enrolled students, trainers, college managers (TPOs / faculty coordinators), and programme administrators each get role-specific portal access to track sessions, attendance, Trailhead achievements, and Salesforce Sandbox builds.',
  },
  {
    question: 'How is the completion certificate issued?',
    answer:
      'Certificates are generated automatically once a learner completes the scheduled curriculum sessions, meets the mandatory 80%+ attendance policy, achieves Trailhead badge milestones, and completes their active Sandbox practice records.',
  },
  {
    question: 'Will campus sessions clash with university timetables?',
    answer:
      'No. Campus electives are scheduled in flexible Morning (7–9 AM), Evening (4–6 PM), or dedicated on-campus lab windows coordinated with university academic calendars so regular classes remain uninterrupted.',
  },
];

export const CONTACT_INFO = {
  eyebrow: 'Contact Us',
  heading: 'Talk to Our Academy Team',
  description:
    'Request a customized syllabus, campus proposal, or batch schedule — we respond within one business day.',
  deskBadge: 'CloudCentric Academy Desk',
  deskTitle: 'Direct Academy Desk',
  deskSubtitle:
    'Connect directly with CloudCentric Infotech Pvt. Ltd. for university MoUs, multi-batch electives, or upcoming student cohorts.',
  channels: [
    {
      icon: 'user',
      label: 'Leadership Contact',
      detail: 'Pradip Kr. Shukla · Director, CloudCentric Infotech Pvt. Ltd.',
      value: 'academy@cccinfotech.com',
      href: 'mailto:academy@cccinfotech.com',
    },
    {
      icon: 'award',
      label: 'Partner Credentials',
      detail: 'Salesforce Summit Partner · 60+ Certified Enterprise Consultants',
    },
    {
      icon: 'portal',
      label: 'Enrolled Students & Coordinators',
      prefixText: 'Already onboarded? ',
      value: 'Sign in to the Academy Portal',
      to: '/login',
    },
  ],
  highlights: [
    { value: '24 hrs', label: 'Typical response time' },
    { value: 'Pan-India', label: 'On-campus & live virtual' },
  ],
};

export const INQUIRY_FORM_OPTIONS = {
  inquiryTypes: [
    { value: 'University / College Partnership', label: 'University / College Partnership' },
    { value: 'Campus Partnership / Demo', label: 'Campus Partnership / Demo' },
    { value: 'Student Batch Enrollment', label: 'Student Batch Enrollment' },
    { value: 'Corporate Upskilling', label: 'Corporate Upskilling' },
    { value: 'Faculty Development Programme', label: 'Faculty Development Programme' },
    { value: 'Syllabus & Proposal Request', label: 'Syllabus & Proposal Request' },
  ],
  organizationTypes: [
    { value: 'University / College', label: 'University / College' },
    { value: 'Corporate', label: 'Corporate' },
    { value: 'Student / Individual', label: 'Student / Individual' },
  ],
  programmes: [
    { value: '90-Hour Campus Industry Elective', label: '90-Hour Campus Industry Elective' },
    { value: 'Industrial Training & Live Capstone', label: 'Industrial Training & Live Capstone' },
    { value: 'Multi-Track Enterprise Certification', label: 'Multi-Track Enterprise Certification' },
    { value: 'Faculty Enablement Bootcamp', label: 'Faculty Enablement Bootcamp' },
    { value: 'Custom Corporate Cohort', label: 'Custom Corporate Cohort' },
    { value: 'Campus Sandbox Lab Enablement', label: 'Campus Sandbox Lab Enablement' },
  ],
  tracks: [
    { value: 'Multi-Tech Campus Partnership', label: 'Multi-Tech Campus Partnership' },
    { value: 'Salesforce & Agentforce', label: 'Salesforce Admin & CRM' },
    { value: 'Agentforce / AI Engineering', label: 'Agentforce & Agentic AI' },
    { value: 'Data Cloud & Tableau', label: 'Data Cloud & Tableau BI' },
    { value: 'MuleSoft Integration', label: 'MuleSoft Integration' },
    { value: 'SAP Integration', label: 'SAP Integration' },
    { value: 'ServiceNow Enterprise Workflows', label: 'ServiceNow & Business Analysis' },
  ],
};

export const FOOTER_DATA = {
  description:
    'Where Industry Meets Academia. Practitioner-led industrial training and university electives across Cloud CRM, Agentic AI, Data Analytics, Enterprise Integration, and ITSM.',
  badges: [
    { label: 'Salesforce Summit Partner', tone: 'blue' },
    { label: '60+ Certified Consultants', tone: 'orange' },
  ],
  contactEmail: 'academy@cccinfotech.com',
  contactPhone: '+91 98200 11223',
  directorName: 'Pradip Kr. Shukla',
  directorRole: 'Director · CloudCentric Infotech Pvt. Ltd.',
  deliveryMeta: 'On-Campus & Live Virtual · Pan-India',
  columns: [
    {
      title: 'Programs',
      links: [
        { label: '90-Hr Campus Electives', href: '#programmes' },
        { label: 'Industrial Training', href: '#programmes' },
        { label: 'Learning Roadmap', href: '#roadmap' },
        { label: 'Career Tracks', href: '#tracks' },
        { label: 'FAQs', href: '#faq' },
      ],
    },
    {
      title: 'Platforms',
      links: [
        { label: 'Salesforce & Agentforce AI', href: '#platforms' },
        { label: 'Data Cloud & Tableau BI', href: '#platforms' },
        { label: 'ServiceNow ITSM', href: '#platforms' },
        { label: 'MuleSoft & SAP Integration', href: '#platforms' },
        { label: 'Business Analysis', href: '#roadmap' },
      ],
    },
  ],
};
