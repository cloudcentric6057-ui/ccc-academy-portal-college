'use client';

import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import App from '../src/App.jsx';

export default function PortalClientApp() {
  return (
    <BrowserRouter>
      <App />
    </BrowserRouter>
  );
}
