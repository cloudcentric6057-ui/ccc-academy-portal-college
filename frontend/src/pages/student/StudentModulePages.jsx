import React from 'react';
import StudentPerformance from './StudentPerformance.jsx';
import StudentSessions from './StudentSessions.jsx';
import StudentLeaderboardPageView from './StudentLeaderboard.jsx';
import StudentCertificate from './StudentCertificate.jsx';

export function StudentPerformancePage() {
  return <StudentPerformance />;
}

export function StudentSessionsPage() {
  return <StudentSessions />;
}

export function StudentLeaderboardPage() {
  return <StudentLeaderboardPageView />;
}

export function StudentCertificatePage() {
  return <StudentCertificate />;
}
