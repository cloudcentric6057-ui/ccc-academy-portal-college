export const STUDENT_NAV_SECTIONS = [
  {
    id: 'learn',
    heading: 'LEARN',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        to: '/student/dashboard',
        icon: 'LayoutDashboard',
        matchPaths: ['/student/dashboard'],
      },
      {
        id: 'salesforce-data',
        label: 'My Salesforce Data',
        to: '/student/salesforce-data',
        icon: 'Database',
        matchPaths: [
          '/student/salesforce-data',
          '/student/objects',
          '/student/records',
          '/student/metadata',
          '/student/sync-activity',
          '/student/api-logs',
        ],
      },
      {
        id: 'performance',
        label: 'Performance',
        to: '/student/performance',
        icon: 'Activity',
        matchPaths: ['/student/performance'],
      },
      {
        id: 'sessions',
        label: 'Sessions',
        to: '/student/sessions',
        icon: 'Calendar',
        matchPaths: ['/student/sessions'],
      },
      {
        id: 'leaderboard',
        label: 'Leaderboard',
        to: '/student/leaderboard',
        icon: 'Trophy',
        matchPaths: ['/student/leaderboard'],
      },
      {
        id: 'certificate',
        label: 'Certificate',
        to: '/student/certificate',
        icon: 'Award',
        matchPaths: ['/student/certificate'],
      },
    ],
  },
  {
    id: 'account',
    heading: 'ACCOUNT',
    items: [
      {
        id: 'my-profile',
        label: 'My Profile',
        to: '/profile',
        icon: 'User',
        matchPaths: ['/profile'],
      },
    ],
  },
];
