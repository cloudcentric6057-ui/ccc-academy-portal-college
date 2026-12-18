import React from 'react';
import { Plus_Jakarta_Sans, Spline_Sans_Mono } from 'next/font/google';
import '../src/styles/styles.css';

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta-sans',
  display: 'swap',
});

const splineSansMono = Spline_Sans_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-spline-sans-mono',
  display: 'swap',
});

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
    <html
      lang="en"
      suppressHydrationWarning
      className={`${plusJakartaSans.variable} ${splineSansMono.variable}`}
    >
      <body suppressHydrationWarning className={plusJakartaSans.className}>
        <div id="root" aria-live="polite">
          {children}
        </div>
        <noscript>This portal needs JavaScript enabled.</noscript>
      </body>
    </html>
  );
}
