import React from 'react';
import '../src/styles/styles.css';

export const metadata = {
  title: 'CloudCentric Academy Portal',
  description:
    'CloudCentric Academy Portal — manage colleges, students, sessions and Salesforce training progress.',
  icons: {
    icon: '/assets/favicon.png',
    apple: '/assets/favicon.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Spline+Sans+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <div id="root" aria-live="polite">
          {children}
        </div>
        <noscript>This portal needs JavaScript enabled.</noscript>
      </body>
    </html>
  );
}
