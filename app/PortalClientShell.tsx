'use client';

import dynamic from 'next/dynamic';

const PortalClientApp = dynamic(() => import('./PortalClientApp'), {
  ssr: false,
});

export default function PortalClientShell() {
  return <PortalClientApp />;
}
