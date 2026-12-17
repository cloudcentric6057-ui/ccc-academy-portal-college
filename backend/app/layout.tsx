import React from 'react';

export const metadata = {
  title: 'CloudCentric Academy Portal API',
  description: 'Next.js App Router API Backend for CloudCentric Academy Portal',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
