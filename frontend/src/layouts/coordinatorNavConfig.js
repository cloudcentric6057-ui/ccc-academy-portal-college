export const COORDINATOR_NAV_SECTIONS = [
  {
    id: 'overview',
    heading: 'OVERVIEW',
    items: [
      {
        id: 'dashboard',
        label: 'Dashboard',
        to: '/coordinator/dashboard',
        icon: 'LayoutGrid',
        matchPaths: ['/coordinator/dashboard'],
      },
    ],
  },
  {
    id: 'my-college',
    heading: 'MY COLLEGE',
    items: [
      {
        id: 'students',
        label: 'Students',
        to: '/coordinator/students',
        icon: 'Users',
        matchPaths: ['/coordinator/students', '/admin/students'],
      },
      {
        id: 'sessions',
        label: 'Sessions',
        to: '/coordinator/sessions',
        icon: 'Calendar',
        matchPaths: ['/coordinator/sessions'],
      },
    ],
  },
  {
    id: 'insights',
    heading: 'INSIGHTS',
    items: [
      {
        id: 'leaderboard',
        label: 'Leaderboard',
        to: '/coordinator/leaderboard',
        icon: 'Trophy',
        matchPaths: ['/coordinator/leaderboard'],
      },
      {
        id: 'trailhead',
        label: 'Trailhead Tracking',
        to: '/coordinator/trailhead',
        icon: 'Award',
        matchPaths: ['/coordinator/trailhead'],
      },
      {
        id: 'reports',
        label: 'Reports',
        to: '/coordinator/reports',
        icon: 'FileText',
        matchPaths: ['/coordinator/reports', '/admin/reports'],
      },
    ],
  },
];
