import './escapeCancel';
import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { RoleProvider } from './context/RoleContext';
import './index.css';
import { BrandingProvider } from './components/branding/WorkspaceBranding';

function mount() {
if ((window as unknown as {__violaFramedShell?: boolean}).__violaFramedShell) { document.getElementById('root')!.textContent = 'Loading…'; return; }
if ('serviceWorker' in navigator) void navigator.serviceWorker.register('/service-worker.js').catch(() => {});
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrandingProvider><RoleProvider><App /></RoleProvider></BrandingProvider>
  </StrictMode>,
);

}
void mount();
