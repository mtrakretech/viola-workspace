import './escapeCancel';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AppUpdateGate } from './components/AppUpdateGate';
import { BrandingProvider } from './components/branding/WorkspaceBranding';

function mount() {
if ((window as unknown as {__violaFramedShell?: boolean}).__violaFramedShell) { document.getElementById('root')!.textContent = 'Loading…'; return; }
// Not on localhost: a cached worker serves stale files during development.
if ('serviceWorker' in navigator && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) void navigator.serviceWorker.register('/service-worker.js').catch(() => {});
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppUpdateGate><BrandingProvider><App /></BrandingProvider></AppUpdateGate>
  </StrictMode>,
);

}
void mount();
